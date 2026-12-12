
const socketsBySession = new Map();
const socketsByUser = new Map();

function add(map, key, socket) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(socket);
}

function remove(map, key, socket) {
    const sockets = map.get(key);
    if (!sockets) return;

    sockets.delete(socket);

    if (sockets.size === 0) {
        map.delete(key);
    }
}

function conversationRoom(conversationId) {
    return `conversation:${conversationId}`;
}

export function registerSocket(socket) {
    add(socketsBySession, socket.data.auth.sessionId, socket);
    add(socketsByUser, socket.data.auth.userId, socket);
}

export function unregisterSocket(socket) {
    remove(socketsBySession, socket.data.auth.sessionId, socket);
    remove(socketsByUser, socket.data.auth.userId, socket);
}

/**
 * Sends a realtime event to every active socket
 * belonging to a particular user.
 *
 * Supports multiple tabs and devices.
 */
export function emitToUser(userId, eventName, payload) {
    const sockets = socketsByUser.get(userId);

    if (!sockets || sockets.size === 0) {
        return 0;
    }

    let emittedCount = 0;

    for (const socket of sockets) {
        if (socket.connected) {
            socket.emit(eventName, payload);
            emittedCount += 1;
        }
    }

    return emittedCount;
}

export function disconnectSessionSockets(sessionId) {
    for (const socket of [...(socketsBySession.get(sessionId) ?? [])]) {
        socket.disconnect(true);
    }
}

export function disconnectUserSockets(userId) {
    for (const socket of [...(socketsByUser.get(userId) ?? [])]) {
        socket.disconnect(true);
    }
}

export function removeUserFromConversationSockets(userId, conversationId) {
    for (const socket of socketsByUser.get(userId) ?? []) {
        socket.leave(conversationRoom(conversationId));
    }
}

export function removeUsersFromConversationSockets(userIds, conversationId) {
    for (const userId of userIds) {
        removeUserFromConversationSockets(userId, conversationId);
    }
}
