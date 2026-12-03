import { NextResponse } from "next/server";
import type { PlaceCandidate, SearchProvider } from "@/lib/business-audit";

export const runtime = "nodejs";

const inFlight = new Map<string, Promise<PlaceCandidate[]>>();
const cache = new Map<string, { expiry: number; candidates: PlaceCandidate[] }>();
const recentRequests: number[] = [];

function clean(value: unknown, limit = 200): string {
  return typeof value === "string" ? value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim().slice(0, limit) : "";
}

function detailUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

async function search(provider: SearchProvider, query: string): Promise<PlaceCandidate[]> {
  const isNaver = provider === "naver";
  const endpoint = isNaver
    ? "https://openapi.naver.com/v1/search/local.json"
    : "https://dapi.kakao.com/v2/local/search/keyword.json";
  const url = new URL(endpoint);
  url.searchParams.set("query", query);
  url.searchParams.set(isNaver ? "display" : "size", isNaver ? "5" : "15");
  const headers = new Headers();
  if (isNaver) {
    headers.set("X-Naver-Client-Id", process.env.NAVER_SEARCH_CLIENT_ID!);
    headers.set("X-Naver-Client-Secret", process.env.NAVER_SEARCH_CLIENT_SECRET!);
  } else headers.set("Authorization", `KakaoAK ${process.env.KAKAO_REST_API_KEY!}`);
  const response = await fetch(url, { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6_000) });
  if (!response.ok) throw new Error("provider-error");
  const data = await response.json();
  const rows = isNaver ? data?.items : data?.documents;
  if (!Array.isArray(rows)) throw new Error("invalid-provider-response");
  return rows.slice(0, isNaver ? 5 : 15).map((row): PlaceCandidate => ({
    name: clean(isNaver ? row.title : row.place_name),
    address: clean(isNaver ? (row.roadAddress || row.address) : (row.road_address_name || row.address_name)),
    phone: isNaver ? "" : clean(row.phone, 40),
    detailUrl: detailUrl(isNaver ? row.link : row.place_url),
    category: clean(isNaver ? row.category : row.category_name),
  })).filter((candidate) => candidate.name && candidate.address);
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
  if ((provider !== "naver" && provider !== "kakao") || query.length < 2 || query.length > 80) {
    return NextResponse.json({ error: "업체명과 검색할 채널을 확인해 주세요." }, { status: 400 });
  }
  if (provider === "naver" && (!process.env.NAVER_SEARCH_CLIENT_ID || !process.env.NAVER_SEARCH_CLIENT_SECRET)) {
    return NextResponse.json({ error: "네이버 조회 키가 아직 설정되지 않았어요. 게시 정보를 직접 입력해 주세요.", code: "not-configured" }, { status: 503 });
  }
  if (provider === "kakao" && !process.env.KAKAO_REST_API_KEY) {
    return NextResponse.json({ error: "카카오 조회 키가 아직 설정되지 않았어요. 게시 정보를 직접 입력해 주세요.", code: "not-configured" }, { status: 503 });
  }
  const key = `${provider}:${query}`;
  const saved = cache.get(key);
  if (saved && saved.expiry > Date.now()) return NextResponse.json({ candidates: saved.candidates });
  let pending = inFlight.get(key);
  if (!pending) {
    const cutoff = Date.now() - 60_000;
    while (recentRequests.length && recentRequests[0] < cutoff) recentRequests.shift();
    if (recentRequests.length >= 30) return NextResponse.json({ error: "조회가 많습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 429 });
    if (inFlight.size >= 12) return NextResponse.json({ error: "조회가 많습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 429 });
    recentRequests.push(Date.now());
    pending = search(provider, query).finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  try {
    const candidates = await pending;
    for (const [entryKey, entry] of cache) if (entry.expiry <= Date.now()) cache.delete(entryKey);
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(key, { candidates, expiry: Date.now() + 60_000 });
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "채널 조회에 실패했습니다. 잠시 뒤 다시 시도하거나 직접 입력해 주세요." }, { status: 502 });
  }
}
