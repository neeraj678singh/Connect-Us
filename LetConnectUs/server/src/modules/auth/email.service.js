import env from "../../config/env.js";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

// Accepts "you@example.com" or "LetConnectUs <you@example.com>".
function parseSender(value = "") {
    const match = value.match(/^(.*)<(.+)>$/);
    return match
        ? { name: match[1].trim() || "LetConnectUs", email: match[2].trim() }
        : { name: "LetConnectUs", email: value.trim() };
}

export async function sendVerificationEmail({ email, token }) {
    if (!env.brevoApiKey || !env.emailFrom) {
        throw new Error("BREVO_API_KEY or EMAIL_FROM is not set");
    }

    const verificationUrl = new URL("/verify-email", env.frontendOrigin);
    verificationUrl.searchParams.set("token", token);

    const response = await fetch(BREVO_URL, {
        method: "POST",
        headers: {
            "api-key": env.brevoApiKey,
            "content-type": "application/json",
            accept: "application/json",
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
            sender: parseSender(env.emailFrom),
            to: [{ email }],
            subject: "Verify your LetConnectUs account",
            htmlContent: `
                <div>
                    <h2>Welcome to LetConnectUs</h2>
                    <p>Verify your email address to activate your account.</p>
                    <p><a href="${verificationUrl.toString()}">Verify email address</a></p>
                    <p>This link expires in 30 minutes.</p>
                </div>
            `,
        }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        console.error("Brevo rejected the email:", response.status, data.code, data.message);
        throw new Error("Could not send verification email");
    }

    return { sent: true, reason: "brevo", messageId: data.messageId ?? null };
}