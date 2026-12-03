"use client";

import { useCallback, useEffect, useState } from "react";
import { CATALOG } from "@/lib/catalog";
import type { AnalyticsSnapshot } from "@/lib/analytics-types";
import { textCsv } from "@/lib/everyday/quick-tools";

const labels: Record<string, string> = { view: "페이지 접속", complete: "작업 완료", download: "파일 저장", copy: "복사", print: "인쇄창 열기", open_external: "외부 도구 열기" };
const toolName = (slug: string) => slug === "home" ? "홈" : slug === "catalog" ? "전체 도구" : CATALOG.find(t => t.key === slug)?.name || slug;
const number = (value: number) => value.toLocaleString("ko-KR");
const time = (value: string) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function Statistics() {
  const [days, setDays] = useState(7), [data, setData] = useState<AnalyticsSnapshot | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/stats?days=${days}`, { cache: "no-store" });
      const value = await response.json();
      if (!response.ok) throw new Error(value.message || "통계를 불러오지 못했습니다.");
      setData(value);
    } catch (e) { setData(null); setError((e as Error).message); } finally { setLoading(false); }
  }, [days]);
  useEffect(() => { void load(); const update = () => void load(); window.addEventListener("trendkit:stats-refresh", update); return () => window.removeEventListener("trendkit:stats-refresh", update); }, [load]);
  function exportCsv() {
    if (!data) return;
    const csv = textCsv([["도구", "접속", "작업 완료", "파일 저장", "복사", "인쇄창 열기", "외부 도구 열기"], ...data.tools.map(t => [toolName(t.slug), t.views, t.complete, t.download, t.copy, t.print, t.external])]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), link = document.createElement("a");
    link.href = url; link.download = `trendkit-stats-${days}days.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const max = Math.max(1, ...(data?.daily.map(d => d.views) ?? []));
  return <section className="admin-statistics" aria-label="접속·도구 통계">
    <div className="stats-heading"><div><h2>접속·도구 통계</h2><p>한국 시간 기준 · 최근 접속 기록은 최대 100건만 조회합니다.</p></div><div className="stats-controls">
      <label>조회 기간 <select aria-label="통계 조회 기간" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>최근 7일</option><option value={14}>최근 14일</option><option value={30}>최근 30일</option></select></label>
      <button type="button" disabled={loading} onClick={() => void load()}>통계 새로고침</button><button type="button" disabled={!data} onClick={exportCsv}>도구 통계 CSV 저장</button></div></div>
    {loading && <p role="status">통계를 불러오는 중입니다…</p>}
    {error && <p className="stats-error" role="alert">{error}</p>}
    {data && <>
      <div className="stats-counters">{([["페이지 접속", data.totals.views], ["방문 세션", data.totals.sessions], ["작업 완료", data.totals.complete], ["파일 저장", data.totals.download], ["결과 복사", data.totals.copy], ["인쇄창 열기", data.totals.print]] as const).map(([label, count]) => <div key={label}><span>{label}</span><strong>{number(count)}</strong></div>)}</div>
      <div className="stats-box"><h3>날짜별 페이지 접속</h3><div className="stats-chart" role="img" aria-label={data.daily.map(d => `${d.day} ${d.views}회`).join(", ")}>{data.daily.map(d => <div className="stats-bar" key={d.day} title={`${d.day}: ${d.views}회`}><span>{d.views ? number(d.views) : ""}</span><i style={{ height: `${Math.max(d.views ? 3 : 1, d.views / max * 140)}px` }} /><small>{d.day.slice(5)}</small></div>)}</div></div>
      <div className="stats-box"><h3>도구별 사용</h3><div className="stats-table-wrap"><table><thead><tr><th>도구</th><th>접속</th><th>완료</th><th>저장</th><th>복사</th><th>인쇄</th><th>외부 열기</th></tr></thead><tbody>{data.tools.map(t => <tr key={t.slug}><th scope="row">{toolName(t.slug)}</th><td>{number(t.views)}</td><td>{number(t.complete)}</td><td>{number(t.download)}</td><td>{number(t.copy)}</td><td>{number(t.print)}</td><td>{number(t.external)}</td></tr>)}{!data.tools.length && <tr><td colSpan={7}>아직 수집된 도구 사용 기록이 없습니다.</td></tr>}</tbody></table></div></div>
      <div className="stats-split"><div className="stats-box"><h3>유입 사이트</h3><ul>{data.sources.map(r => <li key={r.host || "direct"}><span>{r.host || "직접 접속·유입 정보 없음"}</span><strong>{number(r.count)}</strong></li>)}</ul></div>
        <div className="stats-box"><h3>화면 크기별 접속</h3><ul>{data.screens.map(s => <li key={s.screen}><span>{s.screen === "small" ? "작은 화면 (768px 미만)" : "큰 화면 (768px 이상)"}</span><strong>{number(s.count)}</strong></li>)}</ul></div></div>
      <div className="stats-box"><h3>최근 접속·작업 기록</h3><div className="stats-table-wrap"><table><thead><tr><th>시간</th><th>페이지·도구</th><th>활동</th><th>화면</th><th>유입</th></tr></thead><tbody>{data.recent.map((r, i) => <tr key={i}><td>{time(r.at)}</td><td>{toolName(r.slug)}</td><td>{labels[r.action] || r.action}</td><td>{r.screen === "small" ? "작음" : "큼"}</td><td>{r.referrer || "직접·정보 없음"}</td></tr>)}{!data.recent.length && <tr><td colSpan={5}>아직 수집된 기록이 없습니다.</td></tr>}</tbody></table></div></div>
      <p className="stats-footnote">수집 시작: {data.since || "첫 접속 후 표시"} · 갱신: {time(data.generatedAt)}<br />방문 세션은 같은 탭에서 30분 이내의 이용을 묶은 값이며 실제 사람 수와 다를 수 있습니다. 일자별 세션을 합산합니다. 브라우저의 추적 거부 설정과 차단 프로그램에 따라 일부 이용은 집계되지 않을 수 있습니다. 완료는 완료 이벤트를 지원하는 도구에서, 외부 서비스는 열기까지만 집계합니다. 파일 저장·인쇄는 요청 횟수입니다.</p>
    </>}
    <style>{`
      .admin-statistics { display:grid; gap:18px; font-size:14px; }
      .stats-heading { display:flex; justify-content:space-between; flex-wrap:wrap; gap:14px; align-items:center; }
      .stats-heading h2 { font-size:24px; margin:0 0 8px; } .stats-heading p,.stats-footnote { color:#64748b; line-height:1.8; }
      .stats-controls { display:flex; flex-wrap:wrap; gap:8px; align-items:center; } .stats-controls button,.stats-controls select { padding:10px 12px; background:white; border:1px solid #cbd5e1; border-radius:9px; color:#0f172a; font:inherit; cursor:pointer; }
      .stats-controls button:disabled { opacity:.5; cursor:default; }
      .stats-counters { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:12px; }
      .stats-counters>div { border:1px solid #e2e8f0; background:#fff; border-radius:14px; padding:18px; display:grid; gap:8px; }
      .stats-counters span { color:#64748b; } .stats-counters strong { font-size:29px; color:#1d4ed8; }
      .stats-box { padding:22px; background:#fff; border:1px solid #e2e8f0; border-radius:16px; min-width:0; }
      .stats-box h3 { margin:0 0 18px; font-size:17px; } .stats-chart { display:flex; gap:8px; align-items:flex-end; min-height:185px; overflow-x:auto; padding:5px; }
      .stats-bar { display:flex; flex:1; min-width:30px; flex-direction:column; align-items:center; gap:6px; font-size:12px; } .stats-bar i { background:#3b82f6; border-radius:4px 4px 0 0; width:70%; min-width:15px; } .stats-bar small { font-size:11px; white-space:nowrap; color:#64748b; }
      .stats-table-wrap { overflow:auto; } .stats-box table { border-collapse:collapse; width:100%; min-width:650px; } .stats-box th,.stats-box td { border-bottom:1px solid #e2e8f0; padding:12px 9px; text-align:left; overflow-wrap:anywhere; } .stats-box thead { background:#f8fafc; }
      .stats-split { display:grid; grid-template-columns:1fr 1fr; gap:18px; } .stats-box ul { list-style:none; padding:0; margin:0; display:grid; gap:12px; } .stats-box li { display:flex; justify-content:space-between; gap:10px; overflow-wrap:anywhere; }
      .stats-error { padding:16px; border:1px solid #fecaca; border-radius:12px; background:#fef2f2; color:#991b1b; }
      @media(max-width:700px) { .stats-split { grid-template-columns:1fr; } .stats-box { padding:16px; } }
    `}</style>
  </section>;
}
