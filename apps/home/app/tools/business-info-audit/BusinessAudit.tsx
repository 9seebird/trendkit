"use client";

import { useRef, useState } from "react";
import {
  CHANNELS, EMPTY_VALUES, FIELDS, applyPlaceCandidate, compareField, safeSourceUrl,
  type BusinessKind, type Channel, type FieldKey, type PlaceCandidate, type Values,
} from "@/lib/business-audit";

type Source = { id: number; channel: Channel; url: string; query: string; values: Values; imported: FieldKey[]; selected: PlaceCandidate | null };
type Match = { source: Source; key: FieldKey; label: string; baseline: string; listed: string; impact: string };
type Lookup = { candidates: PlaceCandidate[]; error: string; loading: boolean; open: boolean; query: string };
const createSource = (id: number, channel: Channel): Source => ({ id, channel, url: "", query: "", values: { ...EMPTY_VALUES }, imported: [], selected: null });
const KIND_OPTIONS: { value: BusinessKind; label: string }[] = [
  { value: "general", label: "일반 업체" }, { value: "lodging", label: "숙소" }, { value: "restaurant", label: "음식점·카페" },
];

function channelName(channel: Channel) { return CHANNELS.find((item) => item.key === channel)!.label; }
function correction(channel: Channel) {
  if (channel === "website") return "홈페이지 관리자에게 수정 요청";
  if (channel === "yeogi" || channel === "nol") return "채널 파트너센터 또는 관리 대행사에 수정 요청";
  if (channel === "other") return "해당 채널의 관리 담당자에게 수정 요청";
  return "관리 계정에서 업체 정보 수정";
}

export default function BusinessAudit({ kakaoLookupAvailable }: { kakaoLookupAvailable: boolean }) {
  const nextId = useRef(4);
  const requestIds = useRef(new Map<number, number>());
  const [kind, setKind] = useState<BusinessKind>("general");
  const [baseline, setBaseline] = useState<Values>({ ...EMPTY_VALUES });
  const [sources, setSources] = useState<Source[]>([createSource(1, "naver"), createSource(2, "kakao"), createSource(3, "website")]);
  const [lookups, setLookups] = useState<Record<number, Lookup>>({});
  const [copyMessage, setCopyMessage] = useState("");
  const visibleFields = FIELDS.filter((field) => field.kinds.includes(kind));

  function updateSource(id: number, update: (source: Source) => Source) {
    setSources((current) => current.map((source) => source.id === id ? update(source) : source));
  }
  function updateField(id: number, key: FieldKey, value: string) {
    updateSource(id, (source) => ({ ...source, values: { ...source.values, [key]: value }, imported: source.imported.filter((item) => item !== key) }));
  }
  function clearLookup(id: number) {
    requestIds.current.set(id, (requestIds.current.get(id) ?? 0) + 1);
    setLookups((current) => { const next = { ...current }; delete next[id]; return next; });
  }
  function removeSource(id: number) {
    clearLookup(id);
    setSources((current) => current.filter((source) => source.id !== id));
  }
  async function searchProvider(source: Source) {
    const query = (source.query.trim() || baseline.name.trim()).replace(/\s+/g, " ");
    if (query.length < 2 || query.length > 80) {
      setLookups((current) => ({ ...current, [source.id]: { candidates: [], error: "업체명이나 지역을 포함해 2~80자로 검색해 주세요.", loading: false, open: true, query } }));
      return;
    }
    const id = (requestIds.current.get(source.id) ?? 0) + 1;
    requestIds.current.set(source.id, id);
    setLookups((current) => ({ ...current, [source.id]: { candidates: [], error: "", loading: true, open: true, query } }));
    try {
      const response = await fetch("/api/business-listing", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "kakao", query }),
      });
      const data = await response.json();
      if (requestIds.current.get(source.id) !== id) return;
      if (!response.ok) throw new Error(data.error || "조회를 완료하지 못했어요.");
      setLookups((current) => ({ ...current, [source.id]: { candidates: data.candidates ?? [], error: "", loading: false, open: true, query } }));
    } catch (error) {
      if (requestIds.current.get(source.id) !== id) return;
      setLookups((current) => ({ ...current, [source.id]: { candidates: [], error: error instanceof Error ? error.message : "조회를 완료하지 못했어요.", loading: false, open: true, query } }));
    }
  }
  function selectCandidate(source: Source, candidate: PlaceCandidate) {
    updateSource(source.id, (current) => {
      const applied = applyPlaceCandidate(current.values, current.imported, candidate, current.selected);
      return { ...current, url: candidate.detailUrl, ...applied, selected: candidate };
    });
    clearLookup(source.id);
  }

  const differences: Match[] = [];
  let same = 0;
  let unreviewed = 0;
  for (const source of sources) {
    if (!source.url.trim() && !Object.values(source.values).some((value) => value.trim())) continue;
    for (const field of visibleFields) {
      const status = compareField(field.key, baseline[field.key], source.values[field.key]);
      if (status === "same") same++;
      else if (status === "different") differences.push({ source, key: field.key, label: field.label, baseline: baseline[field.key], listed: source.values[field.key], impact: field.impact });
      else unreviewed++;
    }
  }
  const sourceCount = sources.filter((source) => source.url.trim() || Object.values(source.values).some((value) => value.trim())).length;

  async function copyReport() {
    const lines = [
      `업체 정보 점검: ${baseline.name || "업체명 미입력"}`,
      `확인 필요 ${differences.length}건 · 일치 ${same}건 · 비교 전 ${unreviewed}건`,
      "※ 입력한 자료 간 표기 차이입니다. 원본을 확인한 뒤 수정하세요.", "",
      ...differences.flatMap((row) => [
        `[${channelName(row.source.channel)}] ${row.label}`,
        `기준: ${row.baseline}`,
        `게시: ${row.listed}`,
        `원본: ${safeSourceUrl(row.source.url) ?? "링크 미입력"}`,
        `조치: ${correction(row.source.channel)}`, "",
      ]),
    ];
    try { await navigator.clipboard.writeText(lines.join("\n")); setCopyMessage("점검 내용을 복사했어요."); }
    catch { setCopyMessage("복사할 수 없어요. 브라우저의 클립보드 권한을 확인해 주세요."); }
  }

  return (
    <div className="tk-panel bia-panel">
      <div className="bia-intro">
        <strong>① 기준 정보 → ② 채널 정보 → ③ 차이 확인</strong>
        <p>업주가 확인한 최신 정보를 기준으로 입력하세요. 결과는 입력된 정보의 차이를 보여 주며, 실제 게시 오류 여부는 원본 페이지에서 확인해야 합니다.</p>
      </div>

      <section className="bia-section" aria-labelledby="bia-baseline-heading">
        <div className="bia-heading"><div><span className="bia-step">01</span><h2 id="bia-baseline-heading">우리 업체의 기준 정보</h2></div></div>
        <label className="tk-field bia-kind"><span>업종</span><select className="tk-select" value={kind} onChange={(event) => setKind(event.target.value as BusinessKind)}>
          {KIND_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
        <div className="bia-fields">
          {visibleFields.map((field) => <label className="tk-field" key={field.key}>
            <span>{field.label}</span>
            <input className="tk-input" value={baseline[field.key]} maxLength={160} placeholder={field.key === "hours" ? "예: 월~금 10:00~20:00" : field.key === "parking" ? "예: 건물 뒤 무료 주차 3대" : "확인한 최신 정보"}
              onChange={(event) => setBaseline((current) => ({ ...current, [field.key]: event.target.value }))} />
          </label>)}
        </div>
        <p className="tk-note">주소는 도로명과 지번이 다르게 표기될 수 있습니다. 차이가 나오면 원본 지도에서 위치까지 확인해 주세요.</p>
      </section>

      <section className="bia-section" aria-labelledby="bia-channels-heading">
        <div className="bia-heading"><div><span className="bia-step">02</span><h2 id="bia-channels-heading">채널별 게시 정보</h2></div>
          <button type="button" className="tk-btn ghost" disabled={sources.length >= 8} onClick={() => setSources((current) => [...current, createSource(nextId.current++, "other")])}>+ 채널 추가</button>
        </div>
        <p className="bia-help">링크를 붙이고 화면에서 확인한 정보를 입력하세요. 카카오는 공식 로컬 API가 설정된 경우 이름으로 검색해 후보를 선택할 수 있습니다.</p>
        <div className="bia-sources">
          {sources.map((source) => {
            const url = safeSourceUrl(source.url);
            const info = CHANNELS.find((item) => item.key === source.channel)!;
            const lookup = lookups[source.id];
            return <div className="bia-source" key={source.id}>
              <div className="bia-source-head"><strong>{info.label} 정보</strong><button type="button" className="bia-text-button" onClick={() => removeSource(source.id)}>삭제</button></div>
              <div className="bia-fields">
                <label className="tk-field"><span>채널</span><select className="tk-select" value={source.channel} onChange={(event) => { clearLookup(source.id); updateSource(source.id, (current) => ({ ...createSource(current.id, event.target.value as Channel) })); }}>
                  {CHANNELS.map((channel) => <option key={channel.key} value={channel.key}>{channel.label}</option>)}
                </select></label>
                <label className="tk-field"><span>업체 페이지 링크</span><input className="tk-input" type="url" value={source.url} maxLength={600} placeholder="https://..." onChange={(event) => updateSource(source.id, (current) => ({ ...current, url: event.target.value }))} /></label>
              </div>
              {source.url && !url && <p className="bia-error">http 또는 https 업체 페이지 링크를 확인해 주세요.</p>}
              {url && <a className="bia-source-link" href={url} target="_blank" rel="noopener noreferrer">입력한 원본 페이지 열기 ↗</a>}
              {source.channel === "naver" && <p className="bia-help"><a href="https://map.naver.com/" target="_blank" rel="noopener noreferrer">네이버 지도에서 업체명 검색 ↗</a> · 검색 결과에서 같은 업체의 주소와 원본 링크를 확인한 뒤 아래에 직접 입력해 주세요.</p>}
              {source.channel === "kakao" && kakaoLookupAvailable && <div className="bia-search">
                <label className="tk-field"><span>업체명 검색어</span><input className="tk-input" type="search" value={source.query} maxLength={80} placeholder={baseline.name || "예: 서울 마포구 ○○펜션"} onChange={(event) => { clearLookup(source.id); updateSource(source.id, (current) => ({ ...current, query: event.target.value })); }} /></label>
                <button type="button" className="tk-btn ghost" disabled={lookup?.loading} onClick={() => searchProvider(source)}>{info.label} 검색 결과 보기</button>
              </div>}
              {source.channel === "kakao" && !kakaoLookupAvailable && <p className="bia-help">카카오 검색 API 키가 아직 설정되지 않았습니다. <a href="https://map.kakao.com/" target="_blank" rel="noopener noreferrer">카카오맵에서 업체명 검색 ↗</a> 후 아래 정보를 직접 입력해 주세요.</p>}
              {source.selected && <div className="bia-selected" role="status">
                <div><small>선택한 카카오 검색 후보 · 항목별 수정 가능</small><strong>{source.selected.name}</strong><span>{source.selected.address}</span></div>
                <button type="button" className="tk-btn ghost" disabled={lookup?.loading} onClick={() => searchProvider(source)}>다른 검색 결과 보기</button>
              </div>}
              {source.selected && !source.selected.detailUrl && <p className="bia-help">이 검색 결과에는 상세 페이지 링크가 없습니다. 위 링크를 직접 입력하고 같은 업체인지 확인해 주세요.</p>}
              {source.selected?.detailUrl && source.url && source.url !== source.selected.detailUrl && <p className="bia-error">입력한 링크가 선택한 검색 결과의 링크와 다릅니다. 같은 업체인지 확인해 주세요.</p>}
              {lookup?.open && <div className="bia-candidates" aria-live="polite">
                {lookup.loading && <p>공식 API에서 검색 중…</p>}
                {lookup.error && <p className="bia-error">{lookup.error}</p>}
                {!lookup.loading && !lookup.error && (lookup.candidates.length ? <><p>“{lookup.query}” 검색 결과입니다. 업체명·주소를 확인하고 비교할 결과를 선택하세요. 다른 업체를 고르면 이 채널의 이전 입력값이 지워집니다.</p>
                  {lookup.candidates.map((candidate, index) => <div className="bia-candidate-row" key={`${index}-${candidate.name}-${candidate.address}`}>
                    <button type="button" className="bia-candidate" aria-pressed={source.selected?.name === candidate.name && source.selected?.address === candidate.address} onClick={() => selectCandidate(source, candidate)}>
                      <strong>{candidate.name}</strong><span>{candidate.address}</span>{candidate.category && <small>{candidate.category}</small>}{candidate.phone && <small>전화 {candidate.phone}</small>}
                    </button>{candidate.detailUrl && <a href={candidate.detailUrl} target="_blank" rel="noopener noreferrer">원본 확인 ↗</a>}
                  </div>)}</> : <p>검색 결과가 없습니다. 검색어에 지역을 더하거나 아래에 직접 입력해 주세요.</p>)}
              </div>}
              <div className="bia-fields bia-source-fields">
                {visibleFields.map((field) => <label className="tk-field" key={field.key}><span>{field.label} {source.imported.includes(field.key) && <em>API 조회</em>}</span>
                  <input className="tk-input" value={source.values[field.key]} maxLength={160} placeholder="페이지에 표시된 내용"
                    onChange={(event) => updateField(source.id, field.key, event.target.value)} />
                </label>)}
              </div>
              {info.guide && <a className="bia-guide" href={info.guide} target="_blank" rel="noopener noreferrer">{info.guideLabel} ↗</a>}
            </div>;
          })}
        </div>
      </section>

      <section className="bia-section" aria-labelledby="bia-results-heading">
        <div className="bia-heading"><div><span className="bia-step">03</span><h2 id="bia-results-heading">정보 차이와 수정 목록</h2></div>
          {differences.length > 0 && <button type="button" className="tk-btn ghost" onClick={copyReport}>수정 목록 복사</button>}
        </div>
        {copyMessage && <p className="bia-help" role="status">{copyMessage}</p>}
        <div className="tk-stats"><div className="tk-stat main"><b>{differences.length}</b><span>표기 차이 · 확인 필요</span></div><div className="tk-stat"><b>{same}</b><span>입력값 일치</span></div><div className="tk-stat"><b>{unreviewed}</b><span>비교 전 · 입력 없음</span></div></div>
        {sourceCount === 0 ? <p className="bia-empty">채널 링크와 게시 정보를 입력하면 비교 결과가 여기에 표시됩니다.</p>
          : differences.length === 0 ? <p className="bia-empty">입력된 항목에서 표기 차이를 찾지 못했습니다. 비교 전 항목이 있는지 확인해 주세요.</p>
            : <div className="bia-results">{differences.map((row) => {
              const info = CHANNELS.find((item) => item.key === row.source.channel)!;
              const url = safeSourceUrl(row.source.url);
              return <article className="bia-result" key={`${row.source.id}-${row.key}`}>
                <div className="bia-result-top"><span className="bia-badge">확인 필요</span><strong>{info.label} · {row.label}</strong>{row.source.imported.includes(row.key) && <small>공식 API 조회</small>}</div>
                <div className="bia-compare"><div><span>기준 정보</span><b>{row.baseline}</b></div><div><span>채널 정보</span><b>{row.listed}</b></div></div>
                <p>게시 정보가 다르면 {row.impact} 실제 게시 내용과 운영 정보를 확인한 뒤 수정하세요.</p>
                <div className="bia-result-actions"><span>{correction(row.source.channel)}</span>{url && <a href={url} target="_blank" rel="noopener noreferrer">원본 보기 ↗</a>}{info.guide && <a href={info.guide} target="_blank" rel="noopener noreferrer">수정 안내 ↗</a>}</div>
              </article>;
            })}</div>}
        <p className="tk-note">주소 형식·띄어쓰기 등 표현 차이도 표시될 수 있습니다. 카카오 검색 후보는 직접 선택한 결과이며, 조회되지 않은 항목을 플랫폼에서 누락됐다고 판단하지 않습니다. 입력값과 결과는 데이터베이스나 서버 캐시에 저장하지 않습니다. 카카오 검색 버튼을 누르면 검색어가 서버를 거쳐 카카오 로컬 API에 전달됩니다.</p>
      </section>
    </div>
  );
}
