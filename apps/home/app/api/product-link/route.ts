import { NextResponse } from "next/server";
import { extractProduct } from "@/lib/everyday/product-import";
import { supportedProductLink } from "@/lib/everyday/product-sources";

export const runtime = "nodejs";
type Import = NonNullable<ReturnType<typeof extractProduct>>;
const inFlight = new Map<string, Promise<Import | null>>();
const cache = new Map<string, { result: Import | null; expiry: number }>();
const maxHtml = 2_000_000;

async function readProduct(url: string) {
  const response = await fetch(url, {
    cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(6_000),
    headers: { Accept: "text/html,application/xhtml+xml" },
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html") || !response.body) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let html = "";
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxHtml) return null;
      html += decoder.decode(value, { stream: true });
    }
    return extractProduct(html + decoder.decode());
  } finally { await reader.cancel().catch(() => undefined); }
}

export async function POST(request: Request) {
  const rawBody = await request.text().catch(() => "");
  if (rawBody.length > 4096) return NextResponse.json({ error: "링크가 너무 깁니다." }, { status: 400 });
  let raw: unknown;
  try { raw = JSON.parse(rawBody)?.url; } catch { raw = null; }
  const product = typeof raw === "string" ? supportedProductLink(raw) : null;
  if (!product) return NextResponse.json({ error: "지원하는 쇼핑몰의 상품 상세 링크를 넣거나 직접 입력하세요." }, { status: 422 });

  const saved = cache.get(product.url);
  let result = saved && saved.expiry > Date.now() ? saved.result : undefined;
  if (result === undefined) {
    let pending = inFlight.get(product.url);
    if (!pending) {
      if (inFlight.size >= 12) return NextResponse.json({ error: "확인 요청이 많아요. 잠시 후 다시 눌러주세요." }, { status: 429 });
      pending = readProduct(product.url).catch(() => null).finally(() => inFlight.delete(product.url));
      inFlight.set(product.url, pending);
    }
    result = await pending;
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(product.url, { result, expiry: Date.now() + (result ? 60_000 : 10_000) });
  }
  if (!result) return NextResponse.json({ error: "쇼핑몰에서 상품 정보를 읽지 못했어요. 가격과 용량을 입력하면 비교할 수 있어요." }, { status: 422 });
  return NextResponse.json({ ...result, store: product.store, sourceUrl: product.url });
}
