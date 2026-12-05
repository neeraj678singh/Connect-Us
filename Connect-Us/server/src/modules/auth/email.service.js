export async function sendVerificationEmail({ email, token }) {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Email provider is not configured");
    }

    if (process.env.DEV_EMAIL_PREVIEW_ENABLED !== "true") {
        return {
            sent: false,
            reason: "development_preview_disabled",
        };
    }

    const baseUrl = process.env.APP_BASE_URL;

    if (!baseUrl) {
        throw new Error("APP_BASE_URL is not configured");
    }

    const verificationUrl = new URL("/verify-email", baseUrl);
    verificationUrl.searchParams.set("token", token);

    console.info("\n--- DEVELOPMENT EMAIL PREVIEW ---");
    console.info(`Recipient: ${email}`);
    console.info(`Verification URL: ${verificationUrl.toString()}`);
    console.info("----------------------------------\n");

    return {
        sent: true,
        reason: "development_preview",
    };
}