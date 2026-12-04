
import pg from "pg";
import env from "./env.js";

const { Pool } = pg;

if (
  !env.database.name ||
  !env.database.user ||
  !env.database.password
) {
  throw new Error("Missing required database configuration");
}

export const pool = new Pool({
  host: env.database.host,
  port: env.database.port,
  database: env.database.name,
  user: env.database.user,
  password: env.database.password,

  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,

  application_name: "connect-us-api",
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

export async function testDatabaseConnection() {
    const result = await pool.query(`
    SELECT
      current_database() AS database,
      current_user AS database_user,
      NOW() AS server_time
  `);

    return result.rows[0];
}