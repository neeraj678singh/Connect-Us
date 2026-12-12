// Signalling for WebRTC calls. Audio and video flow peer to peer; only setup
// messages pass through here. Call state is in memory, so run one server instance.
import { randomUUID } from "node:crypto";

import env from "../config/env.js";
import { pool } from "../config/database.js";
import { assertConversationMembership } from "../modules/messaging/messaging.service.js";
import { getParticipantIds } from "../modules/messaging/messaging.events.js";
import { emitToUser } from "./socket.registry.js";

const RING_TIMEOUT_MS = 45_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const calls = new Map(); // callId -> call

const fail = (code, error) => ({ ok: false, code, error });
const callForConversation = (conversationId) =>
    [...calls.values()].find((call) => call.conversationId === conversationId);
const isBusy = (userId) => [...calls.values()].some((call) => call.peers.has(userId));

function summary(call) {
    return {
        callId: call.id,
        conversationId: call.conversationId,
        media: call.media,
        count: call.peers.size,
        startedBy: call.startedBy,
    };
}

function profile(socket) {
    return { userId: socket.data.auth.userId, username: socket.data.auth.username };
}

function emitToPeers(call, event, payload, exceptUserId) {
    for (const [userId, peer] of call.peers) {
        if (userId !== exceptUserId) peer.socket.emit(event, payload);
    }
}

// Tells every conversation member, including those not in the call.
async function announce(call, event, payload) {
    const ids = new Set([...(await getParticipantIds(call.conversationId)), ...call.peers.keys()]);
    for (const userId of ids) emitToUser(userId, event, payload);
}

function endCall(call, reason) {
    if (!calls.delete(call.id)) return;
    clearTimeout(call.ringTimer);
    const payload = { callId: call.id, conversationId: call.conversationId, reason };
    // announce() covers the people in the call as well as those still ringing.
    announce(call, "call:ended", payload).catch((error) => console.error("Call notify failed:", error.message));
}

function leaveCall(call, userId, reason = "left") {
    if (!call.peers.delete(userId)) return;
    if (call.type === "direct" || call.peers.size === 0) return endCall(call, reason);
    emitToPeers(call, "call:peer_left", { callId: call.id, userId });
    announce(call, "call:state", summary(call)).catch((error) => console.error("Call notify failed:", error.message));
}

export function removeFromCalls(userId, conversationId) {
    const call = callForConversation(conversationId);
    const peer = call?.peers.get(userId);
    if (!peer) return;
    peer.socket.emit("call:ended", { callId: call.id, conversationId, reason: "removed" });
    leaveCall(call, userId);
}

export function endCallsForConversation(conversationId) {
    const call = callForConversation(conversationId);
    if (call) endCall(call, "deleted");
}

function addPeer(call, socket) {
    const me = profile(socket);
    const others = [...call.peers.values()].map((peer) => peer.profile);
    call.peers.set(me.userId, { socket, profile: me });
    if (call.peers.size > 1) call.answered = true;
    for (const peer of call.peers.values()) {
        if (peer.socket !== socket) peer.socket.emit("call:peer_joined", { callId: call.id, peer: me });
    }
    if (call.peers.size > 1) clearTimeout(call.ringTimer);
    // Stop the ringing in this user's other tabs and devices.
    socket.to(`user:${me.userId}`).emit("call:answered_elsewhere", { callId: call.id });
    return { ok: true, ...summary(call), peers: others, iceServers: env.iceServers };
}

async function joinCall(socket, call) {
    const { userId } = socket.data.auth;
    if (!(await assertConversationMembership(userId, call.conversationId))) {
        return fail("NOT_A_PARTICIPANT", "Conversation not found");
    }
    // Everything below runs without awaiting, so two requests cannot interleave.
    if (!calls.has(call.id)) return fail("CALL_ENDED", "This call has ended");
    if (isBusy(userId)) return fail("BUSY", "You are already in a call");
    if (call.peers.size >= env.maxCallParticipants) return fail("CALL_FULL", "This call is full");
    const response = addPeer(call, socket);
    announce(call, "call:state", summary(call)).catch((error) => console.error("Call notify failed:", error.message));
    return response;
}

async function startCall(socket, { conversationId, media, type }) {
    const { userId } = socket.data.auth;
    if (!(await assertConversationMembership(userId, conversationId))) {
        return fail("NOT_A_PARTICIPANT", "Conversation not found");
    }
    const memberIds = await getParticipantIds(conversationId);

    const existing = callForConversation(conversationId);
    if (existing) return joinCall(socket, existing);
    if (isBusy(userId)) return fail("BUSY", "You are already in a call");
    if (type === "direct" && memberIds.some((id) => id !== userId && isBusy(id))) {
        return fail("PEER_BUSY", "The other person is on another call");
    }

    const call = {
        id: randomUUID(), conversationId, media, type, startedBy: profile(socket),
        peers: new Map(), answered: false, declined: new Set(),
    };
    calls.set(call.id, call);
    call.ringTimer = setTimeout(() => endCall(call, "no_answer"), RING_TIMEOUT_MS);
    call.ringTimer.unref?.();
    const response = addPeer(call, socket);
    for (const memberId of memberIds) {
        if (memberId !== userId) emitToUser(memberId, "call:incoming", summary(call));
    }
    return response;
}

async function conversationType(conversationId) {
    const result = await pool.query("SELECT type FROM conversations WHERE id = $1", [conversationId]);
    return result.rows[0]?.type;
}

export function registerCallHandlers(socket) {
    const { userId } = socket.data.auth;

    function handle(event, work) {
        socket.on(event, async (data, callback) => {
            const reply = typeof callback === "function" ? callback : () => {};
            try {
                reply(await work(data ?? {}));
            } catch (error) {
                console.error(`${event} failed:`, error.message);
                reply(fail("INTERNAL_SERVER_ERROR", "The call operation failed"));
            }
        });
    }

    // The call this socket (this tab) is actually in.
    function ownCall(callId) {
        const call = calls.get(callId);
        return call?.peers.get(userId)?.socket === socket ? call : null;
    }

    handle("call:start", async ({ conversationId, media }) => {
        if (!UUID_PATTERN.test(conversationId ?? "") || !["audio", "video"].includes(media)) {
            return fail("VALIDATION_ERROR", "Invalid call request");
        }
        const type = await conversationType(conversationId);
        return startCall(socket, { conversationId, media, type });
    });

    handle("call:join", async ({ callId }) => {
        const call = calls.get(callId);
        return call ? joinCall(socket, call) : fail("CALL_ENDED", "This call has ended");
    });

    handle("call:leave", async ({ callId }) => {
        const call = ownCall(callId);
        if (call) leaveCall(call, userId);
        return { ok: true };
    });

    handle("call:decline", async ({ callId }) => {
        const call = calls.get(callId);
        if (!call || !(await assertConversationMembership(userId, call.conversationId))) return { ok: true };
        call.declined.add(userId);
        if (call.type === "direct" && !call.peers.has(userId)) endCall(call, "declined");
        else socket.to(`user:${userId}`).emit("call:answered_elsewhere", { callId });
        return { ok: true };
    });

    handle("call:signal", async ({ callId, toUserId, description, candidate }) => {
        const target = ownCall(callId)?.peers.get(toUserId);
        if (!target || toUserId === userId) return fail("NOT_IN_CALL", "That participant is not in this call");
        target.socket.emit("call:signal", { callId, fromUserId: userId, description, candidate });
        return { ok: true };
    });

    // Lets a freshly connected client see calls already in progress.
    handle("call:sync", async () => {
        const visible = [];
        for (const call of calls.values()) {
            if (!(await assertConversationMembership(userId, call.conversationId))) continue;
            const ringing = !call.answered && !call.peers.has(userId) && !call.declined.has(userId);
            visible.push({ ...summary(call), ringing });
        }
        return { ok: true, calls: visible };
    });

    socket.on("disconnect", () => {
        for (const call of [...calls.values()]) {
            if (call.peers.get(userId)?.socket === socket) leaveCall(call, userId, "disconnected");
        }
    });
}
