import { validateSession } from "../modules/auth/session.service.js";

export async function requireAuth(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                code: "UNAUTHENTICATED",
                message: "Authentication required",
            });
        }

        const token = authorization.slice(7);

        const session = await validateSession(token);

        if (!session) {
            return res.status(401).json({
                success: false,
                code: "INVALID_SESSION",
                message: "Your session is invalid or expired",
            });
        }

        req.user = {
            id: session.userId,
            username: session.username,
            displayName: session.displayName,
        };

        req.session = {
            id: session.id,
            deviceId: session.deviceId,
        };

        next();
    } catch (error) {
        next(error);
    }
}