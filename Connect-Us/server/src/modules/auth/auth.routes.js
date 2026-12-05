import { Router } from "express";
import { register } from "./auth.controller.js";
import { verifyEmail } from "./verification.controller.js";
import { login } from "./login.controller.js";
import { logout } from "./logout.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";

const router = Router();

router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/login", login);
router.post("/logout", requireAuth, logout);

export default router;