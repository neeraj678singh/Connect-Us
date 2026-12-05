import { logoutAllDevices } from "./session.service.js";

export async function logoutAll(req, res, next) {
    try {
        const revokedCount = await logoutAllDevices(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Logged out from all devices successfully",
            data: {
                revokedSessions: revokedCount,
            },
        });
    } catch (error) {
        next(error);
    }
}