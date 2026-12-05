import { logoutSession } from "./session.service.js";

export async function logout(req, res, next) {
    try {
        await logoutSession(req.session.id, req.user.id);

        return res.status(200).json({
            success: true,
            message: "Logged out successfully",
        });
    } catch (error) {
        next(error);
    }
}