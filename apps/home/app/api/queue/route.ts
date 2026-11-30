import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { queueCode, queueOperations, queueSecret, type QueueOperation } from "@/lib/everyday/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const errors: Record<string, [number, string]> = {
  invalid: [400, "접수 정보가 올바르지 않아요."],
  missing: [404, "이 대기실을 찾을 수 없어요."],
  forbidden: [403, "올바른 관리자 링크를 열어주세요."],
  closed: [409, "지금은 새 대기표를 받지 않아요."],
  changed: [409, "대기 상태가 바뀌었어요. 최신 번호를 확인해 주세요."],
  full: [409, "대기실이 가득 찼어요. 잠시 뒤 다시 시도해 주세요."],
};

const noCache = { "Cache-Control": "private, no-store" };
function queueError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: noCache });
}

export async function POST(request: Request) {
  const base = process.env.QUEUE_POSTGREST_URL || (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "") + "/rest/v1");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return queueError("대기표 서버가 아직 연결되지 않았어요.", 503);
  const rawBody = await request.text().catch(() => "");
  if (rawBody.length > 2048) return queueError(errors.invalid[1], 400);
  let body;
  try { body = JSON.parse(rawBody); } catch { return queueError(errors.invalid[1], 400); }
  const operation = body?.operation as QueueOperation;
  const code = operation === "create" ? randomBytes(10).toString("hex") : body?.code;
  const cookieName = "tk_queue_manager_" + code;
  const isOperator = ["operator", "call", "recall", "admit", "skip", "open", "close", "restart"].includes(operation);
  const cookieToken = request.headers.get("cookie")?.split(/;\s*/).find((item) => item.startsWith(cookieName + "="))?.split("=")[1];
  const token = body?.token ?? (isOperator ? cookieToken : undefined);
  if (isOperator && !token) return queueError(errors.forbidden[1], 403);
  const name = typeof body?.name === "string" ? body.name.trim() : null;
  const expected = body?.expected ?? null;
  const joinId = body?.joinId ?? null;
  const session = body?.session ?? null;
  if (!queueOperations.includes(operation) || typeof code !== "string" || !queueCode.test(code)
      || (operation !== "status" && typeof token !== "string") || (token !== undefined && (typeof token !== "string" || !queueSecret.test(token)))
      || (operation === "create" && (!name || name.length > 64))
      || (session !== null && (!Number.isInteger(session) || session < 1 || session > 2_147_483_647))
      || (expected !== null && (!Number.isInteger(expected) || expected < 1 || expected > 2_147_483_647))
      || (joinId !== null && (typeof joinId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(joinId)))) {
    return queueError(errors.invalid[1], 400);
  }
  const actorHash = typeof token === "string" ? createHash("sha256").update(token).digest("hex") : null;
  const headers: Record<string, string> = { "content-type": "application/json", apikey: key };
  if (!key.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;
  try {
    const response = await fetch(base.replace(/\/$/, "") + "/rpc/trendkit_queue_v1", {
      method: "POST", cache: "no-store", headers, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ operation, room_code: code, actor_hash: actorHash, room_name: name, expected, join_id: joinId, expected_session: session }),
    });
    if (!response.ok) return queueError("대기표 서버에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.", 503);
    const data = await response.json();
    if (data.error) {
      const [status, message] = errors[data.error] ?? errors.invalid;
      return queueError(message, status);
    }
    const result = NextResponse.json(data, { headers: noCache });
    if ((operation === "create" || operation === "operator") && body.token && typeof token === "string") {
      result.cookies.set("tk_queue_manager_" + data.code, token, {
        httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" && new URL(request.url).protocol === "https:",
        path: "/api/queue", maxAge: 60 * 60 * 24 * 30,
      });
    }
    return result;
  } catch { return queueError("대기표 서버에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.", 503); }
}
