import { parseNumber, quantityFromTitle } from "./calculations";

type RecordValue = Record<string, unknown>;
const object = (raw: unknown): RecordValue | null =>
  raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw as RecordValue : null;

function list(raw: unknown) { return Array.isArray(raw) ? raw : raw == null ? [] : [raw]; }
function typeIs(raw: RecordValue, type: string) {
  return list(raw["@type"]).some((name) => typeof name === "string" && name.split("/").pop() === type);
}

function metaTags(html: string) {
  const tags = new Map<string, string>();
  for (const match of html.matchAll(/<meta\b([^>]+)>/gi)) {
    const attributes = new Map([...match[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)]
      .map((attr) => [attr[1].toLowerCase(), attr[2] ?? attr[3] ?? attr[4]]));
    const name = attributes.get("property") ?? attributes.get("name");
    const content = attributes.get("content");
    if (name && content) tags.set(name.toLowerCase(), content);
  }
  return tags;
}

function extractProducts(html: string) {
  const products: RecordValue[] = [];
  for (const match of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let value: unknown;
    try { value = JSON.parse(match[1]); } catch { continue; }
    for (const element of list(value)) {
      const root = object(element);
      if (!root) continue;
      for (const node of [root, ...list(root["@graph"])]) {
        const item = object(node);
        if (item && typeIs(item, "Product")) products.push(item);
      }
    }
  }
  return products;
}

export function extractProduct(html: string) {
  const products = extractProducts(html);
  if (products.length !== 1) return null;
  const product = products[0];
  const title = typeof product.name === "string" ? product.name.trim().slice(0, 220) : "";
  if (!title) return null;
  const offers = list(product.offers).map(object).filter((value): value is RecordValue => value !== null);
  const single = offers.length === 1 && typeIs(offers[0], "Offer") ? offers[0] : undefined;
  const meta = metaTags(html);
  const currency = single?.priceCurrency ?? meta.get("product:price:currency");
  const priceValue = single?.price ?? meta.get("product:price:amount");
  const price = single && currency === "KRW" && (typeof priceValue === "string" || typeof priceValue === "number") ? parseNumber(String(priceValue)) : null;
  const availability = typeof single?.availability === "string" ? single.availability.split("/").pop() : undefined;
  return { title, price: price && !["OutOfStock", "Discontinued", "SoldOut"].includes(availability ?? "") ? price : null,
    quantity: quantityFromTitle(title), availability };
}
