import { randomUUID } from "node:crypto";

function initializeSocket(io) {
    // Stores messages already processed during this server run
    const processedMessages = new Map();

    io.on("connection", (socket) => {
        console.log("A user connected:", socket.id);

        socket.on("send_message", (data, acknowledge) => {
            const clientMessageId = data?.clientMessageId;

            // Validate the incoming message
            if (
                typeof clientMessageId !== "string" ||
                !clientMessageId.trim() ||
                !Number.isInteger(data?.chatId) ||
                typeof data?.text !== "string" ||
                !data.text.trim()
            ) {
                acknowledge?.({
                    ok: false,
                    error: "Invalid message data",
                });

                return;
            }

            // Scope the ID to this connection for our current demo
            const idempotencyKey = `${socket.id}:${clientMessageId}`;

            const messageData = {
                chatId: data.chatId,
                text: data.text.trim(),
            };

            // Check whether this message was already processed
            const existingMessage = processedMessages.get(idempotencyKey);

            if (existingMessage) {
                // Don't allow the same ID to represent different content
                if (
                    existingMessage.chatId !== messageData.chatId ||
                    existingMessage.text !== messageData.text
                ) {
                    acknowledge?.({
                        ok: false,
                        error: "Message ID reused with different content",
                    });

                    return;
                }

                console.log("Duplicate message detected:", clientMessageId);

                // Return the original result without broadcasting again
                acknowledge?.({
                    ...existingMessage.acknowledgement,
                    duplicate: true,
                });

                return;
            }

            // Create the message
            const message = {
                id: randomUUID(),
                clientMessageId,
                chatId: messageData.chatId,
                text: messageData.text,
                sentAt: new Date().toISOString(),
                senderSocketId: socket.id,
            };

            const acknowledgement = {
                ok: true,
                messageId: message.id,
                message: "Message accepted by server",
            };

            // Record it before broadcasting
            processedMessages.set(idempotencyKey, {
                chatId: message.chatId,
                text: message.text,
                acknowledgement,
                message,
                senderSocketId: socket.id,
            });

            console.log("Message accepted:", message.id);

            io.emit("receive_message", message);

            acknowledge?.(acknowledgement);
        });

        socket.on("message_delivered", (data) => {
            const messageId = data?.messageId;

            if (typeof messageId !== "string") {
                return;
            }

            // Find the original message
            const record = [...processedMessages.values()].find(
                item => item.message.id === messageId
            );

            if (!record) {
                return;
            }

            // A sender cannot acknowledge their own message as received
            if (record.senderSocketId === socket.id) {
                return;
            }

            console.log("Message delivered:", messageId);

            // Notify the original sender
            io.to(record.senderSocketId).emit("message_delivery_receipt", {
                messageId,
                deliveredAt: new Date().toISOString(),
            });
        });

        socket.on("disconnect", () => {
            console.log("A user disconnected:", socket.id);
        });
    });
}

export default initializeSocket;