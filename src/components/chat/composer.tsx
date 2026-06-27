"use client";

import { useRef, useState } from "react";
import type { useMessenger } from "@/features/messaging/use-messenger";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { applyInlineFormat } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { EmojiPicker } from "@/components/chat/emoji-picker";
import { MediaPicker } from "@/components/chat/media-picker";
import { StickerPicker } from "@/components/chat/sticker-picker";

type MessengerState = ReturnType<typeof useMessenger>;
type Panel = "none" | "emoji" | "gif" | "sticker";

type Props = {
  messenger: MessengerState;
};

export function Composer({ messenger }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [panel, setPanel] = useState<Panel>("none");

  const applyWrap = (before: string, after: string = before, placeholder?: string) => {
    const field = textareaRef.current;
    if (!field) return;

    const { value, selectionStart, selectionEnd } = applyInlineFormat(
      messenger.composer.text,
      field.selectionStart,
      field.selectionEnd,
      before,
      after,
      placeholder,
    );

    messenger.updateComposer(value);
    window.requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(selectionStart, selectionEnd);
    });
  };

  const toolbar = [
    { label: "B", title: "Bold", action: () => applyWrap("**", "**", "bold") },
    { label: "I", title: "Italic", action: () => applyWrap("_", "_", "italic") },
    { label: "</>", title: "Code", action: () => applyWrap("`", "`", "code") },
    { label: "S", title: "Strikethrough", action: () => applyWrap("~~", "~~", "strike") },
    { label: "❝", title: "Quote", action: () => messenger.insertComposerText("> ") },
    { label: "Link", title: "Link", action: () => applyWrap("[", "](https://)", "label") },
  ];

  const hasAttachments = messenger.pendingMedia.length > 0 || messenger.pendingFiles.length > 0;

  return (
    <footer className="border-t border-white/5 bg-[#0c0f14] px-4 py-4 md:px-6">
      <div className="mx-auto max-w-5xl">
        {messenger.composer.replyToId || messenger.composer.editMessageId ? (
          <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/70">
            {messenger.composer.editMessageId ? "Editing message" : "Replying to message"} ·{" "}
            <button
              type="button"
              className="underline decoration-white/30 underline-offset-4"
              onClick={() =>
                messenger.setComposer((current) => ({
                  ...current,
                  replyToId: undefined,
                  editMessageId: undefined,
                  quoteText: undefined,
                }))
              }
            >
              clear
            </button>
            {messenger.composer.quoteText ? <div className="mt-2 text-white/50">{messenger.composer.quoteText}</div> : null}
          </div>
        ) : null}

        {hasAttachments ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {messenger.pendingMedia.map((item, index) => (
              <div key={`${item.kind}-${index}`} className="relative overflow-hidden rounded-xl border border-white/10 bg-white/5">
                {item.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.previewUrl ?? item.url} alt={item.name ?? item.kind} className="h-16 w-16 object-cover" />
                ) : null}
                <button
                  type="button"
                  className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-[10px] text-white"
                  onClick={() => messenger.removePendingMedia(index)}
                >
                  ×
                </button>
              </div>
            ))}
            {messenger.pendingFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70">
                <span>📎 {file.name}</span>
                <span className="text-white/40">({messenger.formatFileSize(file.sizeBytes)})</span>
                <button type="button" className="text-white/50 hover:text-white" onClick={() => messenger.removePendingFile(file.id)}>
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {panel === "emoji" ? (
          <div className="mb-3">
            <EmojiPicker
              onPick={(emoji) => {
                messenger.insertComposerText(emoji);
                setPanel("none");
              }}
              onClose={() => setPanel("none")}
            />
          </div>
        ) : null}

        {panel === "sticker" ? (
          <div className="mb-3">
            <StickerPicker
              storageKey={messenger.activeUser}
              onSend={(sticker) => void messenger.sendSticker(sticker)}
              onClose={() => setPanel("none")}
            />
          </div>
        ) : null}

        {panel === "gif" ? (
          <div className="mb-3">
            <MediaPicker
              mode="gif"
              onPick={(item) => {
                messenger.addPendingMedia({
                  kind: "gif",
                  url: item.url,
                  previewUrl: item.previewUrl,
                  name: item.title,
                });
                setPanel("none");
              }}
              onClose={() => setPanel("none")}
            />
          </div>
        ) : null}

        <div className="glass rounded-[28px] border border-white/10 bg-white/[0.03] p-3 shadow-glass">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
            <div className="flex flex-wrap gap-1">
              {toolbar.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  title={item.title}
                  className="min-w-[2rem] rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/70 transition hover:bg-white/10"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={item.action}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2 text-xs text-white/40">
              <span
                className={cn(
                  "rounded-full px-2 py-1",
                  messenger.connectionState === "connected" ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300",
                )}
              >
                {messenger.connectionState}
              </span>
              <span>{messenger.composer.text.length}/4000</span>
            </div>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <Textarea
                ref={textareaRef}
                value={messenger.composer.text}
                onChange={(event) => messenger.updateComposer(event.target.value)}
                onKeyDown={async (event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "b") {
                    event.preventDefault();
                    applyWrap("**", "**", "bold");
                  }
                  if ((event.metaKey || event.ctrlKey) && event.key === "i") {
                    event.preventDefault();
                    applyWrap("_", "_", "italic");
                  }
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    await messenger.submitComposer(messenger.composer.text);
                  }
                  if (event.key === "Escape") {
                    setPanel("none");
                    messenger.setComposer((current) => ({
                      ...current,
                      replyToId: undefined,
                      editMessageId: undefined,
                      quoteText: undefined,
                    }));
                  }
                }}
                placeholder="Write a message… **bold** _italic_ `code`"
                className="min-h-28 rounded-[24px] border border-white/10 bg-[#0a0c11] px-4 py-4 text-base text-white placeholder:text-white/30 focus:border-accent/60"
                aria-label="Message composer"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
                <button
                  type="button"
                  className={cn(
                    "rounded-full border px-3 py-1 transition",
                    panel === "emoji" ? "border-accent/50 bg-accent/15 text-white" : "border-white/10 bg-white/5 hover:bg-white/10",
                  )}
                  onClick={() => setPanel((current) => (current === "emoji" ? "none" : "emoji"))}
                >
                  Emoji
                </button>
                <button
                  type="button"
                  className={cn(
                    "rounded-full border px-3 py-1 transition",
                    panel === "gif" ? "border-accent/50 bg-accent/15 text-white" : "border-white/10 bg-white/5 hover:bg-white/10",
                  )}
                  onClick={() => setPanel((current) => (current === "gif" ? "none" : "gif"))}
                >
                  GIF
                </button>
                <button
                  type="button"
                  className={cn(
                    "rounded-full border px-3 py-1 transition",
                    panel === "sticker" ? "border-accent/50 bg-accent/15 text-white" : "border-white/10 bg-white/5 hover:bg-white/10",
                  )}
                  onClick={() => setPanel((current) => (current === "sticker" ? "none" : "sticker"))}
                >
                  Stickers
                </button>
                <button
                  type="button"
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 transition hover:bg-white/10"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Attach
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void messenger.addPendingFile(file);
                    event.target.value = "";
                  }}
                />
                <span className="ml-auto hidden sm:inline">Enter send · Shift+Enter new line · ⌘B/I format</span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 md:w-44">
              <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-3 text-sm text-white/55">
                <div className="font-medium text-white/80">Formatting</div>
                <ul className="mt-2 space-y-1 text-xs">
                  <li>**bold**</li>
                  <li>_italic_</li>
                  <li>`code`</li>
                  <li>~~strike~~</li>
                </ul>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  className="h-12 flex-1 rounded-2xl text-base"
                  onClick={async () => {
                    await messenger.submitComposer(messenger.composer.text);
                  }}
                >
                  Send
                </Button>
                <p className="max-w-[7.5rem] text-[10px] leading-snug text-white/40">
                  Type <kbd className="rounded border border-white/10 bg-white/5 px-1 py-0.5 font-mono text-[9px] text-white/55">Shift</kbd>{" "}
                  + <kbd className="rounded border border-white/10 bg-white/5 px-1 py-0.5 font-mono text-[9px] text-white/55">Enter</kbd> to type
                  more
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
