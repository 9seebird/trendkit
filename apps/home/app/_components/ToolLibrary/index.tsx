"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getToolLibrary, LIBRARY_EVENT, rememberTool, slugForPath, toggleFavorite, trackTool, type ToolLibrary } from "@/lib/tool-activity";

export function useToolLibrary() {
  const [state, setState] = useState<ToolLibrary>({ favorites: [], recent: [] });
  useEffect(() => {
    const update = () => setState(getToolLibrary());
    update(); window.addEventListener(LIBRARY_EVENT, update); window.addEventListener("storage", update);
    return () => { window.removeEventListener(LIBRARY_EVENT, update); window.removeEventListener("storage", update); };
  }, []);
  return state;
}
export function FavoriteButton({ toolKey }: { toolKey: string }) {
  const { favorites } = useToolLibrary(), selected = favorites.includes(toolKey);
  return <button type="button" className={"tk-favorite" + (selected ? " selected" : "")} aria-pressed={selected}
    aria-label={selected ? "즐겨찾기에서 빼기" : "즐겨찾기에 추가"} onClick={() => toggleFavorite(toolKey)} title={selected ? "즐겨찾기에서 빼기" : "즐겨찾기에 추가"}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill={selected ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 2.9 1.1-6.3L3 9.6l6.2-.9L12 3Z" /></svg>
  </button>;
}
export function ToolActions({ toolKey }: { toolKey: string }) {
  const { favorites } = useToolLibrary(), selected = favorites.includes(toolKey);
  return <div className="tk-tool-actions"><button className="tk-library-button" type="button" aria-pressed={selected} onClick={() => toggleFavorite(toolKey)}>
    {selected ? "★ 즐겨찾기에 저장됨" : "☆ 즐겨찾기에 저장"}</button><span>최근 사용 도구와 즐겨찾기는 이 브라우저에 저장됩니다.</span></div>;
}
export function ToolVisitTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const key = slugForPath(pathname);
    if (!key) return;
    if (!["home", "catalog"].includes(key)) rememberTool(key);
    const timer = window.setTimeout(() => trackTool("view", key), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return null;
}
