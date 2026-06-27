import catalogData from "@/data/gif-catalog.json";

export type GifItem = {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  source: "catalog" | "reddit";
};

type CatalogEntry = {
  id: string;
  kind: "gif" | "sticker";
  title: string;
  tags: string[];
  url: string;
  previewUrl: string;
};

const catalog = catalogData.items as CatalogEntry[];

function decodeRedditUrl(value: string) {
  return value.replace(/&amp;/g, "&");
}

function scoreEntry(entry: CatalogEntry, terms: string[]) {
  if (!terms.length) return 1;
  const haystack = `${entry.title} ${entry.tags.join(" ")}`.toLowerCase();
  return terms.reduce((score, term) => (haystack.includes(term) ? score + 2 : score), 0);
}

export function searchCatalog(query: string, mode: "gif" | "sticker", limit = 24): GifItem[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const pool = catalog.filter((entry) => entry.kind === (mode === "sticker" ? "sticker" : "gif"));

  const ranked = pool
    .map((entry) => ({ entry, score: scoreEntry(entry, terms) }))
    .filter((row) => row.score > 0 || !terms.length)
    .sort((a, b) => b.score - a.score);

  const picked = (terms.length ? ranked : pool.map((entry) => ({ entry, score: 1 }))).slice(0, limit);

  return picked.map(({ entry }) => ({
    id: entry.id,
    title: entry.title,
    previewUrl: entry.previewUrl,
    url: entry.url,
    source: "catalog" as const,
  }));
}

export async function searchRedditGifs(query: string, mode: "gif" | "sticker", limit = 16): Promise<GifItem[]> {
  const base = query.trim() || (mode === "sticker" ? "cute sticker" : "reaction gif");
  const q = mode === "sticker" ? `${base} sticker` : `${base} gif`;
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&limit=${Math.min(limit, 25)}&include_over_18=0&sort=relevance`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": "irshad-messenger/1.0 (gif search; no API key)",
    },
    next: { revalidate: 600 },
  });

  if (!response.ok) return [];

  const data = (await response.json()) as {
    data?: {
      children?: Array<{
        data?: {
          id?: string;
          title?: string;
          url?: string;
          thumbnail?: string;
          preview?: { images?: Array<{ source?: { url?: string } }> };
        };
      }>;
    };
  };

  const items: GifItem[] = [];

  for (const child of data.data?.children ?? []) {
    const post = child.data;
    if (!post?.id) continue;

    const preview = post.preview?.images?.[0]?.source?.url;
    const thumb = post.thumbnail?.startsWith("http") ? post.thumbnail : "";
    const mediaUrl = post.url ?? "";

    const isGifLike =
      /\.gif($|\?)/i.test(mediaUrl) ||
      /giphy\.com|tenor\.com|i\.redd\.it|imgur\.com|redgifs/i.test(mediaUrl) ||
      /\.gif($|\?)/i.test(preview ?? "");

    if (!isGifLike && !preview) continue;

    const url = decodeRedditUrl(
      /\.gif/i.test(mediaUrl) ? mediaUrl : decodeRedditUrl(preview ?? "") || mediaUrl,
    );
    const previewUrl = decodeRedditUrl(preview ?? thumb ?? url);

    if (!url || url.includes("spoiler") || url.includes("default")) continue;

    items.push({
      id: `reddit-${post.id}`,
      title: post.title ?? "GIF",
      url,
      previewUrl: previewUrl || url,
      source: "reddit",
    });

    if (items.length >= limit) break;
  }

  return items;
}

export async function searchGifs(query: string, mode: "gif" | "sticker", limit = 24): Promise<GifItem[]> {
  const fromCatalog = searchCatalog(query, mode, limit);
  let fromReddit: GifItem[] = [];

  try {
    fromReddit = await searchRedditGifs(query, mode, Math.max(8, limit - fromCatalog.length));
  } catch {
    fromReddit = [];
  }

  const seen = new Set<string>();
  const merged: GifItem[] = [];

  for (const item of [...fromCatalog, ...fromReddit]) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    merged.push(item);
    if (merged.length >= limit) break;
  }

  return merged;
}
