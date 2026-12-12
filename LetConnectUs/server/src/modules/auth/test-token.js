import {
    generateVerificationToken,
    hashToken,
} from "./token.service.js";

const token = generateVerificationToken();
const tokenHash = hashToken(token);

console.log("Token length:", token.length);
console.log("Hash length:", tokenHash.length);
