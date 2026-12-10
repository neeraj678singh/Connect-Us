const isProduction = process.env.NODE_ENV === "production";

export const sessionCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
};

export const SESSION_COOKIE_NAME = "connect_us_session";