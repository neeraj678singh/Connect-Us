import { randomUUID } from "node:crypto";

function initializeSocket(io) {
    io.on("connection", (socket) => {
        console.log("A user connected:", socket.id);

        socket.on("send_message", (data, acknowledge) => {
  // Validate incoming data
  if (
    !Number.isInteger(data?.chatId) ||
    typeof data?.text !== "string" ||
    !data.text.trim()
  ) {
    if (typeof acknowledge === "function") {
      acknowledge({
        ok: false,
        error: "Invalid message data",
      });
    }

    return;
  }

  // Create the message on the server
  const message = {
    id: randomUUID(),
    chatId: data.chatId,
    text: data.text.trim(),
    sentAt: new Date().toISOString(),
    senderSocketId: socket.id,
  };

  console.log("Message accepted:", message.id);

  // Broadcast to connected clients
  io.emit("receive_message", message);

  // Confirm server acceptance to the sender
  if (typeof acknowledge === "function") {
    acknowledge({
      ok: true,
      messageId: message.id,
      message: "Message accepted by server",
    });
  }
});


        socket.on("disconnect", () => {
            console.log("A user disconnected:", socket.id);
        });
    });
}

export default initializeSocket;