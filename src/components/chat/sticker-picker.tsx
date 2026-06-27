"use client";

import { useMemo, useState } from "react";
import {
  getRecentStickers,
  getStickerPacks,
  rememberSticker,
  type Sticker,
} from "@/lib/stickers";
import { cn } from "@/lib/utils";

type Props = {
  storageKey: string;
  onSend: (sticker: Sticker) => void;
  onClose: () => void;
};

type TabId = "recent" | string;

export function StickerPicker({ storageKey, onSend, onClose }: Props) {
  const packs = useMemo(() => getStickerPacks(), []);
  const [activeTab, setActiveTab] = useState<TabId>("recent");
  const [recentVersion, setRecentVersion] = useState(0);

  const recent = useMemo(() => {
    void recentVersion;
    return getRecentStickers(storageKey);
  }, [storageKey, recentVersion]);

  const activePack = packs.find((pack) => pack.id === activeTab);
  const gridStickers = activeTab === "recent" ? recent : activePack?.stickers ?? [];

  const pick = (sticker: Sticker) => {
    rememberSticker(storageKey, sticker.id);
    setRecentVersion((v) => v + 1);
    onSend(sticker);
  };

  return (
    <div className="rounded-[24px] border border-white/10 bg-[#0a0c11] shadow-glass">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div>
          <p className="text-sm font-medium text-white">Stickers</p>
          <p className="text-[11px] text-white/40">Tap to send instantly</p>
        </div>
        <button type="button" className="shrink-0 text-xs text-white/50 hover:text-white" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="flex min-h-[220px]">
        <nav className="flex w-12 shrink-0 flex-col gap-1 border-r border-white/10 py-2" aria-label="Sticker packs">
          <button
            type="button"
            title="Recent"
            className={cn(
              "mx-1 flex h-10 items-center justify-center rounded-xl text-lg transition",
              activeTab === "recent" ? "bg-accent/20 ring-1 ring-accent/50" : "hover:bg-white/10",
            )}
            onClick={() => setActiveTab("recent")}
          >
            🕐
          </button>
          {packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              title={pack.name}
              className={cn(
                "mx-1 flex h-10 items-center justify-center rounded-xl text-lg transition",
                activeTab === pack.id ? "bg-accent/20 ring-1 ring-accent/50" : "hover:bg-white/10",
              )}
              onClick={() => setActiveTab(pack.id)}
            >
              {pack.icon}
            </button>
          ))}
        </nav>

        <div className="min-w-0 flex-1 p-2">
          <p className="mb-2 px-1 text-xs font-medium text-white/50">
            {activeTab === "recent" ? "Recent" : activePack?.name ?? "Stickers"}
          </p>

          {gridStickers.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-white/45">
              {activeTab === "recent"
                ? "Stickers you send show up here."
                : "No stickers in this pack."}
            </p>
          ) : (
            <div className="grid max-h-52 grid-cols-4 gap-1 overflow-y-auto sm:grid-cols-5">
              {gridStickers.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  className="flex aspect-square items-center justify-center rounded-xl p-1 transition hover:bg-white/10 active:scale-95"
                  title={sticker.title}
                  onClick={() => pick(sticker)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sticker.previewUrl ?? sticker.url}
                    alt={sticker.title}
                    className="h-full w-full object-contain"
                    loading="lazy"
                    draggable={false}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
