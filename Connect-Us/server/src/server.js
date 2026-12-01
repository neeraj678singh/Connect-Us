import http from "node:http";
import { Server } from "socket.io";

import app from "./app.js";
import env from "./config/env.js";
import initializeSocket from "./sockets/index.js";

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.frontendOrigin,
    methods: ["GET", "POST"],
  },
});

initializeSocket(io);

server.listen(env.port, () => {
  console.log(`Connect-Us server running on port ${env.port}`);
});