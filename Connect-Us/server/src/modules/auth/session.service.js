import { randomBytes } from "node:crypto";
import { pool } from "../../config/database.js";
import { hashToken } from "./token.service.js";
import { findActiveSession, revokeSession, revokeAllUserSessions, findUserSessions } from "./session.repository.js";

const SESSION_DURATION_DAYS = 30;

export async function createSession(userId) {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const deviceResult = await client.query(
            `INSERT INTO devices (user_id, device_name, platform)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [userId, "Web Browser", "web"]
        );

        const deviceId = deviceResult.rows[0].id;

        await client.query(
            `INSERT INTO sessions (
                user_id,
                device_id,
                token_hash,
                expires_at
             )
             VALUES (
                $1,
                $2,
                $3,
                NOW() + ($4 * INTERVAL '1 day')
             )`,
            [userId, deviceId, tokenHash, SESSION_DURATION_DAYS]
        );

        await client.query("COMMIT");

        return {
            token: rawToken,
            expiresInDays: SESSION_DURATION_DAYS,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

export async function validateSession(rawToken) {
    if (
        typeof rawToken !== "string" ||
        !/^[a-fA-F0-9]{64}$/.test(rawToken)
    ) {
        return null;
    }

    const tokenHash = hashToken(rawToken);

    const session = await findActiveSession(tokenHash);

    if (!session) {
        return null;
    }

    await pool.query(
        `UPDATE sessions
         SET last_seen_at = NOW()
         WHERE id = $1
           AND revoked_at IS NULL
           AND expires_at > NOW()`,
        [session.session_id]
    );

    return {
        id: session.session_id,
        userId: session.user_id,
        deviceId: session.device_id,
        username: session.username,
        displayName: session.display_name,
    };
}

export async function logoutSession(sessionId, userId) {
    return revokeSession(sessionId, userId);
}

export async function revokeOtherSession(sessionId, userId) {
    return revokeSession(sessionId, userId);
}

export async function logoutAllDevices(userId) {
    return revokeAllUserSessions(userId);
}

export async function getUserSessions(userId) {
    return findUserSessions(userId);
}