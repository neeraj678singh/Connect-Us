import express from "express";
import cors from "cors";
import errorHandler from "./middleware/errorHandler.js";
import env from "./config/env.js";
import healthRouter from "./routes/health.routes.js";

const app = express();

// Middleware
app.use(cors({ origin: env.frontendOrigin }));
app.use(express.json());

// Request logger
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Routes
app.use("/api/health", healthRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Route not found",
  });
});

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;