import packsData from "@/data/sticker-packs.json";

export type Sticker = {
  id: string;
  title: string;
  url: string;
  previewUrl?: string;
};

export type StickerPack = {
  id: string;
  name: string;
  icon: string;
  stickers: Sticker[];
};

const packs = packsData.packs as StickerPack[];

const stickerById = new Map<string, Sticker>();
for (const pack of packs) {
  for (const sticker of pack.stickers) {
    stickerById.set(sticker.id, sticker);
  }
}

const RECENT_KEY = "irshad:recent-stickers";
const RECENT_MAX = 24;

export function getStickerPacks(): StickerPack[] {
  return packs;
}

export function getStickerById(id: string): Sticker | undefined {
  return stickerById.get(id);
}

export function getRecentStickerIds(storageKey: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${RECENT_KEY}:${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string").slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

export function getRecentStickers(storageKey: string): Sticker[] {
  return getRecentStickerIds(storageKey)
    .map((id) => getStickerById(id))
    .filter((item): item is Sticker => Boolean(item));
}

export function rememberSticker(storageKey: string, stickerId: string) {
  if (typeof window === "undefined") return;
  const next = [stickerId, ...getRecentStickerIds(storageKey).filter((id) => id !== stickerId)].slice(0, RECENT_MAX);
  window.localStorage.setItem(`${RECENT_KEY}:${storageKey}`, JSON.stringify(next));
}

export function isStickerOnlyPayload(text: string, media?: { kind: string }[]): boolean {
  if (!media?.length || media.length !== 1 || media[0].kind !== "sticker") return false;
  return !text.trim();
}
