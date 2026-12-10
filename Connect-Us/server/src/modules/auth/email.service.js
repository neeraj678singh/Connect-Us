import { Resend } from "resend";
import env from "../../config/env.js";

console.log("Email configuration:", {
    apiKeyConfigured: Boolean(env.resendApiKey),
    senderConfigured: Boolean(env.emailFrom),
    frontendConfigured: Boolean(env.frontendOrigin),
});

const resend = new Resend(env.resendApiKey);

export async function sendVerificationEmail({ email, token }) {
    const verificationUrl = new URL(
        "/verify-email",
        env.frontendOrigin
    );

    verificationUrl.searchParams.set("token", token);

    const { data, error } = await resend.emails.send({
        from: env.emailFrom,
        to: email,
        subject: "Verify your LetConnectUs account",
        html: `
            <div>
                <h2>Welcome to LetConnectUs</h2>
                <p>Verify your email address to activate your account.</p>
                <p>
                    <a href="${verificationUrl.toString()}">
                        Verify email address
                    </a>
                </p>
                <p>This link expires in 30 minutes.</p>
            </div>
        `,
    });

    if (error) {
        console.error("Verification email delivery failed:", error);
        throw new Error("Could not send verification email");
    }

    return {
        sent: true,
        reason: "resend",
        messageId: data?.id ?? null,
    };
}