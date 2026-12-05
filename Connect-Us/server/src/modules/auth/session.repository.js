import { pool } from "../../config/database.js";

export async function findActiveSession(tokenHash) {
    const result = await pool.query(
        `SELECT
            s.id AS session_id,
            s.user_id,
            s.device_id,
            s.expires_at,
            u.username,
            u.display_name,
            u.status AS user_status
         FROM sessions s
         JOIN users u
            ON u.id = s.user_id
         JOIN devices d
            ON d.id = s.device_id
            AND d.user_id = s.user_id
         WHERE s.token_hash = $1
           AND s.revoked_at IS NULL
           AND s.expires_at > NOW()
           AND d.revoked_at IS NULL
           AND u.status = 'active'
         LIMIT 1`,
        [tokenHash]
    );

    return result.rows[0] || null;
}

export async function revokeSession(sessionId, userId) {
    const result = await pool.query(
        `UPDATE sessions
         SET revoked_at = NOW()
         WHERE id = $1
           AND user_id = $2
           AND revoked_at IS NULL
         RETURNING id`,
        [sessionId, userId]
    );

    return result.rowCount === 1;
}