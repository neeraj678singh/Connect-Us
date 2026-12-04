import http from "node:http";
import { Server } from "socket.io";
import initializeSocket from "./sockets/index.js";
import app from "./app.js";
import env from "./config/env.js";
import { testDatabaseConnection } from "./config/database.js";

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.frontendOrigin,
    methods: ["GET", "POST"],
  },
});

initializeSocket(io);

async function startServer() {
  try {
    const database = await testDatabaseConnection();

    console.log("PostgreSQL connected successfully:", {
      database: database.database,
      user: database.database_user,
    });

    // Start your existing HTTP server here.
    server.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();