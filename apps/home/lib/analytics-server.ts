import crypto from "node:crypto";
import { CATALOG } from "./catalog";
import type { AnalyticsSnapshot } from "./analytics-types";

const slugs = new Set(["home", "catalog", ...CATALOG.map(t => t.key)]);
const actions = new Set(["view", "complete", "download", "copy", "print", "open_external"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Input = { id: string; session: string; slug: string; action: string; screen: string; referrer: string };

export function validateAnalytics(value: unknown): value is Input {
  if (!value || typeof value !== "object") return false;
  const v = value as Input;
  return typeof v.id === "string" && uuid.test(v.id) && typeof v.session === "string" && uuid.test(v.session)
    && typeof v.slug === "string" && slugs.has(v.slug) && typeof v.action === "string" && actions.has(v.action)
    && ["small", "large"].includes(v.screen) && typeof v.referrer === "string" && v.referrer.length <= 128
    && (!v.referrer || /^[a-z0-9.-]+$/i.test(v.referrer));
}
async function rpc<T>(name: string, payload: unknown): Promise<T> {
  const base = process.env.ANALYTICS_POSTGREST_URL || (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "") + "/rest/v1");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key || key === "[SENSITIVE]") throw new Error("Analytics storage is not configured");
  const response = await fetch(`${base}/rpc/${name}`, {
    method: "POST", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify(payload), cache: "no-store", signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Analytics storage status ${response.status}`);
  return await response.json() as T;
}
export async function recordAnalytics(input: Input) {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret || secret === "[SENSITIVE]") throw new Error("Analytics secret is not configured");
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const session = crypto.createHmac("sha256", secret).update(day + ":" + input.session).digest("hex");
  return rpc<{ accepted: boolean }>("trendkit_track_v1", { event_id: input.id, event_session: session, event_slug: input.slug,
    event_action: input.action, event_screen: input.screen, event_referrer: input.referrer.toLowerCase() });
}
export async function analyticsSnapshot(days: number) {
  if (![7, 14, 30].includes(days)) throw new Error("Invalid range");
  return rpc<AnalyticsSnapshot>("trendkit_stats_v1", { range_days: days });
}
