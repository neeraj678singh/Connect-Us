import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import errorHandler from "./middleware/errorHandler.js";
import env from "./config/env.js";

import healthRouter from "./routes/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import accountRoutes from "./modules/account/account.routes.js";
import messagingRoutes from "./modules/messaging/messaging.routes.js";
import usersRoutes from "./modules/users/users.routes.js";

import {
    establishCsrfContext,
    doubleCsrfProtection,
} from "./middleware/csrf.middleware.js";

const app = express();

app.set("trust proxy", 1);

app.use(cors({
    origin: env.frontendOrigin,
    credentials: true,
}));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/api", establishCsrfContext);
app.use("/api", doubleCsrfProtection);

app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

app.use("/api/auth", authRoutes);
app.use("/api/health", healthRouter);
app.use("/api/account", accountRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/conversations", messagingRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        code: "ROUTE_NOT_FOUND",
        message: "Route not found",
    });
});

app.use(errorHandler);

export default app;
