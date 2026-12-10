
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import errorHandler from "./middleware/errorHandler.js";
import env from "./config/env.js";

import healthRouter from "./routes/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import accountRoutes from "./modules/account/account.routes.js";

import {
  establishCsrfContext,
  doubleCsrfProtection,
} from "./middleware/csrf.middleware.js";

const app = express();

// CORS
app.use(cors({
  origin: env.frontendOrigin,
  credentials: true,
}));

// Body parsing
app.use(express.json());

// Cookie parsing
app.use(cookieParser());

// CSRF protection
app.use("/api", establishCsrfContext);
app.use("/api", doubleCsrfProtection);

// Request logger
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/health", healthRouter);
app.use("/api/account", accountRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Route not found",
  });
});

// Centralized error handler
app.use(errorHandler);

export default app;
