
import { useState, useEffect } from "react";
import { socket } from "./socket";
import {
  Search, MessageCircle, Plus, Send,
  Paperclip, Smile, MoreVertical,
  Phone, Video, ArrowLeft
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
  const [backendStatus, setBackendStatus] = useState("connecting");
  const [chats, setChats] = useState(initialChats);
  const [activeId, setActiveId] = useState(1);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  useEffect(() => {
    socket.on("connect", () => {
      console.log("Connected to server:", socket.id);
    });

    socket.on("disconnect", (reason) => {
      console.log("Disconnected:", reason);
    });

    socket.connect();

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.disconnect();
    };
  }, []);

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

    const newMessage = {
      id: Date.now(),
      text: message.trim(),
      sender: "me",
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      })
    };

    setChats(previous =>
      previous.map(chat =>
        chat.id === activeId
          ? {
            ...chat,
            messages: [...chat.messages, newMessage],
            lastMessage: newMessage.text,
            time: newMessage.time
          }
          : chat
      )
    );

    setMessage("");
  }

  function selectChat(id) {
    setActiveId(id);
    setMobileChatOpen(true);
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
          <div className="profile-avatar">Y</div>

          <div>
            <strong>Your Account</strong>
            <p>Personal workspace</p>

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
