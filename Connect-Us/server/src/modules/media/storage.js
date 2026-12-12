// Local-disk storage. To move to S3/R2, reimplement save, remove and send.
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import env from "../../config/env.js";
import { MessagingError } from "../messaging/messaging.errors.js";

const root = path.resolve(env.uploadDir);

function tooLarge() {
    return new MessagingError("The file is too large", 413, "FILE_TOO_LARGE");
}

// Streams the request body to disk without buffering the whole file.
export async function save(stream, maxBytes) {
    await fs.mkdir(root, { recursive: true });
    const key = randomUUID();
    const filePath = path.join(root, key);
    const handle = await fs.open(filePath, "wx");
    const headParts = [];
    let headLength = 0;
    let size = 0;

    try {
        for await (const chunk of stream) {
            size += chunk.length;
            if (size > maxBytes * 2) throw tooLarge(); // give up and drop the connection
            if (size > maxBytes) continue; // drain so the client can read the 413
            if (headLength < 16) {
                headParts.push(chunk.subarray(0, 16 - headLength));
                headLength += headParts.at(-1).length;
            }
            await handle.writeFile(chunk);
        }
        if (size > maxBytes) throw tooLarge();
        if (size === 0) throw new MessagingError("The file is empty", 400, "EMPTY_FILE");
        return { key, size, head: Buffer.concat(headParts) };
    } catch (error) {
        await remove(key);
        throw error;
    } finally {
        await handle.close();
    }
}

export async function remove(key) {
    await fs.rm(path.join(root, key), { force: true });
}

// sendFile handles Range requests, which video and audio seeking need.
export function send(res, key, next) {
    res.sendFile(key, { root, cacheControl: false }, (error) => {
        if (!error || res.headersSent) return;
        next(new MessagingError("File not found", 404, "NOT_FOUND"));
    });
}
