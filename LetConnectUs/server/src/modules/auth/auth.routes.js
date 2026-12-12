import { Router } from "express";
import { register } from "./auth.controller.js";
import { verifyEmail } from "./verification.controller.js";
import { login } from "./login.controller.js";
import { logout } from "./logout.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { getSessions } from "./sessions.controller.js";
import { revokeSessionController } from "./revoke-session.controller.js";
import { logoutAll } from "./logout-all.controller.js";
import { getCsrfToken } from "./csrf.controller.js";

const router = Router();

router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/login", login);
router.post("/logout", requireAuth, logout);
router.post("/logout-all", requireAuth, logoutAll);
router.get("/sessions", requireAuth, getSessions);
router.get("/csrf-token", getCsrfToken);
router.delete(
    "/sessions/:sessionId",
    requireAuth,
    revokeSessionController
);

export default router;