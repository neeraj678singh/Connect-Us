import { useAuth } from "./context/AuthContext.jsx";
import AuthPage from "./components/AuthPage.jsx";
import { useState, useEffect } from "react";
import { socket } from "./socket";
import {
  Search, MessageCircle, Plus, Send,
  Paperclip, Smile, MoreVertical,
  Phone, Video, ArrowLeft, LogOut
} from "lucide-react";
import "./App.css";

const initialChats = [
  {
    id: 1,
    name: "Rahul",
    avatar: "R",
    color: "#1677c8",
    lastMessage: "Hey, how are you?",
    time: "10:30 AM",
    messages: [
      { id: 1, text: "Hey! How are you?", sender: "them", time: "10:25 AM" },
      { id: 2, text: "I'm good. What about you?", sender: "me", time: "10:28 AM" },
      { id: 3, text: "Hey, how are you?", sender: "them", time: "10:30 AM" }
    ]
  },
  {
    id: 2,
    name: "Priya",
    avatar: "P",
    color: "#c0528b",
    lastMessage: "See you tomorrow!",
    time: "09:45 AM",
    messages: [
      { id: 1, text: "Are we meeting tomorrow?", sender: "them", time: "09:40 AM" },
      { id: 2, text: "Yes, definitely!", sender: "me", time: "09:42 AM" },
      { id: 3, text: "See you tomorrow!", sender: "them", time: "09:45 AM" }
    ]
  },
  {
    id: 3,
    name: "Development Team",
    avatar: "D",
    color: "#23856a",
    lastMessage: "Project looks good.",
    time: "Yesterday",
    messages: [
      { id: 1, text: "The new project is ready.", sender: "them", time: "Yesterday" },
      { id: 2, text: "Project looks good.", sender: "them", time: "Yesterday" }
    ]
  }
];

function App() {
  const { user, authLoading, authError, checkSession, logout } = useAuth();
  const [backendStatus, setBackendStatus] = useState("connecting");
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState(1);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  useEffect(() => {

    if (!user) {
      return;
    }

    function handleConnect() {
      console.log("Connected to server:", socket.id);

      socket.emit("ping_server", {
        message: "Hello from Connect-Us frontend!",
      });
    }

    function handlePong(data) {
      console.log("Server response:", data);
    }

    function handleDisconnect(reason) {
      console.log("Disconnected:", reason);
    }

    function handleIncomingMessage(data) {
      const isSender = data.senderSocketId === socket.id;

      const newMessage = {
        id: data.id,
        text: data.text,
        sender: isSender ? "me" : "them",
        time: new Date(data.sentAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setChats(previous =>
        previous.map(chat =>
          chat.id === data.chatId
            ? {
              ...chat,
              messages: [...chat.messages, newMessage],
              lastMessage: newMessage.text,
              time: newMessage.time,
            }
            : chat
        )
      );

      // Only the receiving client acknowledges delivery
      if (!isSender) {
        socket.emit("message_delivered", {
          messageId: data.id,
        });
      }
    }

    function handleDeliveryReceipt(data) {
      console.log("Message delivered to another client:", data);
    }

    socket.on("message_delivery_receipt", handleDeliveryReceipt);

    socket.on("receive_message", handleIncomingMessage);
    socket.on("connect", handleConnect);
    socket.on("pong_server", handlePong);
    socket.on("disconnect", handleDisconnect);

    socket.connect();

    return () => {
      socket.off("receive_message", handleIncomingMessage);
      socket.off("connect", handleConnect);
      socket.off("pong_server", handlePong);
      socket.off("disconnect", handleDisconnect);
      socket.off("message_delivery_receipt", handleDeliveryReceipt);
      socket.disconnect();
    };

  }, [user]);

  useEffect(() => {
    async function checkBackend() {
      try {
        const response = await fetch(
          "http://localhost:3000/api/health"
        );

        if (!response.ok) {
          throw new Error("Backend request failed");
        }

        const data = await response.json();

        console.log("Backend response:", data);

        setBackendStatus("connected");
      } catch (error) {
        console.error("Backend connection error:", error);

        setBackendStatus("disconnected");
      }
    }

    checkBackend();
  }, []);

  const activeChat = chats.find(chat => chat.id === activeId);

  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(search.toLowerCase())
  );

  function sendMessage(e) {
    e.preventDefault();

    if (!message.trim() || !activeChat) return;

    if (!socket.connected) {
      console.error("Cannot send message: not connected");
      return;
    }

    const messageData = {
      clientMessageId: crypto.randomUUID(),
      chatId: activeId,
      text: message.trim(),
    };

    socket.timeout(5000).emit(
      "send_message",
      messageData,
      (error, response) => {
        if (error) {
          console.error("Acknowledgement timeout!");
          return;
        }

        if (!response.ok) {
          console.error("Message rejected:", response.error);
          return;
        }

        console.log("Message acknowledged:", response);
      }
    );

    setMessage("");
  }

  function selectChat(id) {
    setActiveId(id);
    setMobileChatOpen(true);
  }

  // temporary function to check duplicate message handling
  function testDuplicateMessage() {
    const testMessage = {
      clientMessageId: crypto.randomUUID(),
      chatId: activeId,
      text: "Testing duplicate prevention",
    };

    // First submission
    socket.emit("send_message", testMessage, (response) => {
      console.log("First submission:", response);
    });

    // Second submission with the SAME ID and content
    socket.emit("send_message", testMessage, (response) => {
      console.log("Second submission:", response);
    });
  }
  // 
  
  if (window.location.pathname === "/verify-email") {
    return <AuthPage />;
  }

  if (authLoading) {
    return <p>Checking your session...</p>;
  }

  if (authError) {
    return (
      <div>
        <h2>Unable to connect</h2>
        <p>We couldn't verify your session.</p>

        <button onClick={checkSession}>
          Retry
        </button>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="app">

      <aside className={`sidebar ${mobileChatOpen ? "mobile-hidden" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <MessageCircle size={27} />
            <h2>Connect</h2>
          </div>
          <button className="icon-button" aria-label="New chat">
            <Plus size={21} />
          </button>
        </div>

        <div className="search-box">
          <Search size={18} />
          <input
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="chat-heading">MESSAGES</div>

        <div className="chat-list">
          {filteredChats.map(chat => (
            <button
              key={chat.id}
              className={`chat-item ${activeId === chat.id ? "selected" : ""}`}
              onClick={() => selectChat(chat.id)}
            >
              <div
                className="avatar"
                style={{ background: chat.color }}
              >
                {chat.avatar}
              </div>

              <div className="chat-details">
                <div className="chat-top">
                  <strong>{chat.name}</strong>
                  <span>{chat.time}</span>
                </div>
                <p>{chat.lastMessage}</p>
              </div>
            </button>
          ))}
          {filteredChats.length === 0 && (
            <p className="empty-search">No conversations found.</p>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="profile-avatar">
            {user.displayName?.charAt(0).toUpperCase()}
          </div>

          <div>
            <strong>{user.displayName}</strong>
            <p>@{user.username}</p>

            <button
              className="icon-button"
              onClick={logout}
              aria-label="Log out"
            >
              <LogOut size={20} />
            </button>

            <div className={`backend-status ${backendStatus}`}>
              <span className="status-dot"></span>
              {backendStatus === "connecting" && "Connecting to server..."}
              {backendStatus === "connected" && "Server connected"}
              {backendStatus === "disconnected" && "Server unavailable"}
            </div>
          </div>
        </div>
      </aside>

      <main className={`chat-panel ${mobileChatOpen ? "mobile-visible" : ""}`}>
        {activeChat ? (
          <>
            <header className="chat-header">
              <button
                className="icon-button back-button"
                onClick={() => setMobileChatOpen(false)}
                aria-label="Back to conversations"
              >
                <ArrowLeft size={21} />
              </button>

              <div
                className="avatar small"
                style={{ background: activeChat.color }}
              >
                {activeChat.avatar}
              </div>

              <div className="header-info">
                <strong>{activeChat.name}</strong>
                <span>Conversation</span>
              </div>

              <div className="header-actions">
                <button className="icon-button" aria-label="Voice call">
                  <Phone size={19} />
                </button>
                <button className="icon-button" aria-label="Video call">
                  <Video size={20} />
                </button>
                <button className="icon-button" aria-label="More options">
                  <MoreVertical size={20} />
                </button>
              </div>
            </header>

            <section className="messages">
              <div className="date-label">TODAY</div>

              {activeChat.messages.map(msg => (
                <div
                  key={msg.id}
                  className={`message-row ${msg.sender === "me" ? "sent" : "received"}`}
                >
                  <div className="message-bubble">
                    <p>{msg.text}</p>
                    <span>{msg.time}</span>
                  </div>
                </div>
              ))}
            </section>

            <form className="message-form" onSubmit={sendMessage}>
              <button
                type="button"
                className="icon-button"
                aria-label="Add attachment"
              >
                <Paperclip size={21} />
              </button>

              <input
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Type your message..."
              />

              {/* insert test components here */}
              <button type="button" onClick={testDuplicateMessage}>
                Test duplicate prevention
              </button>
              {/*  */}

              <button
                type="button"
                className="icon-button emoji-button"
                aria-label="Emoji"
              >
                <Smile size={21} />
              </button>

              <button
                type="submit"
                className="send-button"
                disabled={!message.trim()}
                aria-label="Send message"
              >
                <Send size={19} />
              </button>
            </form>
          </>
        ) : (
          <div className="welcome">
            <MessageCircle size={55} />
            <h2>Welcome to Connect</h2>
            <p>Select a conversation to start messaging.</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
