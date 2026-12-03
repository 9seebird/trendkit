import { NextResponse } from "next/server";
import type { PlaceCandidate } from "@/lib/business-audit";
import { parsePlaceCandidates } from "@/lib/business-listing-providers";

export const runtime = "nodejs";

const recentRequests: number[] = [];
let activeRequests = 0;

async function search(query: string): Promise<PlaceCandidate[]> {
  const url = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
  url.searchParams.set("query", query);
  url.searchParams.set("size", "15");
  const headers = new Headers();
  headers.set("Authorization", `KakaoAK ${process.env.KAKAO_REST_API_KEY!}`);
  const response = await fetch(url, { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6_000) });
  if (!response.ok) throw new Error("provider-error");
  return parsePlaceCandidates(await response.json());
}

export async function POST(request: Request) {
  const raw = await request.text().catch(() => "");
  if (raw.length > 600) return NextResponse.json({ error: "검색 입력이 너무 깁니다." }, { status: 400 });
  let body: { provider?: unknown; query?: unknown };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid-body");
    body = parsed;
  } catch { return NextResponse.json({ error: "요청을 읽지 못했습니다." }, { status: 400 }); }
  const provider = body.provider;
  const query = typeof body.query === "string" ? body.query.trim().replace(/\s+/g, " ") : "";
  if (provider !== "kakao" || query.length < 2 || query.length > 80) {
    return NextResponse.json({ error: "업체명과 검색할 채널을 확인해 주세요." }, { status: 400 });
  }
  if (!process.env.KAKAO_REST_API_KEY) {
    return NextResponse.json({ error: "카카오 조회 키가 아직 설정되지 않았어요. 게시 정보를 직접 입력해 주세요.", code: "not-configured" }, { status: 503 });
  }
  const cutoff = Date.now() - 60_000;
  while (recentRequests.length && recentRequests[0] < cutoff) recentRequests.shift();
  if (recentRequests.length >= 30 || activeRequests >= 12) {
    return NextResponse.json({ error: "조회가 많습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 429 });
  }
  recentRequests.push(Date.now());
  activeRequests++;
  try {
    return NextResponse.json({ candidates: await search(query) });
  } catch {
    return NextResponse.json({ error: "채널 조회에 실패했습니다. 잠시 뒤 다시 시도하거나 직접 입력해 주세요." }, { status: 502 });
  } finally { activeRequests--; }
}
