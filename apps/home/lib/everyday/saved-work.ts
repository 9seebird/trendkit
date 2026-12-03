// Versioned, bounded snapshots. Keep private tool inputs in this browser only.
export type SavedEntry<T> = { id: string; name: string; updatedAt: string; data: T };
export type Guard<T> = (value: unknown) => value is T;
export const MAX_SAVED_WORK = 20;
export const MAX_SAVED_CHARS = 400_000;

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const id = (v: unknown): v is string => str(v, 100) && v.length > 0;
const unique = (v: string[]) => new Set(v).size === v.length;

export function readSavedWork<T>(raw: string | null, guard: Guard<T>): SavedEntry<T>[] {
  if (raw === null) return [];
  if (raw.length > MAX_SAVED_CHARS) throw new Error("저장된 작업 용량이 한도를 넘었어요.");
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw new Error("저장된 작업 형식을 읽지 못했어요. 기존 저장 내용은 그대로 두었습니다."); }
  if (!record(value) || value.version !== 1 || !Array.isArray(value.items) || value.items.length > MAX_SAVED_WORK ||
    !value.items.every((e: unknown) => record(e) && id(e.id) && str(e.name, 60) && e.name.trim() &&
      str(e.updatedAt, 40) && Number.isFinite(Date.parse(e.updatedAt)) && guard(e.data)) ||
    !unique(value.items.map(e => e.id))) throw new Error("저장된 작업 형식을 읽지 못했어요. 기존 저장 내용은 그대로 두었습니다.");
  return value.items as SavedEntry<T>[];
}

export function encodeSavedWork<T>(items: SavedEntry<T>[], guard: Guard<T>) {
  const raw = JSON.stringify({ version: 1, items });
  readSavedWork(raw, guard);
  return raw;
}

export type BillDraft = {
  people: { id: string; name: string }[];
  expenses: { id: string; title: string; amount: string; payer: string; members: string[] }[];
};
export const isBillDraft: Guard<BillDraft> = (v): v is BillDraft => {
  if (!record(v) || !Array.isArray(v.people) || !Array.isArray(v.expenses) ||
    v.people.length < 2 || v.people.length > 30 || v.expenses.length < 1 || v.expenses.length > 100 ||
    !v.people.every(p => record(p) && id(p.id) && str(p.name, 30))) return false;
  const ids = v.people.map(p => p.id as string);
  return unique(ids) && v.expenses.every(e => record(e) && id(e.id) && str(e.title, 50) && str(e.amount, 14) &&
    str(e.payer, 100) && (e.payer === "" || ids.includes(e.payer)) && Array.isArray(e.members) &&
    e.members.length <= 30 && e.members.every((m: unknown) => typeof m === "string" && ids.includes(m)) && unique(e.members)) &&
    unique(v.expenses.map(e => e.id));
};

export type NoticeDraft = { preset: string; title: string; body: string; footer: string; accent: string; qr: boolean; qrText: string };
export const isNoticeDraft: Guard<NoticeDraft> = (v): v is NoticeDraft => record(v) && str(v.preset, 40) &&
  str(v.title, 80) && str(v.body, 1_500) && str(v.footer, 150) && typeof v.accent === "string" &&
  /^#[\da-f]{6}$/i.test(v.accent) && typeof v.qr === "boolean" && str(v.qrText, 500);

export type ProductDraft = {
  id: string; url: string; name: string; price: string; amount: string; unit: "g" | "kg" | "mL" | "L" | "개";
  count: string; shipping: string; source: string; store: string; promo: string; photo: string;
};
export type PriceDraft = { products: ProductDraft[]; shipping: boolean };
export const isPriceDraft: Guard<PriceDraft> = (v): v is PriceDraft => record(v) && typeof v.shipping === "boolean" &&
  Array.isArray(v.products) && v.products.length >= 2 && v.products.length <= 10 && v.products.every(p =>
    record(p) && id(p.id) && str(p.url, 2_000) && str(p.name, 500) && str(p.price, 22) && str(p.amount, 22) &&
    typeof p.unit === "string" && ["g", "kg", "mL", "L", "개"].includes(p.unit) && str(p.count, 22) && str(p.shipping, 22) &&
    str(p.source, 2_000) && (p.source === "" || /^https:\/\//i.test(p.source)) && str(p.store, 100) &&
    typeof p.promo === "string" && ["none", "1+1", "2+1"].includes(p.promo) && str(p.photo, 32_000)) &&
  unique(v.products.map(p => p.id));
