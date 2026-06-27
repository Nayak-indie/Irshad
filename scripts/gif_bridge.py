"""
No-API-key GIF bridge for Irshad desktop (optional).

Uses the same sources as the Next.js app:
  - Built-in JSON catalog (../src/data/gif-catalog.json)
  - Reddit public search JSON (no auth)

  pip install flask requests
  python scripts/gif_bridge.py

Then in .env:
  NEXT_PUBLIC_GIF_BRIDGE_URL=http://127.0.0.1:8787
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import requests
from flask import Flask, jsonify, request

app = Flask(__name__)
ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "src" / "data" / "gif-catalog.json"


def load_catalog():
    with CATALOG_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)["items"]


def search_catalog(query: str, mode: str, limit: int):
    terms = [t for t in re.split(r"\s+", query.strip().lower()) if t]
    kind = "sticker" if mode == "sticker" else "gif"
    pool = [item for item in load_catalog() if item.get("kind") == kind]

    def score(item):
        hay = f"{item.get('title', '')} {' '.join(item.get('tags', []))}".lower()
        if not terms:
            return 1
        return sum(2 for term in terms if term in hay)

    ranked = sorted(pool, key=score, reverse=True)
    if terms:
        ranked = [item for item in ranked if score(item) > 0]
    return ranked[:limit]


def search_reddit(query: str, mode: str, limit: int):
    base = query.strip() or ("cute sticker" if mode == "sticker" else "reaction gif")
    q = f"{base} sticker" if mode == "sticker" else f"{base} gif"
    url = "https://www.reddit.com/search.json"
    response = requests.get(
        url,
        params={"q": q, "limit": min(limit, 25), "include_over_18": 0, "sort": "relevance"},
        headers={"User-Agent": "irshad-messenger/1.0 (gif bridge; no API key)"},
        timeout=15,
    )
    response.raise_for_status()
    data = response.json()

    items = []
    for child in data.get("data", {}).get("children", []):
        post = child.get("data") or {}
        post_id = post.get("id")
        if not post_id:
            continue
        preview = (
            ((post.get("preview") or {}).get("images") or [{}])[0].get("source") or {}).get("url")
        )
        media_url = post.get("url") or ""
        thumb = post.get("thumbnail") or ""
        gif_url = media_url if re.search(r"\.gif($|\?)", media_url, re.I) else preview or media_url
        if not gif_url or "spoiler" in gif_url:
            continue
        items.append(
            {
                "id": f"reddit-{post_id}",
                "title": post.get("title") or "GIF",
                "url": gif_url.replace("&amp;", "&"),
                "previewUrl": (preview or thumb or gif_url).replace("&amp;", "&"),
                "source": "reddit",
            }
        )
        if len(items) >= limit:
            break
    return items


@app.get("/search")
def search():
    query = request.args.get("q", "")
    mode = request.args.get("mode", "gif")
    limit = min(int(request.args.get("limit", 24)), 40)

    catalog_items = [
        {
            "id": item["id"],
            "title": item.get("title", "GIF"),
            "url": item["url"],
            "previewUrl": item.get("previewUrl", item["url"]),
            "source": "catalog",
        }
        for item in search_catalog(query, mode, limit)
    ]

    reddit_items = []
    try:
        reddit_items = search_reddit(query, mode, max(8, limit - len(catalog_items)))
    except Exception:
        pass

    seen = set()
    merged = []
    for item in catalog_items + reddit_items:
        if item["url"] in seen:
            continue
        seen.add(item["url"])
        merged.append(item)
        if len(merged) >= limit:
            break

    return jsonify(
        {
            "items": merged,
            "mode": mode,
            "query": query,
            "source": "no-key-bridge",
        }
    )


if __name__ == "__main__":
    print(f"GIF bridge (no API key) on http://127.0.0.1:8787 — catalog: {CATALOG_PATH}")
    app.run(host="127.0.0.1", port=8787, debug=False)
