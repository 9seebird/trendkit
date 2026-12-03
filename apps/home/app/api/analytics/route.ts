import { NextResponse } from "next/server";
import { recordAnalytics, validateAnalytics } from "@/lib/analytics-server";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ ok: false }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ ok: false }, { status: 415 });
  const raw = await request.text();
  if (raw.length > 2048) return NextResponse.json({ ok: false }, { status: 413 });
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (!validateAnalytics(input)) return NextResponse.json({ ok: false }, { status: 400 });
  try { await recordAnalytics(input); return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
