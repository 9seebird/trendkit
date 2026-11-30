"use client";

import { useEffect, useMemo, useState } from "react";
import { detectDelimiter, parseTable } from "@/lib/everyday/csv";
import { CopyButton, downloadFile, Select, TextArea, TextInput, useLocal } from "./shared";

type PackingSettings = { destination: "domestic" | "overseas"; days: string; climate: "warm" | "cold" | "mild"; wash: boolean; swim: boolean; outdoors: boolean };
type BagItem = { id: string; group: string; label: string };

function packingList(settings: PackingSettings): BagItem[] {
  const days = Math.max(1, Math.min(60, Math.trunc(Number(settings.days)) || 1));
  const change = settings.wash ? Math.min(days, 3) : days;
  const basics: [string, string, string][] = [
    ["id", "필수품", "신분증"], ["card", "필수품", "결제 카드·현금"], ["phone", "필수품", "휴대폰"],
    ["charger", "필수품", "충전기·케이블"], ["keys", "필수품", "집 열쇠"], ["reservations", "필수품", "예약 정보"],
    ["outer", "옷", "겉옷"], ["shirts", "옷", "상의 " + change + "벌"], ["pants", "옷", "하의 " + Math.ceil(change / 2) + "벌"],
    ["underwear", "옷", "속옷 " + change + "벌"], ["socks", "옷", "양말 " + change + "켤레"],
    ["toothbrush", "세면·생활", "칫솔·치약"], ["skin", "세면·생활", "세안·보습용품"], ["medicine", "세면·생활", "평소 챙기는 물품"],
  ];
  if (days > 1) basics.push(["sleep", "옷", "잠옷"], ["laundry-bag", "세면·생활", "세탁물 주머니"]);
  if (settings.wash) basics.push(["laundry", "세면·생활", "세탁용품"]);
  if (settings.destination === "overseas") basics.push(
    ["passport", "해외여행", "여권"], ["flight", "해외여행", "항공권·숙소 정보"],
    ["roaming", "해외여행", "로밍·유심"], ["adapter", "해외여행", "필요한 경우 여행용 어댑터"],
  );
  if (settings.climate === "cold") basics.push(["warm", "옷", "보온 의류"], ["gloves", "옷", "장갑·모자"]);
  if (settings.climate === "warm") basics.push(["sun", "세면·생활", "자외선 차단 용품"], ["hat", "옷", "햇빛 가릴 모자"]);
  if (settings.swim) basics.push(["swim", "활동", "수영복"], ["wet", "활동", "젖은 옷 넣을 봉투"], ["towel", "활동", "수건"]);
  if (settings.outdoors) basics.push(["shoes", "활동", "걷기 편한 신발"], ["bottle", "활동", "물병"], ["rain", "활동", "우산·우비"]);
  return basics.map(([id, group, label]) => ({ id, group, label }));
}

export function PackingChecklist() {
  const [settings, setSettings] = useLocal<PackingSettings>("packing-settings", {
    destination: "domestic", days: "3", climate: "mild", wash: false, swim: false, outdoors: false,
  });
  const [checked, setChecked] = useLocal<string[]>("packing-checked", []);
  const [removed, setRemoved] = useLocal<string[]>("packing-hidden", []);
  const [custom, setCustom] = useLocal<BagItem[]>("packing-custom", []);
  const [name, setName] = useState("");
  const items = [...packingList(settings), ...custom].filter((item) => !removed.includes(item.id));
  const groups = [...new Set(items.map((item) => item.group))];
  const completed = items.filter((item) => checked.includes(item.id)).length;
  const exportText = groups.map((group) => group + "\n" + items.filter((item) => item.group === group)
    .map((item) => (checked.includes(item.id) ? "☑ " : "☐ ") + item.label).join("\n")).join("\n\n");
  return <section className="tk-panel ev-stack">
    <div className="tk-row">
      <Select label="여행 범위" value={settings.destination} options={[{ value: "domestic", label: "국내" }, { value: "overseas", label: "해외" }]}
        onChange={(destination) => setSettings({ ...settings, destination })} />
      <label className="tk-field"><span>며칠 여행</span><input className="tk-input" type="number" min="1" max="60" value={settings.days}
        onChange={(event) => setSettings({ ...settings, days: event.target.value })} /></label>
      <Select label="여행지 기후" value={settings.climate} options={[{ value: "mild", label: "온화함" }, { value: "warm", label: "더움" }, { value: "cold", label: "추움" }]}
        onChange={(climate) => setSettings({ ...settings, climate })} />
    </div>
    <div className="ev-actions">
      {([{ key: "wash", label: "빨래 가능" }, { key: "swim", label: "물놀이" }, { key: "outdoors", label: "야외 활동" }] as const).map(({ key, label }) =>
        <label className="ev-check" key={key}><input type="checkbox" checked={settings[key]}
          onChange={(event) => setSettings({ ...settings, [key]: event.target.checked })} />{label}</label>)}
    </div>
    <form className="ev-inline-add" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim() || custom.length >= 100) return;
      setCustom((previous) => [...previous, { id: crypto.randomUUID(), label: name.trim(), group: "직접 추가" }]); setName("");
    }}>
      <TextInput label="내 짐 추가" value={name} onChange={setName} maxLength={80} />
      <button className="tk-btn" disabled={!name.trim() || custom.length >= 100}>추가</button>
    </form>
    <div className="ev-print ev-stack">
      <h2 aria-live="polite">{completed} / {items.length}개 챙겼어요</h2>
      <progress max={Math.max(items.length, 1)} value={completed} aria-label="짐 준비 진행률" />
      <div className="ev-grid">{groups.map((group) => <div key={group} className="ev-box ev-stack">
        <h3>{group}</h3>
        <ul className="ev-list">{items.filter((item) => item.group === group).map((item) => <li key={item.id} className="ev-inline-add">
          <label className="ev-check"><input type="checkbox" checked={checked.includes(item.id)} onChange={() => setChecked((previous) =>
            previous.includes(item.id) ? previous.filter((id) => id !== item.id) : [...previous, item.id])} /><span>{item.label}</span></label>
          <button className="ev-print-hide tk-btn ghost" type="button" aria-label={item.label + " 빼기"} onClick={() => {
            if (item.group === "직접 추가") {
              setCustom((previous) => previous.filter((row) => row.id !== item.id));
              setChecked((previous) => previous.filter((id) => id !== item.id));
            } else setRemoved((previous) => [...previous, item.id]);
          }}>×</button>
        </li>)}</ul>
      </div>)}</div>
    </div>
    <div className="ev-actions">
      <CopyButton text={exportText} label="체크리스트 복사" />
      <button className="tk-btn ghost" type="button" onClick={() => window.print()}>인쇄</button>
      {!!removed.length && <button className="tk-btn ghost" type="button" onClick={() => setRemoved([])}>뺀 추천 항목 복구</button>}
      {!!checked.length && <button className="tk-btn ghost" type="button" onClick={() => setChecked([])}>체크 해제</button>}
    </div>
  </section>;
}

const flashcardExample = "apple\t사과\ntrain\t기차\nquiet\t조용한";
type Card = { key: string; front: string; back: string };
function parseCards(text: string) {
  const delimiter = detectDelimiter(text);
  const parsed = parseTable(text, delimiter, 501);
  const unique = new Map<string, Card>();
  let incomplete = 0;
  for (const row of parsed.rows) {
    const [front, ...parts] = row;
    const back = parts.join(delimiter).trim();
    if (!front.trim() && !back) continue;
    if (!front.trim() || !back) { incomplete++; continue; }
    const key = JSON.stringify([front.trim(), back]);
    unique.set(key, { key, front: front.trim(), back });
  }
  return { cards: [...unique.values()].slice(0, 500), incomplete, malformed: parsed.malformed };
}

function shuffle<T,>(items: T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function Flashcards() {
  const [source, setSource] = useLocal("flashcard-source", flashcardExample);
  const [wrong, setWrong] = useLocal<string[]>("flashcard-wrong", []);
  const [round, setRound] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [reverse, setReverse] = useState(false);
  const { cards, incomplete, malformed } = useMemo(() => parseCards(source), [source]);
  const wrongCards = cards.filter((card) => wrong.includes(card.key));
  const current = round[index];

  function start(items: Card[], random = false) {
    setRound(random ? shuffle(items) : items); setIndex(0); setScore(0); setRevealed(false);
  }

  function answer(known: boolean) {
    if (!current || !revealed) return;
    if (known) setScore((previous) => previous + 1);
    setWrong((previous) => known ? previous.filter((key) => key !== current.key) : [...new Set([...previous, current.key])]);
    setRevealed(false); setIndex((previous) => previous + 1);
  }

  useEffect(() => {
    if (!current) return;
    function keyDown(event: KeyboardEvent) {
      if (event.repeat || (event.target instanceof HTMLElement && event.target.closest("input, textarea, button, select, a"))) return;
      if (event.code === "Space") {
        event.preventDefault();
        setRevealed((previous) => !previous);
      }
    }
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [current]);

  return <section className="tk-panel ev-stack">
    <TextArea label="단어와 뜻" value={source} onChange={(value) => { setSource(value); setRound([]); }} placeholder="apple | 사과" />
    <p className="ev-muted">카드 {cards.length}개 · 다시 볼 카드 {wrongCards.length}개{incomplete ? " · 뜻을 입력할 줄 " + incomplete + "개" : ""}</p>
    {malformed && <p className="tk-warn">따옴표 형식을 확인하세요.</p>}
    <div className="ev-actions">
      <button className="tk-btn" type="button" disabled={!cards.length || malformed} onClick={() => start(cards)}>순서대로 시작</button>
      <button className="tk-btn ghost" type="button" disabled={!cards.length || malformed} onClick={() => start(cards, true)}>섞어서 시작</button>
      <button className="tk-btn ghost" type="button" disabled={!wrongCards.length || malformed} onClick={() => start(wrongCards)}>틀린 카드 다시 보기</button>
      <button className="tk-btn ghost" type="button" onClick={() => { setSource(flashcardExample); setRound([]); }}>예시 넣기</button>
      <button className="tk-btn ghost" type="button" disabled={!cards.length || malformed} onClick={() =>
        downloadFile(cards.map((card) => [card.front, card.back].map((value) => '"' + value.replace(/"/g, '""') + '"').join("\t")).join("\n"),
          "trendkit-단어장.tsv", "text/tab-separated-values;charset=utf-8")}>단어장 TSV 저장</button>
    </div>
    <label className="ev-check"><input type="checkbox" checked={reverse} onChange={(event) => { setReverse(event.target.checked); setRevealed(false); }} />뜻을 먼저 보기</label>
    {current ? <>
      <button type="button" className="ev-box ev-flip" aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
        <span>{index + 1} / {round.length} · {revealed ? "정답" : "문제"}</span>
        <strong>{revealed !== reverse ? current.back : current.front}</strong><span className="ev-muted">눌러서 뒤집기</span>
      </button>
      <div className="ev-actions"><button className="tk-btn" type="button" disabled={!revealed} onClick={() => answer(true)}>맞혔어요</button>
        <button className="tk-btn ghost" type="button" disabled={!revealed} onClick={() => answer(false)}>다시 볼래요</button></div>
    </> : round.length > 0 && <p className="ev-box" role="status">복습 완료 · {round.length}개 중 {score}개 맞혔어요.</p>}
  </section>;
}
