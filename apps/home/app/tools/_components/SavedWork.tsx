"use client";

import { useEffect, useId, useState } from "react";
import { encodeSavedWork, MAX_SAVED_WORK, readSavedWork, type Guard, type SavedEntry } from "@/lib/everyday/saved-work";

export default function SavedWork<T>({ tool, label, value, validate, onLoad }: {
  tool: string; label: string; value: T; validate: Guard<T>; onLoad: (value: T) => void;
}) {
  const key = `trendkit:saved-work:v1:${tool}`, inputId = useId();
  const [items, setItems] = useState<SavedEntry<T>[]>([]), [selected, setSelected] = useState("");
  const [name, setName] = useState(""), [message, setMessage] = useState(""), [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const explain = (e: unknown) => setError(e instanceof Error && e.name !== "QuotaExceededError" && e.name !== "SecurityError"
    ? e.message : "브라우저 저장 공간을 사용할 수 없어요. 저장 공간과 브라우저 설정을 확인하세요.");
  useEffect(() => {
    function refresh() {
      try { setItems(readSavedWork(localStorage.getItem(key), validate)); setError(""); }
      catch (e) { explain(e); }
      setReady(true);
    }
    refresh();
    const sync = (e: StorageEvent) => { if (e.key === key || e.key === null) refresh(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, validate]);
  function save(asNew: boolean) {
    try {
      if (!validate(value)) throw new Error("입력 길이와 형식을 확인한 뒤 다시 저장하세요.");
      const latest = readSavedWork(localStorage.getItem(key), validate);
      const current = !asNew && selected ? latest.find(e => e.id === selected) : undefined;
      if (!asNew && selected && !current) throw new Error("다른 탭에서 삭제된 작업이에요. 새 작업으로 저장하세요.");
      if (!current && latest.length >= MAX_SAVED_WORK) throw new Error("20개까지 저장할 수 있어요. 필요 없는 작업을 삭제해 주세요.");
      const entry: SavedEntry<T> = {
        id: current?.id || crypto.randomUUID(),
        name: name.trim() || `${label} ${new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`,
        updatedAt: new Date().toISOString(), data: value,
      };
      const next = [entry, ...latest.filter(e => e.id !== entry.id)];
      const raw = encodeSavedWork(next, validate);
      localStorage.setItem(key, raw);
      // Detach snapshots from editable React state, including nested arrays.
      setItems(readSavedWork(raw, validate)); setSelected(entry.id); setName(entry.name);
      setError(""); setMessage(current ? "작업을 업데이트했어요." : "새 작업으로 저장했어요.");
    } catch (e) { explain(e); setMessage(""); }
  }
  function load() {
    try {
      const latest = readSavedWork(localStorage.getItem(key), validate), entry = latest.find(e => e.id === selected);
      if (!entry) throw new Error("불러올 작업을 다시 선택해 주세요.");
      onLoad(entry.data); setItems(latest); setName(entry.name); setError("");
      setMessage(`‘${entry.name}’을 불러왔어요. 현재 입력이 저장한 내용으로 바뀌었습니다.`);
    } catch (e) { explain(e); setMessage(""); }
  }
  function remove() {
    try {
      const latest = readSavedWork(localStorage.getItem(key), validate);
      const next = latest.filter(e => e.id !== selected);
      localStorage.setItem(key, encodeSavedWork(next, validate));
      setItems(next); setSelected(""); setName(""); setError(""); setMessage("저장한 작업을 삭제했어요. 현재 입력은 남아 있습니다.");
    } catch (e) { explain(e); }
  }
  return <details className="tk-disclosure tk-saved-work">
    <summary>작업 저장·불러오기 <span>{items.length} / {MAX_SAVED_WORK}</span></summary>
    <div className="tk-saved-body">
      <p className="tk-note">이 브라우저에만 저장됩니다. 다른 기기와 동기화되지 않으며 브라우저 데이터를 지우면 사라집니다.</p>
      <label className="tk-field" htmlFor={inputId}><span>작업 이름</span><input id={inputId} className="tk-input" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder={`예: ${label} 첫 번째 작업`} /></label>
      <div className="ev-actions">
        <button className="tk-btn" type="button" disabled={!ready} onClick={() => save(false)}>{selected ? "선택한 작업 업데이트" : "새 작업 저장"}</button>
        {selected && <button className="tk-btn ghost" type="button" onClick={() => save(true)}>새 작업으로 저장</button>}
      </div>
      {items.length > 0 && <>
        <label className="tk-field"><span>저장한 작업</span><select className="tk-select" value={selected} onChange={e => { setSelected(e.target.value); setName(items.find(v => v.id === e.target.value)?.name || ""); setMessage(""); }}>
          <option value="">불러올 작업 선택</option>{items.map(e => <option key={e.id} value={e.id}>{e.name} · {new Date(e.updatedAt).toLocaleDateString("ko-KR")}</option>)}
        </select></label>
        <div className="ev-actions"><button type="button" className="tk-btn ghost" disabled={!selected} onClick={load}>선택한 작업 불러오기</button><button type="button" className="tk-btn ghost" disabled={!selected} onClick={remove}>저장본 삭제</button></div>
        <p className="tk-note">불러오기를 누르면 현재 입력이 바뀝니다. 남겨 둘 내용은 먼저 새 작업으로 저장하세요.</p>
      </>}
      <p role="status" className="tk-note">{message}</p>
      {error && <p role="alert" className="tk-warn">{error}</p>}
    </div>
  </details>;
}
