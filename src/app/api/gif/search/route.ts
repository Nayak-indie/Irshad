import { NextResponse } from "next/server";
import { searchGifs } from "@/lib/gif-provider";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const mode = searchParams.get("mode") === "sticker" ? "sticker" : "gif";
  const limit = Math.min(Number(searchParams.get("limit") ?? "24"), 40);

  const items = await searchGifs(query, mode, limit);

  return NextResponse.json({
    items,
    mode,
    query,
    source: "no-key-bridge",
    note: "Built-in catalog + Reddit public search. No API key required.",
  });
}
