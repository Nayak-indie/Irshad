import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const expected =
    process.env.ENTRY_PASSWORD?.trim() || process.env.NEXT_PUBLIC_ENTRY_PASSWORD?.trim() || "";

  if (!expected) {
    return NextResponse.json({ error: "Entry lock is not configured on the server." }, { status: 503 });
  }

  if (!code || code !== expected) {
    return NextResponse.json({ ok: false, error: "Wrong access code" }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
