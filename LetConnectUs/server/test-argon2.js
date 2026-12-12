import argon2 from "argon2";

const testPassword = "ConnectUs_Test_2026!";

const hash = await argon2.hash(testPassword, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
});

console.log("Generated hash format:", hash.startsWith("$argon2id$"));
console.log("Generated hash length:", hash.length);

const result = await argon2.verify(hash, testPassword);

console.log("Controlled verification:", result);