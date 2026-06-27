import type { ChatMessage, ConversationSummary, ProfileName } from "@/types/domain";

export const profileOptions: ProfileName[] = ["Cat", "Fox", "Owl", "Bear", "Lynx"];

/** Match cat / Fox / dfsdlkjfoxahf → canonical profile (case-insensitive, substring). */
export function resolveProfileName(input: string, allowed: ProfileName[] = profileOptions): ProfileName | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;

  for (const name of allowed) {
    if (normalized === name.toLowerCase()) return name;
  }

  const contained = allowed.filter((name) => normalized.includes(name.toLowerCase()));
  if (contained.length === 1) return contained[0];
  if (contained.length > 1) {
    return contained.sort((a, b) => profileOptions.indexOf(a) - profileOptions.indexOf(b))[0];
  }

  return null;
}

export function conversationIdForPair(a: ProfileName, b: ProfileName): string {
  return [a, b].sort().join("-").toLowerCase();
}

/** Everyone else in the animal roster — no pre-saved Cat/Fox/Bear accounts on this device. */
export function getContactsForUser(activeUser: ProfileName): ProfileName[] {
  return profileOptions.filter((name) => name !== activeUser);
}

export function initialOnlineUsers(activeUser: ProfileName): Record<ProfileName, boolean> {
  return profileOptions.reduce(
    (acc, name) => {
      acc[name] = name === activeUser;
      return acc;
    },
    {} as Record<ProfileName, boolean>,
  );
}

export function buildConversationsForUser(
  activeUser: ProfileName,
  onlineUsers: Record<ProfileName, boolean>,
): ConversationSummary[] {
  return getContactsForUser(activeUser).map((contact) => ({
    id: conversationIdForPair(activeUser, contact),
    title: contact,
    handle: `@${contact.toLowerCase()}`,
    presence: onlineUsers[contact] ? "online" : "offline",
    status: `Direct chat · you are ${activeUser}`,
    unreadCount: 0,
    favorite: false,
    lastMessage: undefined,
    lastActiveAt: onlineUsers[contact] ? "Online now" : "Offline",
  }));
}

export function partnerForConversation(conversationId: string, activeUser: ProfileName): ProfileName | null {
  return getContactsForUser(activeUser).find((contact) => conversationIdForPair(activeUser, contact) === conversationId) ?? null;
}

export function messagesForUser(activeUser: ProfileName, stored: ChatMessage[] | null): ChatMessage[] {
  if (!stored?.length) return [];
  return stored.filter(
    (message) => message.senderId === activeUser || message.receiverId === activeUser || message.type === "separator",
  );
}

export const WORKSPACE_DATA_VERSION = 2;

export const profileStorageKeys = {
  gate: "irshad.entry.granted",
  activeUser: "irshad.active.profile",
  profileCat: "irshad.profile.cat.password",
  profileFox: "irshad.profile.fox.password",
  profileOwl: "irshad.profile.owl.password",
  profileBear: "irshad.profile.bear.password",
  profileLynx: "irshad.profile.lynx.password",
  profileRegistry: "irshad.profile.registry",
  onboarding: "irshad.profile.onboarded",
  messages: "irshad.messages.v2",
  workspaceVersion: "irshad.workspace.version",
} as const;

export function getProfileKey(profile: ProfileName): string {
  switch (profile) {
    case "Cat":
      return profileStorageKeys.profileCat;
    case "Fox":
      return profileStorageKeys.profileFox;
    case "Owl":
      return profileStorageKeys.profileOwl;
    case "Bear":
      return profileStorageKeys.profileBear;
    case "Lynx":
      return profileStorageKeys.profileLynx;
  }
}

export function hasProfilePassword(profile: ProfileName): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.localStorage.getItem(getProfileKey(profile)));
}

export function getRegisteredProfiles(): ProfileName[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(profileStorageKeys.profileRegistry) ?? "[]") as ProfileName[];
  } catch {
    return [];
  }
}

export function setRegisteredProfiles(profiles: ProfileName[]) {
  window.localStorage.setItem(profileStorageKeys.profileRegistry, JSON.stringify(Array.from(new Set(profiles))));
}

export function loadStoredMessages(): ChatMessage[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(profileStorageKeys.messages);
    if (!raw) return null;
    return JSON.parse(raw) as ChatMessage[];
  } catch {
    return null;
  }
}

export function saveStoredMessages(messages: ChatMessage[]) {
  window.localStorage.setItem(profileStorageKeys.messages, JSON.stringify(messages));
}

/** Wipe saved profile passwords, registry, and chat history on this device/browser. */
export function clearAllWorkspaceData(options?: { keepEntryGate?: boolean }) {
  if (typeof window === "undefined") return;

  for (const profile of profileOptions) {
    window.localStorage.removeItem(getProfileKey(profile));
  }

  window.localStorage.removeItem(profileStorageKeys.profileRegistry);
  window.localStorage.removeItem(profileStorageKeys.messages);
  window.localStorage.removeItem(profileStorageKeys.onboarding);
  window.localStorage.removeItem(profileStorageKeys.activeUser);
  window.localStorage.removeItem("irshad.messages.v1");

  if (!options?.keepEntryGate) {
    window.localStorage.removeItem(profileStorageKeys.gate);
  }

  const extraKeys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key) continue;
    if (key.startsWith("draft:") || key.startsWith("irshad:recent-stickers:")) {
      extraKeys.push(key);
    }
  }
  extraKeys.forEach((key) => window.localStorage.removeItem(key));
  window.localStorage.removeItem("irshad.attachments.v1");
}

/** One-time upgrade: drop legacy Cat/Fox/Bear passwords and demo chat. */
export function migrateWorkspaceData() {
  if (typeof window === "undefined") return;

  const current = Number(window.localStorage.getItem(profileStorageKeys.workspaceVersion) ?? "1");
  if (current >= WORKSPACE_DATA_VERSION) return;

  clearAllWorkspaceData({ keepEntryGate: true });
  window.localStorage.setItem(profileStorageKeys.workspaceVersion, String(WORKSPACE_DATA_VERSION));
}
