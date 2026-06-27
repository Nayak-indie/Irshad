import catalogData from "@/data/gif-catalog.json";
import type { GifItem } from "@/lib/gif-provider";
import { searchCatalog } from "@/lib/gif-provider";

export type { GifItem };

const bridgeUrl = () => process.env.NEXT_PUBLIC_GIF_BRIDGE_URL?.replace(/\/$/, "");

function searchCatalogLocal(query: string, mode: "gif" | "sticker"): GifItem[] {
  return searchCatalog(query, mode, 24);
}

async function searchViaBridge(query: string, mode: "gif" | "sticker"): Promise<GifItem[] | null> {
  const base = bridgeUrl();
  if (!base) return null;

  const response = await fetch(
    `${base}/search?q=${encodeURIComponent(query)}&mode=${mode}&limit=24`,
  );
  if (!response.ok) return null;
  const data = (await response.json()) as { items: GifItem[] };
  return data.items ?? [];
}

async function searchViaApi(query: string, mode: "gif" | "sticker"): Promise<GifItem[] | null> {
  const response = await fetch(`/api/gif/search?q=${encodeURIComponent(query)}&mode=${mode}&limit=24`);
  if (!response.ok) return null;
  const data = (await response.json()) as { items: GifItem[] };
  return data.items ?? [];
}

/** GIF/sticker search — no Tenor/Giphy API keys. Web uses /api/gif; desktop uses catalog + optional Python bridge. */
export async function searchGifs(query: string, mode: "gif" | "sticker"): Promise<GifItem[]> {
  const q = query.trim() || (mode === "sticker" ? "cute" : "reaction");

  const fromBridge = await searchViaBridge(q, mode);
  if (fromBridge?.length) return fromBridge;

  const fromApi = await searchViaApi(q, mode);
  if (fromApi?.length) return fromApi;

  return searchCatalogLocal(q, mode);
}

/** For UI hint — catalog size without loading network */
export function catalogSize() {
  return catalogData.items.length;
}
