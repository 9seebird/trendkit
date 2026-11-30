export const formatNumber = (value: number, maximumFractionDigits = 2) =>
  new Intl.NumberFormat("ko-KR", { maximumFractionDigits }).format(value);

export function parseNumber(raw: string) {
  const value = raw.trim();
  if (!/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)$/.test(value)) return null;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed <= 1e12 ? parsed : null;
}

export type ProductUnit = "g" | "kg" | "mL" | "L" | "개";
export const productUnits: ProductUnit[] = ["g", "kg", "mL", "L", "개"];

export function unitPrice(price: number, shipping: number, amount: number, count: number, unit: ProductUnit) {
  const multiplier = unit === "kg" || unit === "L" ? 1000 : 1;
  const base = unit === "개" ? 1 : 100;
  const label = unit === "개" ? "1개" : unit === "g" || unit === "kg" ? "100g" : "100mL";
  return { amount: (price + shipping) / (amount * count * multiplier) * base, label };
}

export function quantityFromTitle(title: string): { amount: number; unit: ProductUnit; count: number | null } | null {
  const normalized = title.normalize("NFKC");
  const measures = [...normalized.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(킬로그램|리터|kg|ml|g|l)(?![a-z0-9])/gi)];
  if (measures.length > 1 || /\d\s*(?:\+|~|또는|\s\/\s)\s*\d/.test(normalized)) return null;
  const measure = measures[0];
  const counts = [...normalized.matchAll(/(?:^|[^\d.,])(\d[\d,]*)\s*(?:개입|개|입|병|팩|캔|봉|통|정|박스|세트|ea|pcs?)(?![a-z])/gi)];
  const nested = normalized.match(/\]\s*[x×*]\s*(\d+)\s*(?:박스|세트|팩)/i)
    ?? normalized.match(/\)\s*[x×*]\s*(\d+)\s*(?:박스|세트|팩)/i);
  if (counts.length > 1 && !(measure && counts.length === 2 && nested)) return null;
  const firstCount = counts.length ? parseNumber(counts[0][1]) : null;
  const boxCount = nested ? parseNumber(nested[1]) : null;
  const count = firstCount && boxCount && counts.length === 2 ? firstCount * boxCount : firstCount;
  if (!measure) return count && count > 0 ? { amount: count, unit: "개", count: 1 } : null;
  const units: Record<string, ProductUnit> = { g: "g", kg: "kg", 킬로그램: "kg", ml: "mL", l: "L", 리터: "L" };
  const amount = parseNumber(measure[1]);
  return amount && amount > 0 ? { amount, unit: units[measure[2].toLowerCase()], count } : null;
}

export function gcd(left: number, right: number): number {
  return right ? gcd(right, left % right) : Math.abs(left);
}

export function simplify(numerator: number, denominator: number) {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

const trackers = new Set([
  "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "ttclid", "twclid",
  "igshid", "igsh", "mc_cid", "mc_eid", "_ga", "_gl", "yclid", "srsltid",
]);

export function cleanUrl(raw: string) {
  const url = new URL(raw.trim());
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error("웹 링크를 입력하세요.");
  const removed = [...new Set(url.searchParams.keys())].filter((key) => (
    key.toLowerCase().startsWith("utm_") || trackers.has(key.toLowerCase())
  ));
  if (!removed.length) return { url: raw.trim(), removed };
  // Keep the byte representation of parameters we didn't remove, including signed values.
  const query = url.search.slice(1).split("&").filter((part) => {
    const key = new URLSearchParams(part).keys().next().value;
    return key === undefined || !removed.includes(key);
  }).join("&");
  const [beforeFragment, ...fragment] = raw.trim().split("#");
  const base = beforeFragment.split("?")[0];
  return { url: base + (query ? "?" + query : "") + (fragment.length ? "#" + fragment.join("#") : ""), removed };
}
