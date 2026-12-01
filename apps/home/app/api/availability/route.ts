import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { validDate } from "@/lib/everyday/exports";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noCache = { "Cache-Control": "private, no-store" };
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = (s: unknown): s is string =>
  typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const slot = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):(?:00|30)$/.test(s) &&
  validDate(s.slice(0, 10));
const error = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status, headers: noCache });
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return error("이 사이트에서 다시 시도하세요.", 403);
  const base =
    process.env.AVAILABILITY_POSTGREST_URL ||
    (process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "") + "/rest/v1");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key)
    return error("공유 일정 서버가 아직 연결되지 않았어요.", 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > 18000) return error("입력 크기를 확인하세요.");
  let b;
  try {
    b = JSON.parse(raw);
  } catch {
    return error("입력을 확인하세요.");
  }
  const op = b?.operation;
  if (
    !["create", "read", "vote", "withdraw", "finalize", "reopen"].includes(op)
  )
    return error("요청을 확인하세요.");
  if (b.token !== undefined && !secret(b.token))
    return error("참여 정보를 확인하세요.");
  if (["create", "vote", "withdraw"].includes(op) && !secret(b.token))
    return error("참여 정보를 확인하세요.");
  const code = op === "create" ? hash(b.token).slice(0, 20) : b.code;
  if (typeof code !== "string" || !/^[a-f0-9]{20}$/.test(code))
    return error("공유 주소를 확인하세요.");
  const cookieName = "tk_meeting_" + code;
  const host = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (["finalize", "reopen"].includes(op) && !secret(host))
    return error("주최자 브라우저에서 열어주세요.", 403);
  if (
    op === "create" &&
    (typeof b.title !== "string" ||
      !b.title.trim() ||
      b.title.length > 80 ||
      !Array.isArray(b.options) ||
      b.options.length < 1 ||
      b.options.length > 336 ||
      b.options.some((s: unknown) => !slot(s)) ||
      new Set(b.options).size !== b.options.length)
  )
    return error("일정 이름과 후보 시간을 확인하세요.");
  if (
    op === "vote" &&
    (typeof b.name !== "string" ||
      !b.name.trim() ||
      b.name.length > 40 ||
      !Array.isArray(b.slots) ||
      b.slots.length > 336 ||
      b.slots.some((s: unknown) => !slot(s)) ||
      new Set(b.slots).size !== b.slots.length)
  )
    return error("이름과 가능한 시간을 확인하세요.");
  if (op === "finalize" && !slot(b.chosen))
    return error("확정할 시간을 선택하세요.");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: key,
  };
  if (!key.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;
  try {
    const response = await fetch(
      base.replace(/\/$/, "") + "/rpc/trendkit_availability_v1",
      {
        method: "POST",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          operation: op,
          room_code: code,
          actor_hash: secret(b.token) ? hash(b.token) : null,
          host_hash: secret(host) ? hash(host) : null,
          room_title: op === "create" ? b.title : null,
          room_options: op === "create" ? b.options : null,
          voter_name: op === "vote" ? b.name : null,
          vote_slots: op === "vote" ? b.slots : null,
          chosen_slot: op === "finalize" ? b.chosen : null,
        }),
      },
    );
    if (!response.ok) return error("공유 일정 서버에 연결하지 못했어요.", 503);
    const data = await response.json();
    const errors: Record<string, [string, number]> = {
      missing: ["일정이 없거나 30일 보관 기간이 지났어요.", 404],
      forbidden: ["주최자 브라우저에서 열어주세요.", 403],
      closed: ["이미 확정된 일정이에요. 주최자가 다시 열 수 있어요.", 409],
      full: ["참여 인원은 최대 100명이에요.", 409],
    };
    if (data.error) {
      const e = errors[data.error] || ["입력 정보를 확인하세요.", 400];
      return error(e[0], e[1]);
    }
    const result = NextResponse.json(data, { headers: noCache });
    if (op === "create")
      result.cookies.set(cookieName, b.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: new URL(request.url).protocol === "https:",
        path: "/api/availability",
        maxAge: 30 * 86400,
      });
    return result;
  } catch {
    return error(
      "공유 일정 서버에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.",
      503,
    );
  }
}
