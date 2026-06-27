"use client";

import type { MessageMedia } from "@/types/domain";
import { parseInlineMarkdown } from "@/lib/markdown";
import { getAttachmentBlob } from "@/features/attachments/file-store";
import { isStickerOnlyPayload } from "@/lib/stickers";
import { cn } from "@/lib/utils";

type Props = {
  text: string;
  media?: MessageMedia[];
  deleted?: boolean;
};

function InlineMarkdown({ text }: { text: string }) {
  const segments = parseInlineMarkdown(text);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === "bold") {
          return (
            <strong key={index} className="font-semibold text-white">
              {segment.content}
            </strong>
          );
        }
        if (segment.type === "italic") {
          return (
            <em key={index} className="italic text-white/95">
              {segment.content}
            </em>
          );
        }
        if (segment.type === "code") {
          return (
            <code key={index} className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-[13px] text-cyan-200">
              {segment.content}
            </code>
          );
        }
        if (segment.type === "strike") {
          return (
            <span key={index} className="line-through text-white/55">
              {segment.content}
            </span>
          );
        }
        if (segment.type === "link") {
          return (
            <a
              key={index}
              href={segment.href}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-4"
            >
              {segment.content}
            </a>
          );
        }
        return <span key={index}>{segment.content}</span>;
      })}
    </>
  );
}

function AttachmentBlock({ item }: { item: MessageMedia }) {
  if (item.kind === "sticker") {
    if (!item.url) return null;
    return (
      <figure className="mt-0.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.url}
          alt={item.title ?? "Sticker"}
          className="h-36 w-36 max-w-[min(100%,9rem)] object-contain sm:h-40 sm:w-40"
          loading="lazy"
          draggable={false}
        />
      </figure>
    );
  }

  if (item.kind === "gif") {
    if (!item.url) return null;
    return (
      <figure className="mt-2 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.url} alt={item.title ?? "GIF"} className="max-h-64 w-full object-contain" loading="lazy" />
      </figure>
    );
  }

  const blob = item.attachmentId ? getAttachmentBlob(item.attachmentId) : null;
  const href = blob?.dataUrl ?? item.url;

  if (!href) {
    return (
      <div className="mt-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/55">
        📎 {item.name ?? "Attachment"} (unavailable)
      </div>
    );
  }

  if (item.kind === "image" || blob?.mimeType.startsWith("image/")) {
    return (
      <figure className="mt-2 overflow-hidden rounded-2xl border border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={href} alt={item.name ?? "Image"} className="max-h-72 w-full object-cover" />
      </figure>
    );
  }

  return (
    <a
      href={href}
      download={item.name ?? blob?.name ?? "attachment"}
      className="mt-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white/80 transition hover:bg-white/10"
    >
      <span className="text-lg">📎</span>
      <span className="min-w-0 flex-1 truncate">{item.name ?? blob?.name ?? "Download file"}</span>
    </a>
  );
}

export function MessageContent({ text, media, deleted }: Props) {
  if (deleted) {
    return <p className="italic text-white/45">message removed</p>;
  }

  const stickerOnly = isStickerOnlyPayload(text, media);
  const lines = text.split("\n");

  return (
    <div className="space-y-1 text-[15px] leading-7 text-white/90">
      {!stickerOnly &&
        lines.map((line, index) => {
        const quote = line.startsWith("> ");
        const content = quote ? line.slice(2) : line;
        return (
          <p
            key={index}
            className={cn("whitespace-pre-wrap", quote && "border-l-2 border-accent/60 bg-black/20 pl-3 text-white/75")}
          >
            <InlineMarkdown text={content} />
          </p>
        );
        })}
      {media?.map((item, index) => (
        <AttachmentBlock key={`${item.kind}-${index}-${item.url ?? item.attachmentId}`} item={item} />
      ))}
    </div>
  );
}
