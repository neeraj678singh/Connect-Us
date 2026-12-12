import http from "node:http";
import { Server } from "socket.io";

import initializeSocket from "./sockets/index.js";
import app from "./app.js";
import env from "./config/env.js";
import { pool, testDatabaseConnection } from "./config/database.js";

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: env.frontendOrigin,
        methods: ["GET", "POST"],
        credentials: true,
    },
    // Socket.IO CORS does not by itself enforce the browser WebSocket Origin.
    allowRequest: (request, callback) => {
        const origin = request.headers.origin;
        if (!origin || origin === env.frontendOrigin) {
            return callback(null, true);
        }
        return callback("Origin not allowed", false);
    },
});

initializeSocket(io);

let isShuttingDown = false;

async function gracefulShutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`${signal} received. Starting graceful shutdown...`);

    server.close(async (serverError) => {
        if (serverError) console.error("HTTP server shutdown error:", serverError);

        try {
            await new Promise((resolve) => io.close(resolve));
            await pool.end();
            console.log("Graceful shutdown completed.");
            process.exit(serverError ? 1 : 0);
        } catch (error) {
            console.error("Shutdown failed:", error);
            process.exit(1);
        }
    });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

async function startServer() {
    try {
        const database = await testDatabaseConnection();
        console.log("PostgreSQL connected successfully:", {
            database: database.database,
            user: database.database_user,
        });

        server.listen(env.port, () => {
            console.log(`Server running on port ${env.port}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();
