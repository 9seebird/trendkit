"use client";

import { CATALOG } from "./catalog";

export type ToolEvent = "view" | "complete" | "download" | "copy" | "print" | "open_external";
export type ToolLibrary = { favorites: string[]; recent: string[] };
const libraryKey = "trendkit:tool-library:v1";
const validKeys = new Set(CATALOG.map(t => t.key));
export const LIBRARY_EVENT = "trendkit:library-change";

export function getToolLibrary(): ToolLibrary {
  try {
    const stored = JSON.parse(localStorage.getItem(libraryKey) ?? "{}");
    const safe = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && validKeys.has(x)))].slice(0, 50) : [];
    return { favorites: safe(stored.favorites), recent: safe(stored.recent).slice(0, 12) };
  } catch { return { favorites: [], recent: [] }; }
}
function saveLibrary(library: ToolLibrary) {
  try { localStorage.setItem(libraryKey, JSON.stringify(library)); } catch { /* Tools remain usable without browser storage. */ }
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}
export function rememberTool(key: string) {
  if (!validKeys.has(key)) return;
  const state = getToolLibrary();
  saveLibrary({ ...state, recent: [key, ...state.recent.filter(k => k !== key)].slice(0, 12) });
}
export function toggleFavorite(key: string) {
  if (!validKeys.has(key)) return;
  const state = getToolLibrary();
  saveLibrary({ ...state, favorites: state.favorites.includes(key) ? state.favorites.filter(k => k !== key) : [...state.favorites, key] });
}
export function clearRecentTools() { saveLibrary({ ...getToolLibrary(), recent: [] }); }

export function slugForPath(path: string) {
  if (path === "/") return "home";
  if (path === "/tools") return "catalog";
  const match = path.match(/^\/tools\/([^/]+)(?:\/|$)/);
  return match && validKeys.has(match[1]) ? match[1] : null;
}

export function trackTool(action: ToolEvent, key?: string) {
  if (typeof window === "undefined" || navigator.doNotTrack === "1") return;
  const slug = key || slugForPath(window.location.pathname);
  if (!slug || (!validKeys.has(slug) && !["home", "catalog"].includes(slug))) return;
  if (!["trendkit.app", "www.trendkit.app"].includes(location.hostname) && process.env.NEXT_PUBLIC_ENABLE_LOCAL_ANALYTICS !== "1") return;
  try {
    const now = Date.now();
    let session: { id: string; last: number } | null = null;
    try { session = JSON.parse(sessionStorage.getItem("trendkit:visit-session") ?? "null"); } catch { /* Fresh visit. */ }
    if (!session || typeof session.id !== "string" || !Number.isFinite(session.last) || now - session.last > 30 * 60_000) session = { id: crypto.randomUUID(), last: now };
    session.last = now;
    try { sessionStorage.setItem("trendkit:visit-session", JSON.stringify(session)); } catch { /* Use a fresh session when storage is blocked. */ }
    let referrer = "";
    try { const host = new URL(document.referrer).hostname; if (host !== location.hostname) referrer = host; } catch { /* Direct visit. */ }
    const payload = JSON.stringify({ id: crypto.randomUUID(), session: session.id, slug, action,
      screen: window.innerWidth < 768 ? "small" : "large", referrer });
    void fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
    const gtag = (window as typeof window & { gtag?: (...args: unknown[]) => void }).gtag;
    if (action !== "view" && gtag) gtag("event", "tool_" + action, { tool_id: slug });
  } catch { /* Analytics never blocks a tool. */ }
}
