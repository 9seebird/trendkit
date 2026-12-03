import type { PlaceCandidate } from "./business-audit";

function clean(value: unknown, limit = 200): string {
  return typeof value === "string"
    ? value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim().slice(0, limit)
    : "";
}

function detailUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol)
      && url.hostname === "place.map.kakao.com"
      && !url.username && !url.password && !url.port
      ? url.href : "";
  } catch { return ""; }
}

export function parsePlaceCandidates(data: unknown): PlaceCandidate[] {
  const response = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const rows = response.documents;
  if (!Array.isArray(rows)) throw new Error("invalid-provider-response");
  return rows.slice(0, 15).map((raw): PlaceCandidate => {
    const row = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    return {
      name: clean(row.place_name),
      address: clean(row.road_address_name || row.address_name),
      phone: clean(row.phone, 40),
      detailUrl: detailUrl(row.place_url),
      category: clean(row.category_name),
    };
  }).filter((candidate) => candidate.name && candidate.address);
}
