import { registerSchema } from "./auth.validation.js";

const testData = {
    username: "neeraj@01",
    displayName: "Neeraj",
    email: "neeraj@example.com",
    password: "a-strong-password-123",
};

const result = registerSchema.safeParse(testData);

if (result.success) {
    console.log("Validation successful:", result.data);
} else {
    console.log("Validation failed:", result.error.issues);
}