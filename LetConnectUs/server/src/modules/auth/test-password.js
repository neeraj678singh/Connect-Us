import {
    hashPassword,
    verifyPassword,
} from "./password.service.js";

const password = "a-strong-password-123";

const passwordHash = await hashPassword(password);

console.log("Password hash generated:", Boolean(passwordHash));

const correctPassword = await verifyPassword(
    passwordHash,
    password
);

const incorrectPassword = await verifyPassword(
    passwordHash,
    "incorrect-password"
);

console.log("Correct password:", correctPassword);
console.log("Incorrect password:", incorrectPassword);