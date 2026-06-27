"use client";

import { useEffect, useState } from "react";
import { searchGifs, type GifItem } from "@/lib/gif-client";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  mode: "gif" | "sticker";
  onPick: (item: GifItem) => void;
  onClose: () => void;
};

export function MediaPicker({ mode, onPick, onClose }: Props) {
  const [query, setQuery] = useState(mode === "sticker" ? "cute" : "reaction");
  const [items, setItems] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const results = await searchGifs(query, mode);
        if (!cancelled) setItems(results);
      } catch (err) {
        if (!cancelled) {
          setItems([]);
          setError(err instanceof Error ? err.message : "Could not load GIFs");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, query]);

  return (
    <div className="rounded-[24px] border border-white/10 bg-[#0a0c11] p-3 shadow-glass">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-white">{mode === "sticker" ? "Stickers" : "GIFs"} · no API key</p>
        <button type="button" className="text-xs text-white/50 hover:text-white" onClick={onClose}>
          Close
        </button>
      </div>
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={mode === "sticker" ? "Search stickers…" : "Search GIFs…"}
        aria-label={`Search ${mode}`}
      />
      {error ? <p className="mt-2 text-xs text-amber-300">{error}</p> : null}
      {!error && !loading && items.length > 0 ? (
        <p className="mt-2 text-xs text-white/40">Built-in pack + live search when online — no Tenor/Giphy key.</p>
      ) : null}
      {loading ? <p className="mt-3 text-xs text-white/45">Loading…</p> : null}
      <div className="mt-3 grid max-h-52 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "overflow-hidden rounded-xl border border-white/10 bg-white/5 transition hover:border-accent/50 hover:bg-white/10",
              mode === "sticker" && "bg-transparent",
            )}
            onClick={() => onPick(item)}
            title={item.title}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.previewUrl || item.url} alt={item.title} className="h-20 w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}
