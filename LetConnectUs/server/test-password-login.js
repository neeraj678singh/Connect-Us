import { pool } from "./src/config/database.js";
import { verifyPassword } from "./src/modules/auth/password.service.js";

try {
    const result = await pool.query(
        `SELECT password_hash
         FROM users
         WHERE username = $1`,
        ["connect_test01"]
    );

    if (result.rowCount !== 1) {
        throw new Error("Test user not found");
    }

    const passwordHash = result.rows[0].password_hash;

    const matches = await verifyPassword(
        passwordHash,
        "2006"
    );

    console.log("Password matches:", matches);
} catch (error) {
    console.error("Test failed:", error.message);
} finally {
    await pool.end();
}