import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  LogOut,
  MessageCircle,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { useAuth } from "./context/AuthContext.jsx";
import AuthPage from "./components/AuthPage.jsx";
import { emitWithAck, socket } from "./socket.js";
import {
  addGroupMember,
  createDirectConversation,
  createGroupConversation,
  deleteGroup,
  getConversationMessages,
  getConversations,
  leaveGroup,
  markConversationRead,
  removeGroupMember,
  renameGroupConversation,
  searchUsers,
  setGroupMemberRole,
  transferGroupOwnership,
  uploadAttachment,
  MAX_UPLOAD_MB,
} from "./services/messaging.service.js";
import Attachment from "./components/Attachment.jsx";
import CallOverlay from "./components/CallOverlay.jsx";
import { useCall } from "./hooks/useCall.js";
import "./App.css";

const AVATAR_COLORS = ["#1677c8", "#c0528b", "#23856a", "#8b5cf6", "#b7791f"];

function getInitial(value) {
  return (value || "?").trim().charAt(0).toUpperCase() || "?";
}

function getColor(value) {
  const input = value || "user";
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatMessageTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const ATTACHMENT_LABELS = { image: "Photo", video: "Video", audio: "Audio", file: "Document" };

function previewText(content, type, deleted) {
  if (deleted) return "Message deleted";
  return content || ATTACHMENT_LABELS[type] || "";
}

function normalizeConversation(row, currentUserId) {
  const participants = Array.isArray(row.participants) ? row.participants : [];
  const otherParticipants = participants.filter((participant) => participant.userId !== currentUserId);
  const isGroup = row.type === "group";
  const displayName = isGroup
    ? row.name || "Group conversation"
    : otherParticipants[0]?.displayName || otherParticipants[0]?.username || "Unknown user";
  const username = isGroup ? "" : otherParticipants[0]?.username || "";

  return {
    id: row.id,
    type: row.type,
    name: displayName,
    username,
    avatar: isGroup ? getInitial(displayName) : getInitial(displayName || username),
    color: getColor(isGroup ? row.id : otherParticipants[0]?.username || displayName),
    participants,
    myRole: row.my_role,
    lastMessage: row.last_message_id
      ? previewText(row.last_message_content, row.last_message_type, row.last_message_content === null)
      : "No messages yet",
    lastMessageAt: row.last_message_created_at,
    lastMessageSenderId: row.last_message_sender_id,
    unreadCount: Number(row.unread_count || 0),
  };
}

function normalizeMessage(row, currentUserId) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    sender: row.sender_id === currentUserId ? "me" : "them",
    text: row.content ?? "This message was deleted",
    type: row.message_type,
    attachment: row.attachment || null,
    senderName: row.sender_display_name || row.sender_username,
    createdAt: row.created_at,
    time: formatMessageTime(row.created_at),
    deleted: Boolean(row.deleted_at),
    receipts: row.receipts || [],
    deliveredAt: row.my_delivered_at,
    readAt: row.my_read_at,
  };
}

function App() {
  const { user, authLoading, authError, checkSession, logout, csrfToken } = useAuth();
  const [backendStatus, setBackendStatus] = useState("connecting");
  const [socketConnected, setSocketConnected] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [pageError, setPageError] = useState("");
  const [sending, setSending] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [newChatError, setNewChatError] = useState("");
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const calls = useCall(Boolean(user));
  const activeIdRef = useRef(activeId);
  const joinedConversationIdRef = useRef(null);
  const csrfTokenRef = useRef(csrfToken);
  const [composerMode, setComposerMode] = useState("direct");
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupPanelOpen, setGroupPanelOpen] = useState(false);
  const [groupActionError, setGroupActionError] = useState("");
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    csrfTokenRef.current = csrfToken;
  }, [csrfToken]);

  const clearJoinedRoom = useCallback((conversationId = null) => {
    if (conversationId && joinedConversationIdRef.current !== conversationId) return;
    joinedConversationIdRef.current = null;
  }, []);

  const joinConversationRoom = useCallback(async (conversationId) => {
    const result = await emitWithAck("join_conversation", { conversationId });
    if (result?.ok && result.conversationId === conversationId && activeIdRef.current === conversationId) {
      joinedConversationIdRef.current = conversationId;
      return true;
    }
    if (activeIdRef.current === conversationId) {
      clearJoinedRoom(conversationId);
      setPageError(result?.error || "Could not join this conversation.");
    }
    return false;
  }, [clearJoinedRoom]);

  useEffect(() => {
    if (user) return;

    // Clear the previous account's selected conversation.
    activeIdRef.current = null;
    setActiveId(null);

    // Clear the previous conversation's message state.
    setMessages([]);
    setLoadingMessages(false);

    // Return the message panel to its initial state.
    setMessage("");
    setMobileChatOpen(false);
    setPageError("");
  }, [user]);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) || null,
    [conversations, activeId],
  );

  const mergeConversationMessages = useCallback((conversationId, rows) => {
    const loaded = rows.map((row) => normalizeMessage(row, user.id));

    setMessages((previous) => {
      if (activeIdRef.current !== conversationId) return previous;

      const combined = new Map(loaded.map((item) => [item.id, item]));

      for (const item of previous) {
        if (item.conversationId === conversationId) {
          combined.set(item.id, item);
        }
      }

      return [...combined.values()].sort(
        (first, second) =>
          new Date(first.createdAt) - new Date(second.createdAt),
      );
    });
  }, [user]);

  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      `${conversation.name} ${conversation.username}`.toLowerCase().includes(query),
    );
  }, [conversations, conversationSearch]);

  const refreshConversations = useCallback(async (preferredId = null) => {
    setLoadingConversations(true);
    setPageError("");
    try {
      const response = await getConversations();
      const rows = response?.data?.conversations || [];
      const normalized = rows.map((row) => normalizeConversation(row, user.id));
      setConversations(normalized);
      const nextId = preferredId && normalized.some((item) => item.id === preferredId)
        ? preferredId
        : activeIdRef.current && normalized.some((item) => item.id === activeIdRef.current)
          ? activeIdRef.current
          : null;
      setActiveId(nextId);
    } catch (error) {
      setPageError(error.message || "Could not load conversations.");
    } finally {
      setLoadingConversations(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;

    let mounted = true;
    async function checkBackend() {
      try {
                const response = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:3000/api"}/health`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error("Backend unavailable");
        if (mounted) setBackendStatus("connected");
      } catch {
        if (mounted) setBackendStatus("disconnected");
      }
    }

    checkBackend();
    refreshConversations();

    function handleConnect() {
      setSocketConnected(true);
    }

    function handleDisconnect() {
      setSocketConnected(false);
      clearJoinedRoom();
    }

    function handleConversationUpdated() {
      refreshConversations();
    }

    function handleNewMessage(data) {
      if (!data?.id || !data?.conversation_id) return;

      const incoming = normalizeMessage(data, user.id);
      setMessages((previous) => {
        if (activeIdRef.current !== data.conversation_id) return previous;
        if (previous.some((item) => item.id === incoming.id)) return previous;
        return [...previous, incoming];
      });

      setConversations((previous) => previous.map((conversation) => {
        if (conversation.id !== data.conversation_id) return conversation;
        return {
          ...conversation,
          lastMessage: previewText(data.content, data.message_type, Boolean(data.deleted_at)),
          lastMessageAt: data.created_at,
          lastMessageSenderId: data.sender_id,
        };
      }));

      if (data.sender_id !== user.id && activeIdRef.current !== data.conversation_id) {
        // The server's unread_count is authoritative. Do not increment it
        // optimistically: the HTTP refresh may already include this message.
        refreshConversations();
      }

      if (data.sender_id !== user.id) {
        socket.emit("message_delivered", {
          conversationId: data.conversation_id,
          messageId: data.id,
        }, (result) => {
          if (result && !result.ok) console.error("Delivery receipt failed:", result.error);
        });

        if (activeIdRef.current === data.conversation_id) {
          (async () => {
            let result = await emitWithAck("mark_read", {
              conversationId: data.conversation_id,
              messageId: data.id,
            });
            if (result?.code === "JOIN_REQUIRED") {
              const joined = await joinConversationRoom(data.conversation_id);
              if (joined) {
                result = await emitWithAck("mark_read", {
                  conversationId: data.conversation_id,
                  messageId: data.id,
                });
              }
            }
            if (!result?.ok) {
              try {
                const response = await markConversationRead(
                  data.conversation_id,
                  data.id,
                  csrfTokenRef.current,
                );
                if (!response?.success) return;
              } catch (error) {
                console.error("REST read receipt failed:", error);
                return;
              }
            }
            setConversations((previous) => previous.map((conversation) =>
              conversation.id === data.conversation_id
                ? { ...conversation, unreadCount: 0 }
                : conversation,
            ));
          })();
        }
      }
    }

    function handleReceiptUpdated(data) {
      if (data?.conversationId !== activeIdRef.current) return;
      setMessages((previous) => previous.map((item) => item.id === data.messageId
        ? {
            ...item,
            receipts: item.receipts.map((receipt) => receipt.userId === data.userId
              ? { ...receipt, deliveredAt: data.deliveredAt, readAt: data.readAt }
              : receipt),
          }
        : item,
      ));
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("conversation_updated", handleConversationUpdated);
    socket.on("new_message", handleNewMessage);
    socket.on("message_receipt_updated", handleReceiptUpdated);
    socket.connect();

    return () => {
      mounted = false;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("conversation_updated", handleConversationUpdated);
      socket.off("new_message", handleNewMessage);
      socket.off("message_receipt_updated", handleReceiptUpdated);
      socket.disconnect();
    };
  }, [user, refreshConversations, clearJoinedRoom, joinConversationRoom]);

  useEffect(() => {
    if (!user || !activeId) {
      clearJoinedRoom();
      return undefined;
    }

    let cancelled = false;
    const conversationId = activeId;

    async function joinActiveRoom() {
      if (!socketConnected || !socket.connected) return;
      const joined = await joinConversationRoom(conversationId);
      if (cancelled || !joined) return;
    }

    joinActiveRoom();

    return () => {
      cancelled = true;
      if (socket.connected && joinedConversationIdRef.current === conversationId) {
        socket.emit("leave_conversation", { conversationId });
      }
      clearJoinedRoom(conversationId);
    };
  }, [user, activeId, socketConnected, joinConversationRoom, clearJoinedRoom]);

  useEffect(() => {
    if (!user || !activeId) {
      setMessages([]);
      setLoadingMessages(false);
      return undefined;
    }

    let cancelled = false;
    setMessages([]);
    setLoadingMessages(true);
    setPageError("");

    async function loadConversation() {
      try {
        const response = await getConversationMessages(activeId);
        if (cancelled) return;

        const rows = response?.data?.messages || [];
        mergeConversationMessages(activeId, rows);

        const inRoom = joinedConversationIdRef.current === activeId && socket.connected;
        if (inRoom) {
          const undelivered = rows.filter(
            (row) => row.sender_id !== user.id && !row.my_delivered_at,
          );

          for (const row of undelivered) {
            socket.emit("message_delivered", {
              conversationId: activeId,
              messageId: row.id,
            }, (result) => {
              if (result && !result.ok) {
                console.error("Delivery receipt failed:", result.error);
              }
            });
          }
        }

        const loaded = rows.map((row) => normalizeMessage(row, user.id));
        const watermark = loaded.length ? loaded[loaded.length - 1] : null;

        if (watermark) {
          let readSucceeded = false;

          if (joinedConversationIdRef.current === activeId && socket.connected) {
            const readResult = await emitWithAck("mark_read", {
              conversationId: activeId,
              messageId: watermark.id,
            });
            readSucceeded = Boolean(readResult?.ok);
          }

          if (!readSucceeded) {
            const readResponse = await markConversationRead(
              activeId,
              watermark.id,
              csrfTokenRef.current,
            );
            readSucceeded = Boolean(readResponse?.success);
          }

          if (cancelled) return;
          if (readSucceeded) {
            setConversations((previous) => previous.map((conversation) =>
              conversation.id === activeId
                ? { ...conversation, unreadCount: 0 }
                : conversation,
            ));
          }
        }
      } catch (error) {
        if (!cancelled) {
          setPageError(error.message || "Could not load this conversation.");
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    }

    loadConversation();

    return () => {
      cancelled = true;
    };
  }, [user, activeId, mergeConversationMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  useEffect(() => {
    const query = userSearch.trim();
    if (query.length < 2) {
      setUserResults([]);
      setSearchingUsers(false);
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingUsers(true);
      setNewChatError("");
      try {
        const response = await searchUsers(query);
        if (!cancelled) setUserResults(response?.data?.users || []);
      } catch (error) {
        if (!cancelled) {
          setUserResults([]);
          setNewChatError(error.message || "Could not search users.");
        }
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [userSearch]);

  async function handleSelectConversation(conversationId) {
    setGroupPanelOpen(false);
    setGroupActionError("");
    setActiveId(conversationId);
    setMobileChatOpen(true);
  }

  async function handleStartDirectChat(targetUser) {
    setCreatingConversation(true);
    setNewChatError("");
    try {
      const response = await createDirectConversation(targetUser.id, csrfToken);
      const conversationId = response?.data?.conversation?.id;
      if (!conversationId) throw new Error("The server did not return a conversation ID.");
      setNewChatOpen(false);
      setUserSearch("");
      setUserResults([]);
      setGroupMembers([]);
      setGroupName("");
      await refreshConversations(conversationId);
      setActiveId(conversationId);
      setMobileChatOpen(true);
    } catch (error) {
      setNewChatError(error.message || "Could not start the conversation.");
    } finally {
      setCreatingConversation(false);
    }
  }

  async function handleStartGroupChat() {
    const name = groupName.trim();
    if (!name || groupMembers.length < 1) {
      setNewChatError("A group needs a name and at least one other member.");
      return;
    }
    setCreatingConversation(true);
    setNewChatError("");
    try {
      const response = await createGroupConversation(
        name,
        groupMembers.map((member) => member.id),
        csrfToken,
      );
      const conversationId = response?.data?.conversation?.id;
      if (!conversationId) throw new Error("The server did not return a conversation ID.");
      setNewChatOpen(false);
      setUserSearch("");
      setUserResults([]);
      setGroupMembers([]);
      setGroupName("");
      await refreshConversations(conversationId);
      setActiveId(conversationId);
      setMobileChatOpen(true);
    } catch (error) {
      setNewChatError(error.message || "Could not create the group.");
    } finally {
      setCreatingConversation(false);
    }
  }

  function toggleGroupMember(result) {
    setGroupMembers((previous) => {
      if (previous.some((member) => member.id === result.id)) {
        return previous.filter((member) => member.id !== result.id);
      }
      return [...previous, result];
    });
  }

  async function runGroupAction(work) {
    setGroupActionError("");
    try {
      await work();
      await refreshConversations(activeId);
    } catch (error) {
      setGroupActionError(error.message || "The group action failed.");
    }
  }

  async function handleSendMessage(event) {
    event.preventDefault();
    const content = message.trim();
    if (!content || !activeConversation || sending) return;

    setSending(true);
    const payload = {
      conversationId: activeConversation.id,
      clientMessageId: crypto.randomUUID(),
      content,
    };

    try {
      if (joinedConversationIdRef.current !== activeConversation.id) {
        const joined = await joinConversationRoom(activeConversation.id);
        if (!joined) return;
      }

      let response = await emitWithAck("send_message", payload);
      if (response?.code === "JOIN_REQUIRED") {
        clearJoinedRoom(activeConversation.id);
        const joined = await joinConversationRoom(activeConversation.id);
        if (!joined) return;
        response = await emitWithAck("send_message", payload);
      }

      if (!response?.ok) {
        setPageError(response?.error || "The message could not be sent.");
        return;
      }

      setMessage("");
      setPageError("");
      const saved = normalizeMessage(response.message, user.id);
      setMessages((previous) => previous.some((item) => item.id === saved.id)
        ? previous
        : [...previous, saved],
      );
      setConversations((previous) => previous.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
              ...conversation,
              lastMessage: saved.text,
              lastMessageAt: saved.createdAt,
              lastMessageSenderId: user.id,
            }
          : conversation,
      ));
    } finally {
      setSending(false);
    }
  }

  async function handleSendFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeConversation || sending) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setPageError(`Files can be up to ${MAX_UPLOAD_MB} MB.`);
      return;
    }

    setSending(true);
    setPageError("");
    const conversationId = activeConversation.id;
    try {
      // Whatever is typed in the box goes along as the caption.
      const response = await uploadAttachment(
        conversationId,
        file,
        { clientMessageId: crypto.randomUUID(), caption: message.trim().slice(0, 1000) },
        csrfToken,
      );
      const saved = normalizeMessage(response.data.message, user.id);
      setMessage("");
      setMessages((previous) => (
        activeIdRef.current !== conversationId || previous.some((item) => item.id === saved.id)
          ? previous
          : [...previous, saved]
      ));
      await refreshConversations();
    } catch (error) {
      setPageError(error.message || "The file could not be sent.");
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    try {
      if (activeId && socket.connected) {
        socket.emit("leave_conversation", { conversationId: activeId });
      }
      await logout();
      socket.disconnect();
    } catch (error) {
      setPageError(error.message || "Could not log out.");
    }
  }

  if (window.location.pathname === "/verify-email") return <AuthPage />;
  if (authLoading) return <p>Checking your session...</p>;
  if (authError) {
    return (
      <div className="auth-error-screen">
        <h2>Unable to connect</h2>
        <p>We couldn't verify your session.</p>
        <button onClick={checkSession}>Retry</button>
      </div>
    );
  }
  if (!user) return <AuthPage />;

  return (
    <div className="app">
      <aside className={`sidebar ${mobileChatOpen ? "mobile-hidden" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <MessageCircle size={27} />
            <h2>LetConnectUs</h2>
          </div>
          <button
            className="icon-button"
            aria-label="New conversation"
            title="Start a conversation"
            onClick={() => {
              setNewChatError("");
              setComposerMode("direct");
              setGroupName("");
              setGroupMembers([]);
              setNewChatOpen(true);
            }}
          >
            <Plus size={21} />
          </button>
        </div>

        <div className="search-box">
          <Search size={18} />
          <input
            placeholder="Search conversations..."
            value={conversationSearch}
            onChange={(event) => setConversationSearch(event.target.value)}
          />
        </div>

        <div className="chat-heading">MESSAGES</div>
        <div className="chat-list">
          {loadingConversations && conversations.length === 0 && (
            <p className="empty-search">Loading conversations...</p>
          )}
          {filteredConversations.map((conversation) => (
            <button
              key={conversation.id}
              className={`chat-item ${activeId === conversation.id ? "selected" : ""}`}
              onClick={() => handleSelectConversation(conversation.id)}
            >
              <div className="avatar" style={{ background: conversation.color }}>
                {conversation.avatar}
              </div>
              <div className="chat-details">
                <div className="chat-top">
                  <strong>{conversation.name}</strong>
                  <span>{formatTime(conversation.lastMessageAt)}</span>
                </div>
                <p>
                  {conversation.type === "direct" && conversation.username
                    ? `@${conversation.username} · `
                    : ""}
                  {conversation.lastMessage}
                </p>
              </div>
              {conversation.unreadCount > 0 && (
                <span className="unread-count">{conversation.unreadCount}</span>
              )}
            </button>
          ))}
          {!loadingConversations && filteredConversations.length === 0 && (
            <p className="empty-search">
              {conversationSearch ? "No matching conversations." : "No conversations yet. Use + to find someone."}
            </p>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="profile-avatar">{getInitial(user.displayName || user.username)}</div>
          <div className="profile-details">
            <strong>{user.displayName}</strong>
            <p>@{user.username}</p>
            <div className={`backend-status ${backendStatus}`}>
              <span className="status-dot" />
              {backendStatus === "connecting" && "Connecting to server..."}
              {backendStatus === "connected" && "Server connected"}
              {backendStatus === "disconnected" && "Server unavailable"}
            </div>
          </div>
          <button className="icon-button" onClick={handleLogout} aria-label="Log out" title="Log out">
            <LogOut size={20} />
          </button>
        </div>
      </aside>

      <main className={`chat-panel ${mobileChatOpen ? "mobile-visible" : ""}`}>
        {activeConversation ? (
          <>
            <header className="chat-header">
              <button
                className="icon-button back-button"
                onClick={() => setMobileChatOpen(false)}
                aria-label="Back to conversations"
              >
                <ArrowLeft size={21} />
              </button>
              <div className="avatar small" style={{ background: activeConversation.color }}>
                {activeConversation.avatar}
              </div>
              <div className="header-info">
                <strong>{activeConversation.name}</strong>
                <span>
                  {activeConversation.type === "direct"
                    ? `@${activeConversation.username}`
                    : `${activeConversation.participants.length} participants`}
                </span>
              </div>
              <button
                className="icon-button"
                aria-label="Start voice call"
                title="Voice call"
                disabled={!socketConnected || Boolean(calls.call)}
                onClick={() => calls.startCall(activeConversation.id, "audio")}
              >
                <Phone size={20} />
              </button>
              <button
                className="icon-button"
                aria-label="Start video call"
                title="Video call"
                disabled={!socketConnected || Boolean(calls.call)}
                onClick={() => calls.startCall(activeConversation.id, "video")}
              >
                <Video size={21} />
              </button>
              {activeConversation.type === "group" && (
                <button
                  className="icon-button"
                  aria-label="Group details"
                  title="Group details"
                  onClick={() => {
                    setRenameValue(activeConversation.name);
                    setGroupActionError("");
                    setGroupPanelOpen((open) => !open);
                  }}
                >
                  <Users size={20} />
                </button>
              )}
            </header>
            {!calls.call && calls.activeCalls[activeConversation.id] && (
              <div className="call-banner">
                <span>
                  {calls.activeCalls[activeConversation.id].media === "video" ? "Video" : "Voice"} call in progress
                </span>
                <button
                  type="button"
                  className="call-button accept"
                  onClick={() => calls.joinCall(calls.activeCalls[activeConversation.id])}
                >
                  Join
                </button>
              </div>
            )}
            {groupPanelOpen && activeConversation.type === "group" && (
              <section className="group-panel">
                <h3>Group settings</h3>
                {(activeConversation.myRole === "owner" || activeConversation.myRole === "admin") && (
                  <form
                    className="group-rename"
                    onSubmit={(event) => {
                      event.preventDefault();
                      runGroupAction(() => renameGroupConversation(
                        activeConversation.id,
                        renameValue.trim(),
                        csrfToken,
                      ));
                    }}
                  >
                    <input
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      maxLength={100}
                      aria-label="Group name"
                    />
                    <button type="submit">Rename</button>
                  </form>
                )}
                <div className="group-members">
                  {activeConversation.participants.map((participant) => (
                    <div className="group-member" key={participant.userId}>
                      <div>
                        <strong>{participant.displayName}</strong>
                        <p>@{participant.username} · {participant.role}</p>
                      </div>
                      {participant.userId !== user.id && activeConversation.myRole === "owner" && (
                        <div className="group-member-actions">
                          {participant.role === "member" && (
                            <button
                              type="button"
                              onClick={() => runGroupAction(() => setGroupMemberRole(
                                activeConversation.id,
                                participant.userId,
                                "admin",
                                csrfToken,
                              ))}
                            >
                              Make admin
                            </button>
                          )}
                          {participant.role === "admin" && (
                            <button
                              type="button"
                              onClick={() => runGroupAction(() => setGroupMemberRole(
                                activeConversation.id,
                                participant.userId,
                                "member",
                                csrfToken,
                              ))}
                            >
                              Remove admin
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => runGroupAction(() => transferGroupOwnership(
                              activeConversation.id,
                              participant.userId,
                              csrfToken,
                            ))}
                          >
                            Transfer ownership
                          </button>
                        </div>
                      )}
                      {participant.userId !== user.id
                        && (activeConversation.myRole === "owner"
                          || (activeConversation.myRole === "admin" && participant.role === "member")) && (
                        <button
                          type="button"
                          onClick={() => runGroupAction(() => removeGroupMember(
                            activeConversation.id,
                            participant.userId,
                            csrfToken,
                          ))}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {(activeConversation.myRole === "owner" || activeConversation.myRole === "admin") && (
                  <div className="group-add">
                    <p>Search to add a member, then tap a result.</p>
                    <div className="new-chat-search">
                      <Search size={16} />
                      <input
                        value={userSearch}
                        onChange={(event) => setUserSearch(event.target.value)}
                        placeholder="Search accounts to add"
                      />
                    </div>
                    {userResults.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        className="user-result"
                        onClick={() => runGroupAction(() => addGroupMember(
                          activeConversation.id,
                          result.id,
                          csrfToken,
                        ))}
                      >
                        <strong>{result.displayName}</strong>
                        <span>@{result.username}</span>
                      </button>
                    ))}
                  </div>
                )}
                {groupActionError && <p className="page-error">{groupActionError}</p>}
                <div className="group-footer-actions">
                  {activeConversation.myRole !== "owner" && (
                    <button
                      type="button"
                      onClick={() => runGroupAction(async () => {
                        await leaveGroup(activeConversation.id, csrfToken);
                        setGroupPanelOpen(false);
                        setActiveId(null);
                      })}
                    >
                      Leave group
                    </button>
                  )}
                  {activeConversation.myRole === "owner" && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => runGroupAction(async () => {
                        await deleteGroup(activeConversation.id, csrfToken);
                        setGroupPanelOpen(false);
                        setActiveId(null);
                      })}
                    >
                      Delete group
                    </button>
                  )}
                </div>
              </section>
            )}

            <section className="messages">
              {loadingMessages && <p className="empty-search">Loading messages...</p>}
              {!loadingMessages && messages.length === 0 && (
                <p className="empty-search">No messages yet. Send the first message.</p>
              )}
              {messages.map((item) => (
                <div
                  key={item.id}
                  className={`message-row ${item.sender === "me" ? "sent" : "received"}`}
                >
                  <div className="message-bubble">
                    {activeConversation.type === "group" && item.sender !== "me" && (
                      <span className="sender-name" style={{ color: getColor(item.senderId) }}>{item.senderName}</span>
                    )}
                    {item.attachment && !item.deleted && (
                      <Attachment conversationId={item.conversationId} messageId={item.id} file={item.attachment} />
                    )}
                    {item.text && <p>{item.text}</p>}
                    <span>{item.time}</span>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </section>

            {pageError && <p className="page-error">{pageError}</p>}
            <form className="message-form" onSubmit={handleSendMessage}>
              <input ref={fileInputRef} type="file" hidden onChange={handleSendFile}
                accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/quicktime,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv,.zip" />
              <button
                type="button"
                className="icon-button"
                aria-label="Attach file"
                title="Attach a file"
                disabled={sending || !socketConnected}
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip size={19} />
              </button>
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Type your message..."
                maxLength={10000}
                aria-label="Message"
              />
              <button
                type="submit"
                className="send-button"
                disabled={!message.trim() || sending || !socketConnected}
                aria-label="Send message"
                title="Send message"
              >
                <Send size={19} />
              </button>
            </form>
          </>
        ) : (
          <div className="welcome">
            <MessageCircle size={55} />
            <h2>Welcome to LetConnectUs</h2>
            <p>Select a conversation or start a new one to begin messaging.</p>
            {pageError && <p className="page-error">{pageError}</p>}
          </div>
        )}
      </main>

      <CallOverlay calls={calls} conversations={conversations} />

      {newChatOpen && (
        <div
          className="new-chat-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setNewChatOpen(false);
          }}
        >
          <section className="new-chat-dialog" role="dialog" aria-modal="true" aria-labelledby="new-chat-title">
            <header className="new-chat-header">
              <div>
                <h2 id="new-chat-title">Start a conversation</h2>
                <p>Search by username or display name, or create a group.</p>
              </div>
              <button className="icon-button" onClick={() => setNewChatOpen(false)} aria-label="Close">
                <X size={20} />
              </button>
            </header>
            <div className="composer-tabs">
              <button
                type="button"
                className={composerMode === "direct" ? "active" : ""}
                onClick={() => setComposerMode("direct")}
              >
                Direct
              </button>
              <button
                type="button"
                className={composerMode === "group" ? "active" : ""}
                onClick={() => setComposerMode("group")}
              >
                Group
              </button>
            </div>
            {composerMode === "group" && (
              <div className="group-create-fields">
                <input
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="Group name"
                  maxLength={100}
                  aria-label="Group name"
                />
                {groupMembers.length > 0 && (
                  <div className="group-chips">
                    {groupMembers.map((member) => (
                      <button
                        type="button"
                        key={member.id}
                        onClick={() => toggleGroupMember(member)}
                      >
                        {member.displayName} ×
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="create-group-button"
                  disabled={creatingConversation}
                  onClick={handleStartGroupChat}
                >
                  Create group
                </button>
              </div>
            )}
            <div className="new-chat-search">
              <Search size={18} />
              <input
                autoFocus
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Enter at least 2 characters..."
              />
            </div>
            {newChatError && <p className="page-error">{newChatError}</p>}
            <div className="user-search-results">
              {searchingUsers && <p className="empty-search">Searching...</p>}
              {!searchingUsers && userSearch.trim().length < 2 && (
                <p className="empty-search">Type at least 2 characters to search.</p>
              )}
              {!searchingUsers && userSearch.trim().length >= 2 && userResults.length === 0 && !newChatError && (
                <p className="empty-search">No active accounts found.</p>
              )}
              {userResults.map((result) => (
                <button
                  className="user-result"
                  key={result.id}
                  disabled={creatingConversation}
                  onClick={() => (composerMode === "group"
                    ? toggleGroupMember(result)
                    : handleStartDirectChat(result))}
                >
                  <div className="avatar" style={{ background: getColor(result.username) }}>
                    {getInitial(result.displayName || result.username)}
                  </div>
                  <div>
                    <strong>{result.displayName}</strong>
                    <p>@{result.username}</p>
                  </div>
                  <UserPlus size={18} />
                </button>
              ))}
            </div>
            {creatingConversation && <p className="empty-search">Opening conversation...</p>}
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
