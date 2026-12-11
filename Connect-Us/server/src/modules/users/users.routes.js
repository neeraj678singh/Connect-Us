import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { searchUsersController } from "./users.controller.js";

const router = Router();

router.use(requireAuth);
router.get("/search", searchUsersController);

export default router;
