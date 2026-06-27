"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage, ComposerAttachment, ConversationSummary, MessageMedia, ProfileName } from "@/types/domain";
import { createEncryptedMessage } from "@/features/messaging/send-message";
import { markMessageDelivered, markMessageRead, softDeleteMessage } from "@/features/messaging/message-state";
import { formatFileSize, removeAttachmentBlob, stageAttachmentFile, type StoredAttachmentBlob } from "@/features/attachments/file-store";
import { openCiphertext, sealPlaintext } from "@/lib/crypto/primitives";
import {
  buildMessagePayload,
  parseMessagePayload,
  previewFromPayload,
  serializeMessagePayload,
  type RichMessagePayload,
} from "@/lib/message-payload";
import { getClientSocket } from "@/lib/socket";
import { notifyIncomingMessage, isDesktop } from "@/lib/desktop";
import {
  buildConversationsForUser,
  clearAllWorkspaceData,
  conversationIdForPair,
  getProfileKey,
  getRegisteredProfiles,
  hasProfilePassword,
  initialOnlineUsers,
  loadStoredMessages,
  messagesForUser,
  migrateWorkspaceData,
  partnerForConversation,
  profileOptions,
  profileStorageKeys as storageKeys,
  resolveProfileName,
  saveStoredMessages,
  setRegisteredProfiles,
} from "@/features/messaging/workspace";

export type AppSection = "chat" | "settings";
export type DemoUser = ProfileName;
export type ComposerMode = "compose" | "reply" | "edit";
export { profileOptions };

const nowLabel = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const attachmentSeed: ComposerAttachment[] = [
  { id: "a1", name: "design-preview.png", mimeType: "image/png", sizeLabel: "1.2 MB", kind: "image" },
  { id: "a2", name: "notes.md", mimeType: "text/markdown", sizeLabel: "12 KB", kind: "file" },
];

type ComposerState = {
  text: string;
  replyToId?: string;
  editMessageId?: string;
  quoteText?: string;
  draftKey: string;
};

type GateStatus = "locked" | "need_profile" | "ready";

function setCookie(name: string, value: string, maxAgeSeconds = 31536000) {
  document.cookie = `${name}=${value}; path=/; max-age=${maxAgeSeconds}; samesite=lax`;
}

function clearCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; samesite=strict`;
}

export function useMessenger() {
  const [gateStatus, setGateStatus] = useState<GateStatus>("locked");
  const [gatePassword, setGatePassword] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>("chat");
  const [activeUser, setActiveUser] = useState<DemoUser>("Cat");
  const [search, setSearch] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [onlineUsers, setOnlineUsers] = useState<Record<DemoUser, boolean>>(() => initialOnlineUsers("Cat"));
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<"connecting" | "connected" | "degraded">("connected");
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [attachments] = useState(attachmentSeed);
  const [composer, setComposer] = useState<ComposerState>({ text: "", draftKey: "" });
  const [toast, setToast] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [profileSetupMode, setProfileSetupMode] = useState<"register" | "login">("register");
  const [profilePassword, setProfilePassword] = useState("");
  const [profileConfirmPassword, setProfileConfirmPassword] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [entryPasswordInput, setEntryPasswordInput] = useState("");
  const [profileNameInput, setProfileNameInput] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [profileUnlocked, setProfileUnlocked] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<MessageMedia[]>([]);
  const [pendingFiles, setPendingFiles] = useState<StoredAttachmentBlob[]>([]);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const idleTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    migrateWorkspaceData();

    const hasCookie = typeof document !== "undefined" && document.cookie.includes("irshad_entry_ok=1");
    const entryGranted = window.localStorage.getItem(storageKeys.gate) === "true" && hasCookie;
    const onboarded = window.localStorage.getItem(storageKeys.onboarding) === "true";
    const storedProfile = window.localStorage.getItem(storageKeys.activeUser);
    const profile =
      storedProfile && profileOptions.includes(storedProfile as ProfileName) ? (storedProfile as ProfileName) : profileOptions[0];

    setActiveUser(profile);

    if (entryGranted) {
      if (onboarded && hasProfilePassword(profile)) {
        setGateStatus("ready");
        setProfileUnlocked(true);
      } else {
        setGateStatus("need_profile");
        setProfileSetupMode(hasProfilePassword(profile) ? "login" : "register");
        setProfileUnlocked(false);
      }
    } else {
      setGateStatus("locked");
      setProfileUnlocked(false);
    }
  }, []);

  useEffect(() => {
    if (gateStatus !== "ready") return;

    const online = initialOnlineUsers(activeUser);
    const built = buildConversationsForUser(activeUser, online);
    setOnlineUsers(online);
    setConversations(built);

    const defaultConversationId = built[0]?.id ?? "";
    setActiveConversationId((current) => (built.some((conversation) => conversation.id === current) ? current : defaultConversationId));

    setMessages(messagesForUser(activeUser, loadStoredMessages()));
  }, [activeUser, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    saveStoredMessages(messages);
  }, [messages, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "need_profile") return;
    if (hasProfilePassword(activeUser)) {
      setProfileSetupMode("login");
    }
  }, [activeUser, gateStatus]);

  const activeConversation = useMemo(() => {
    const found = conversations.find((conversation) => conversation.id === activeConversationId);
    if (found) return found;
    if (conversations[0]) return conversations[0];
    return {
      id: "",
      title: "—",
      handle: "",
      presence: "offline" as const,
      status: "Pick a conversation",
      unreadCount: 0,
    };
  }, [activeConversationId, conversations]);

  const visibleConversations = useMemo(() => {
    let list = conversations.filter((conversation) => {
      const query = conversationSearch.toLowerCase();
      return (
        !query ||
        conversation.title.toLowerCase().includes(query) ||
        conversation.handle.toLowerCase().includes(query) ||
        conversation.lastMessage?.toLowerCase().includes(query)
      );
    });
    if (favoritesOnly) list = list.filter((conversation) => conversation.favorite);
    return list;
  }, [conversationSearch, conversations, favoritesOnly]);

  const conversationMessages = useMemo(() => {
    let list = messages.filter((message) => message.conversationId === activeConversationId);
    if (search) {
      const query = search.toLowerCase();
      list = list.filter((message) => (message.displayText ?? message.plaintextPreview ?? "").toLowerCase().includes(query));
    }
    if (pinnedOnly) list = list.filter((message) => message.pinned);
    return list;
  }, [activeConversationId, messages, pinnedOnly, search]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    const storedDraft = window.localStorage.getItem(`draft:${activeConversationId}:${activeUser}`) ?? "";
    setComposer((current) => ({ ...current, text: storedDraft, draftKey: `${activeConversationId}:${activeUser}` }));
  }, [activeConversationId, activeUser, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    window.localStorage.setItem(`draft:${composer.draftKey}`, composer.text);
    setDrafts((current) => ({ ...current, [composer.draftKey]: composer.text }));
  }, [composer.draftKey, composer.text, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    const socket = getClientSocket();
    socket.connect();
    setConnectionState("connecting");
    socket.emit("auth:join", { userId: activeUser });
    socket.emit("conversation:join", { conversationId: activeConversationId });
    setConnectionState("connected");

    const handleIncoming = async (event: {
      messageId: string;
      senderId: string;
      receiverId: string;
      senderDeviceId: string;
      conversationId: string;
      ciphertext: string;
      nonce: string;
    }) => {
      if (event.senderId === activeUser) return;

      let payload: RichMessagePayload = { text: "Encrypted message" };
      try {
        const plain = await openCiphertext({ ciphertext: event.ciphertext, nonce: event.nonce });
        payload = parseMessagePayload(plain);
      } catch {
        // keep fallback label
      }

      setMessages((current) => {
        if (current.some((message) => message.id === event.messageId)) return current;
        return [
          ...current,
          {
            id: event.messageId,
            conversationId: event.conversationId,
            senderId: event.senderId,
            receiverId: event.receiverId,
            senderDeviceId: event.senderDeviceId,
            ciphertext: event.ciphertext,
            nonce: event.nonce,
            media: payload.media,
            plaintextPreview: previewFromPayload(payload),
            displayText: payload.text,
            sentAt: nowLabel(),
            status: "DELIVERED",
          },
        ];
      });
      if (isDesktop()) {
        notifyIncomingMessage(event.senderId, previewFromPayload(payload));
        setSelectedMessageId(event.messageId);
      }
    };

    const handleTyping = ({ userId, isTyping }: { userId: string; isTyping: boolean }) => {
      if (userId === activeUser) return;
      setTypingUser(isTyping ? userId : null);
    };

    const handlePresence = ({ userId, status, lastSeenAt }: { userId: DemoUser; status: "online" | "offline"; lastSeenAt?: string }) => {
      if (userId === activeUser) return;
      const isOnline = status === "online";
      setOnlineUsers((current) => ({ ...current, [userId]: isOnline }));
      setConversations((current) =>
        current.map((conversation) =>
          conversation.title === userId
            ? {
                ...conversation,
                presence: isOnline ? "online" : "offline",
                lastActiveAt: isOnline ? "Online now" : lastSeenAt ?? "Offline",
              }
            : conversation,
        ),
      );
    };

    const handleReceipt = ({ messageId, deliveredAt, readAt }: { messageId: string; deliveredAt?: string; readAt?: string }) => {
      setMessages((current) =>
        current.map((message) => {
          if (message.id !== messageId) return message;
          if (readAt) return markMessageRead(message, readAt);
          if (deliveredAt) return markMessageDelivered(message, deliveredAt);
          return message;
        }),
      );
    };

    socket.on("message:incoming", handleIncoming);
    socket.on("typing:update", handleTyping);
    socket.on("presence:update", handlePresence);
    socket.on("message:receipt", handleReceipt);

    return () => {
      socket.off("message:incoming", handleIncoming);
      socket.off("typing:update", handleTyping);
      socket.off("presence:update", handlePresence);
      socket.off("message:receipt", handleReceipt);
      socket.disconnect();
    };
  }, [activeConversationId, activeUser, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;

    const resetIdleTimer = () => {
      if (idleTimeoutRef.current) {
        window.clearTimeout(idleTimeoutRef.current);
      }
      idleTimeoutRef.current = window.setTimeout(() => {
        logout();
        setGateError("Session expired after inactivity. Enter the access code again.");
      }, 15 * 60 * 1000);
    };

    const activityEvents = ["pointerdown", "keydown", "scroll", "mousemove", "touchstart"] as const;
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (idleTimeoutRef.current) window.clearTimeout(idleTimeoutRef.current);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetIdleTimer));
    };
  }, [gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    const onScroll = () => {
      const container = messageListRef.current;
      if (!container) return;
      const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 120;
      setShowScrollToBottom(!nearBottom);
    };
    const container = messageListRef.current;
    container?.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => container?.removeEventListener("scroll", onScroll);
  }, [conversationMessages.length, gateStatus]);

  useEffect(() => {
    if (gateStatus !== "ready") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("conversation-search")?.focus();
      }
      if (event.key === "Escape") {
        setSelectedMessageId(null);
        setShowSettings(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gateStatus]);

  const syncConversationPreview = (conversationId: string, preview: string) => {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              lastMessage: preview,
              lastActiveAt: "Just now",
              unreadCount: conversation.unreadCount + 1,
            }
          : conversation,
      ),
    );
  };

  const grantEntryAccess = () => {
    setCookie("irshad_entry_ok", "1", 15 * 60);
    window.localStorage.setItem(storageKeys.gate, "true");
    setGateStatus(window.localStorage.getItem(storageKeys.onboarding) === "true" ? "ready" : "need_profile");
    setGateError(null);
    setEntryPasswordInput("");
  };

  const submitEntryPassword = async () => {
    const input = entryPasswordInput.trim();
    if (!input) {
      setGateError("Enter the access code");
      return;
    }

    const verifyLocally = () => {
      const expected = process.env.NEXT_PUBLIC_ENTRY_PASSWORD?.trim();
      if (!expected) {
        setGateError("Access lock is not configured. Set NEXT_PUBLIC_ENTRY_PASSWORD in .env and rebuild the desktop app.");
        return false;
      }
      if (input !== expected) {
        setGateError("Wrong access code");
        return false;
      }
      grantEntryAccess();
      return true;
    };

    if (isDesktop()) {
      verifyLocally();
      return;
    }

    try {
      const response = await fetch("/api/auth/verify-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: input }),
      });

      if (response.status === 503) {
        setGateError("Server access lock is not configured. Check ENTRY_PASSWORD in .env");
        return;
      }

      if (!response.ok) {
        setGateError("Wrong access code");
        return;
      }

      grantEntryAccess();
      return;
    } catch {
      verifyLocally();
    }
  };

  const availableProfileOptions = profileOptions.filter((profile) => {
    const registered = getRegisteredProfiles();
    return !registered.includes(profile) || profile === activeUser;
  });

  const saveProfile = () => {
    const resolved = resolveProfileName(profileNameInput);
    if (!resolved) {
      setProfileError("Type a profile name like cat or fox (spelling can be messy — we detect the animal in it).");
      return;
    }

    setActiveUser(resolved);
    const passwordStoreKey = getProfileKey(resolved);
    const existing = window.localStorage.getItem(passwordStoreKey);
    if (profileSetupMode === "register") {
      if (!profilePassword || profilePassword.length < 6) {
        setProfileError("Use a longer profile password");
        return;
      }
      if (profilePassword !== profileConfirmPassword) {
        setProfileError("Passwords do not match");
        return;
      }
      if (existing) {
        setProfileError("Profile already exists. Switch to login.");
        return;
      }
      const registeredProfiles = getRegisteredProfiles();
      if (registeredProfiles.includes(resolved) && !existing) {
        setProfileError("That animal name is already reserved");
        return;
      }
      window.localStorage.setItem(passwordStoreKey, profilePassword);
      window.localStorage.setItem(storageKeys.activeUser, resolved);
      window.localStorage.setItem(storageKeys.onboarding, "true");
      setRegisteredProfiles([...getRegisteredProfiles(), resolved]);
      setGateStatus("ready");
      setProfileUnlocked(true);
      setProfileError(null);
      setProfilePassword("");
      setProfileConfirmPassword("");
      setProfileNameInput("");
      setToast(`${resolved} profile registered — chat history starts empty`);
      return;
    }

    if (!existing) {
      setProfileError(`No saved profile for ${resolved}. Register first.`);
      return;
    }
    if (existing !== profilePassword) {
      setProfileError("Wrong profile password");
      return;
    }
    window.localStorage.setItem(storageKeys.activeUser, resolved);
    window.localStorage.setItem(storageKeys.onboarding, "true");
    setRegisteredProfiles([...getRegisteredProfiles(), resolved]);
    setGateStatus("ready");
    setProfileUnlocked(true);
    setProfileError(null);
    setProfilePassword("");
    setProfileConfirmPassword("");
    setProfileNameInput("");
    setToast(`Welcome back, ${resolved}`);
  };

  const switchProfile = (profile: DemoUser) => {
    setActiveUser(profile);
    setProfileNameInput(profile);
    window.localStorage.setItem(storageKeys.activeUser, profile);
    setProfileSetupMode(hasProfilePassword(profile) ? "login" : "register");
    setProfilePassword("");
    setProfileConfirmPassword("");
    setProfileError(null);
  };

  const switchAccount = () => {
    window.localStorage.removeItem(storageKeys.onboarding);
    window.localStorage.removeItem(storageKeys.activeUser);
    setGateStatus("need_profile");
    setProfileSetupMode("login");
    setProfileNameInput("");
    setProfilePassword("");
    setProfileConfirmPassword("");
    setProfileError(null);
    setProfileUnlocked(false);
    setToast("Sign in with your profile password");
  };

  const logout = () => {
    window.localStorage.removeItem(storageKeys.gate);
    window.localStorage.removeItem(storageKeys.onboarding);
    window.localStorage.removeItem(storageKeys.activeUser);
    clearCookie("irshad_entry_ok");
    setGateStatus("locked");
    setEntryPasswordInput("");
    setProfileNameInput("");
    setProfilePassword("");
    setProfileConfirmPassword("");
    setGateError(null);
    setProfileError(null);
    setProfileUnlocked(false);
    setToast("Logged out (profiles stay saved on this device)");
  };

  const resetSessionCookie = () => {
    clearCookie("irshad_entry_ok");
    window.localStorage.removeItem(storageKeys.gate);
    window.localStorage.removeItem(storageKeys.onboarding);
    setGateStatus("locked");
    setToast("Entry session cleared");
  };

  const resetWorkspace = () => {
    clearAllWorkspaceData();
    clearCookie("irshad_entry_ok");
    setMessages([]);
    setConversations([]);
    setActiveConversationId("");
    setComposer({ text: "", draftKey: "" });
    setGateStatus("locked");
    setProfileSetupMode("register");
    setProfileNameInput("");
    setProfilePassword("");
    setProfileConfirmPassword("");
    setProfileError(null);
    setProfileUnlocked(false);
    setEntryPasswordInput("");
    setGateError(null);
    setActiveUser(profileOptions[0]);
    setToast("All profiles and chat history cleared on this device");
  };

  const addPendingFile = async (file: File) => {
    try {
      const staged = await stageAttachmentFile(file);
      setPendingFiles((current) => [...current, staged]);
      setToast(`Attached ${file.name}`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not attach file");
    }
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((current) => current.filter((file) => file.id !== id));
    removeAttachmentBlob(id);
  };

  const addPendingMedia = (media: MessageMedia) => {
    setPendingMedia((current) => [...current, media]);
    setToast(media.kind === "sticker" ? "Sticker added" : "GIF added");
  };

  const removePendingMedia = (index: number) => {
    setPendingMedia((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const clearComposerAttachments = () => {
    setPendingMedia([]);
    setPendingFiles([]);
  };

  const insertComposerText = (snippet: string) => {
    setComposer((current) => ({
      ...current,
      text: `${current.text}${current.text && !current.text.endsWith(" ") ? " " : ""}${snippet}`,
      draftKey: `${activeConversationId}:${activeUser}`,
    }));
  };

  const sendMessage = async (
    text: string,
    options?: { media?: MessageMedia[]; toastLabel?: string },
  ) => {
    const partner = partnerForConversation(activeConversationId, activeUser);
    if (!partner) {
      setToast("You can only message other people");
      return;
    }

    const fileMedia: MessageMedia[] = pendingFiles.map((file) => ({
      kind: file.mimeType.startsWith("image/") ? "image" : "file",
      attachmentId: file.id,
      name: file.name,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    }));

    const media = options?.media ?? [...pendingMedia, ...fileMedia];
    const trimmed = text.trim();

    if (!trimmed && !media.length) {
      setToast("Write a message or attach something first");
      return;
    }

    const payload = buildMessagePayload(trimmed, media.length ? media : undefined);
    const sealed = await sealPlaintext(serializeMessagePayload(payload));

    const socket = getClientSocket();
    const receiverId = partner;
    const senderDeviceId = `${activeUser.toLowerCase()}-device`;
    const nextMessage = createEncryptedMessage({
      conversationId: activeConversationId,
      senderId: activeUser,
      receiverId,
      senderDeviceId,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
    });

    const composedMessage: ChatMessage = {
      ...nextMessage,
      media: payload.media,
      plaintextPreview: previewFromPayload(payload),
      displayText: payload.text,
      status: "SENT",
      sentAt: nowLabel(),
    };

    setMessages((current) => [...current, composedMessage]);
    syncConversationPreview(activeConversationId, previewFromPayload(payload));
    if (!options?.media) {
      setComposer((current) => ({ ...current, text: "", replyToId: undefined, editMessageId: undefined, quoteText: undefined }));
      clearComposerAttachments();
      window.localStorage.removeItem(`draft:${activeConversationId}:${activeUser}`);
    }

    socket.emit("message:send", {
      messageId: nextMessage.id,
      conversationId: activeConversationId,
      senderId: activeUser,
      receiverId,
      senderDeviceId,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
    });

    socket.emit("message:receipt", {
      messageId: nextMessage.id,
      conversationId: activeConversationId,
      userId: receiverId,
      deliveredAt: new Date().toISOString(),
    });
    setToast(options?.toastLabel ?? "Message sent");
  };

  const sendSticker = async (sticker: { id: string; url: string; previewUrl?: string; title: string }) => {
    await sendMessage("", {
      media: [
        {
          kind: "sticker",
          url: sticker.url,
          previewUrl: sticker.previewUrl,
          title: sticker.title,
        },
      ],
      toastLabel: "Sticker sent",
    });
  };

  const updateComposer = (value: string) => setComposer((current) => ({ ...current, text: value, draftKey: `${activeConversationId}:${activeUser}` }));

  const startReply = (messageId: string) => {
    const target = messages.find((message) => message.id === messageId);
    setComposer((current) => ({
      ...current,
      replyToId: messageId,
      quoteText: target?.displayText ?? target?.plaintextPreview ?? "",
      editMessageId: undefined,
    }));
  };

  const startEdit = (messageId: string) => {
    const target = messages.find((message) => message.id === messageId);
    setComposer((current) => ({
      ...current,
      editMessageId: messageId,
      replyToId: undefined,
      quoteText: undefined,
      text: target?.displayText ?? target?.plaintextPreview ?? "",
    }));
  };

  const submitComposer = async (value: string) => {
    if (composer.editMessageId) {
      const updatedText = value.trim();
      if (!updatedText) return;
      setMessages((current) =>
        current.map((message) =>
          message.id === composer.editMessageId
            ? { ...message, displayText: updatedText, plaintextPreview: updatedText, editedAt: new Date().toISOString() }
            : message,
        ),
      );
      setComposer((current) => ({ ...current, editMessageId: undefined, text: "" }));
      setToast("Message edited");
      return;
    }
    await sendMessage(value);
  };

  const deleteMessage = (messageId: string) => {
    setMessages((current) => current.map((message) => (message.id === messageId ? softDeleteMessage(message) : message)));
    setToast("Message deleted");
  };

  const togglePin = (messageId: string) => {
    setMessages((current) => current.map((message) => (message.id === messageId ? { ...message, pinned: !message.pinned } : message)));
  };

  const toggleFavoriteConversation = (conversationId: string) => {
    setConversations((current) => current.map((conversation) => (conversation.id === conversationId ? { ...conversation, favorite: !conversation.favorite } : conversation)));
  };

  const markViewed = () => {
    setMessages((current) =>
      current.map((message) =>
        message.conversationId === activeConversationId && message.senderId !== activeUser && !message.readAt
          ? markMessageRead(message)
          : message,
      ),
    );
  };

  const gateCopy = {
    entryPasswordInput,
    setEntryPasswordInput,
    submitEntryPassword,
    gateError,
    visiblePassword,
    setVisiblePassword,
    profileSetupMode,
    setProfileSetupMode: (mode: "register" | "login") => {
      setProfileSetupMode(mode);
      setProfileError(null);
      if (mode === "login") setProfileNameInput("");
    },
    profileNameInput,
    setProfileNameInput,
    profilePassword,
    setProfilePassword,
    profileConfirmPassword,
    setProfileConfirmPassword,
    profileError,
    saveProfile,
    resolveProfileName,
  };

  return {
    gateStatus,
    gateCopy,
    availableProfileOptions,
    profileUnlocked,
    section,
    setSection,
    activeUser,
    setActiveUser,
    switchProfile,
    switchAccount,
    registeredProfiles: getRegisteredProfiles(),
    logout,
    resetSessionCookie,
    resetWorkspace,
    search,
    setSearch,
    conversationSearch,
    setConversationSearch,
    drafts,
    conversations: visibleConversations,
    allConversations: conversations,
    activeConversation,
    messages: conversationMessages,
    allMessages: messages,
    activeConversationId,
    setActiveConversationId,
    onlineUsers,
    typingUser,
    connectionState,
    selectedMessageId,
    setSelectedMessageId,
    showScrollToBottom,
    showSettings,
    setShowSettings,
    favoritesOnly,
    setFavoritesOnly,
    pinnedOnly,
    setPinnedOnly,
    attachments,
    pendingMedia,
    pendingFiles,
    addPendingFile,
    removePendingFile,
    addPendingMedia,
    removePendingMedia,
    clearComposerAttachments,
    insertComposerText,
    formatFileSize,
    composer,
    setComposer,
    updateComposer,
    sendMessage,
    sendSticker,
    submitComposer,
    startReply,
    startEdit,
    deleteMessage,
    togglePin,
    toggleFavoriteConversation,
    markViewed,
    messageListRef,
    toast,
    setToast,
    reducedMotion,
    setReducedMotion,
  };
}
