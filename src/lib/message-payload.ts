import type { MessageMedia } from "@/types/domain";

export type RichMessagePayload = {
  text: string;
  media?: MessageMedia[];
};

export function buildMessagePayload(text: string, media?: MessageMedia[]): RichMessagePayload {
  const trimmed = text.trim();
  if (!media?.length) return { text: trimmed };
  return { text: trimmed, media };
}

export function serializeMessagePayload(payload: RichMessagePayload): string {
  return JSON.stringify(payload);
}

export function parseMessagePayload(raw: string): RichMessagePayload {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) {
    return { text: raw };
  }

  try {
    const parsed = JSON.parse(trimmed) as RichMessagePayload;
    if (typeof parsed.text === "string") {
      return { text: parsed.text, media: Array.isArray(parsed.media) ? parsed.media : undefined };
    }
  } catch {
    // fall through
  }

  return { text: raw };
}

export function previewFromPayload(payload: RichMessagePayload): string {
  const parts = [payload.text];
  for (const item of payload.media ?? []) {
    if (item.kind === "gif" || item.kind === "sticker") parts.push(item.kind === "sticker" ? "Sticker" : "GIF");
    if (item.kind === "file") parts.push(`📎 ${item.name ?? "Attachment"}`);
    if (item.kind === "image") parts.push("Image");
  }
  return parts.filter(Boolean).join(" · ") || "Message";
}
