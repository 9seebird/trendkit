"use client";

import { useEffect, useMemo, useState } from "react";
import PhotoReader from "./PhotoReader";
import { CollectionView } from "../_components/Workspace";
import ResultImage from "../_components/ResultImage";
import { tableFromWords } from "@/lib/everyday/ocr";
import { detectDelimiter, parseTable } from "@/lib/everyday/csv";
import {
  CopyButton,
  downloadFile,
  Select,
  TextArea,
  TextInput,
  useLocal,
} from "./shared";

type PackingSettings = {
  destination: "domestic" | "overseas";
  days: string;
  climate: "warm" | "cold" | "mild";
  wash: boolean;
  swim: boolean;
  outdoors: boolean;
};
type BagItem = { id: string; group: string; label: string; owner?: string };
type SavedTrip = {
  id: string;
  name: string;
  settings: PackingSettings;
  checked: string[];
  removed: string[];
  custom: BagItem[];
  members: string;
  assignees: Record<string, string>;
};

function packingList(settings: PackingSettings): BagItem[] {
  const days = Math.max(
    1,
    Math.min(60, Math.trunc(Number(settings.days)) || 1),
  );
  const change = settings.wash ? Math.min(days, 3) : days;
  const basics: [string, string, string][] = [
    ["id", "필수품", "신분증"],
    ["card", "필수품", "결제 카드·현금"],
    ["phone", "필수품", "휴대폰"],
    ["charger", "필수품", "충전기·케이블"],
    ["keys", "필수품", "집 열쇠"],
    ["reservations", "필수품", "예약 정보"],
    ["outer", "옷", "겉옷"],
    ["shirts", "옷", "상의 " + change + "벌"],
    ["pants", "옷", "하의 " + Math.ceil(change / 2) + "벌"],
    ["underwear", "옷", "속옷 " + change + "벌"],
    ["socks", "옷", "양말 " + change + "켤레"],
    ["toothbrush", "세면·생활", "칫솔·치약"],
    ["skin", "세면·생활", "세안·보습용품"],
    ["medicine", "세면·생활", "평소 챙기는 물품"],
  ];
  if (days > 1)
    basics.push(
      ["sleep", "옷", "잠옷"],
      ["laundry-bag", "세면·생활", "세탁물 주머니"],
    );
  if (settings.wash) basics.push(["laundry", "세면·생활", "세탁용품"]);
  if (settings.destination === "overseas")
    basics.push(
      ["passport", "해외여행", "여권"],
      ["flight", "해외여행", "항공권·숙소 정보"],
      ["roaming", "해외여행", "로밍·유심"],
      ["adapter", "해외여행", "필요한 경우 여행용 어댑터"],
    );
  if (settings.climate === "cold")
    basics.push(["warm", "옷", "보온 의류"], ["gloves", "옷", "장갑·모자"]);
  if (settings.climate === "warm")
    basics.push(
      ["sun", "세면·생활", "자외선 차단 용품"],
      ["hat", "옷", "햇빛 가릴 모자"],
    );
  if (settings.swim)
    basics.push(
      ["swim", "활동", "수영복"],
      ["wet", "활동", "젖은 옷 넣을 봉투"],
      ["towel", "활동", "수건"],
    );
  if (settings.outdoors)
    basics.push(
      ["shoes", "활동", "걷기 편한 신발"],
      ["bottle", "활동", "물병"],
      ["rain", "활동", "우산·우비"],
    );
  return basics.map(([id, group, label]) => ({ id, group, label }));
}

export function PackingChecklist() {
  const [settings, setSettings] = useLocal<PackingSettings>(
    "packing-settings",
    {
      destination: "domestic",
      days: "3",
      climate: "mild",
      wash: false,
      swim: false,
      outdoors: false,
    },
  );
  const [checked, setChecked] = useLocal<string[]>("packing-checked", []);
  const [removed, setRemoved] = useLocal<string[]>("packing-hidden", []);
  const [custom, setCustom] = useLocal<BagItem[]>("packing-custom", []);
  const [name, setName] = useState("");
  const [membersText, setMembersText] = useLocal("packing-members", "나");
  const members = [
    ...new Set(
      membersText
        .split(/[,，\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ].slice(0, 12);
  const [owner, setOwner] = useState("공용");
  const [tripName, setTripName] = useState("");
  const [currentTrip, setCurrentTrip] = useState("");
  const [trips, setTrips] = useLocal<SavedTrip[]>("packing-trips", []);
  const [assignees, setAssignees] = useLocal<Record<string, string>>(
    "packing-assignees",
    {},
  );
  const [message, setMessage] = useState("");
  const [reveal, setReveal] = useState<{ index: number }>();
  const [personFilter, setPersonFilter] = useState("all"),
    [groupFilter, setGroupFilter] = useState("all"),
    [statusFilter, setStatusFilter] = useState("all");
  const shared = new Set([
    "keys",
    "reservations",
    "flight",
    "adapter",
    "laundry",
    "laundry-bag",
    "charger",
  ]);
  const generated = packingList(settings).flatMap((item) =>
    shared.has(item.id)
      ? [{ ...item, owner: "공용" }]
      : members.map((member) => ({
          ...item,
          id: member === "나" ? item.id : member + ":" + item.id,
          group: member + " · " + item.group,
          owner: member,
        })),
  );
  const items = [...generated, ...custom].filter(
    (item) => !removed.includes(item.id),
  );
  const groups = [...new Set(items.map((item) => item.group))];
  const completed = items.filter((item) => checked.includes(item.id)).length;
  const exportText = groups
    .map(
      (group) =>
        group +
        "\n" +
        items
          .filter((item) => item.group === group)
          .map(
            (item) =>
              (checked.includes(item.id) ? "☑ " : "☐ ") +
              item.label +
              (item.owner === "공용"
                ? " · 담당: " + (assignees[item.id] || "미정")
                : " · " + (item.owner || "나")),
          )
          .join("\n"),
    )
    .join("\n\n");
  const categories = [
    ...new Set(items.map((item) => item.group.split(" · ").at(-1)!)),
  ];
  const visibleItems = [
    ...items.filter((item) => item.group === "직접 추가").reverse(),
    ...items.filter((item) => item.group !== "직접 추가"),
  ].filter(
    (item) =>
      (personFilter === "all" || item.owner === personFilter) &&
      (groupFilter === "all" ||
        item.group.split(" · ").at(-1) === groupFilter) &&
      (statusFilter === "all" ||
        checked.includes(item.id) === (statusFilter === "done")),
  );
  function removeItem(item: BagItem) {
    if (item.group === "직접 추가") {
      setCustom((previous) => previous.filter((row) => row.id !== item.id));
      setChecked((previous) => previous.filter((id) => id !== item.id));
    } else setRemoved((previous) => [...previous, item.id]);
  }
  return (
    <section className="tk-panel ev-stack">
      <div className="ev-stack">
        <div className="tk-list-summary">
          <div>
            <p className="tk-note">{tripName || "이번 여행"}</p>
            <strong aria-live="polite">
              {completed} / {items.length}개 챙겼어요
            </strong>
          </div>
          <span className="tk-collection-count">
            {Math.round((completed / Math.max(1, items.length)) * 100)}% 완료
          </span>
        </div>
        <progress
          max={Math.max(items.length, 1)}
          value={completed}
          aria-label="짐 준비 진행률"
        />
      </div>
      <details className="tk-disclosure">
        <summary>
          여행 설정 · {settings.destination === "domestic" ? "국내" : "해외"}{" "}
          {settings.days}일 · {members.length}명
        </summary>
        <div className="ev-stack">
          <TextInput
            label="함께 가는 사람 (쉼표로 구분, 최대 12명)"
            value={membersText}
            onChange={(value) => {
              setMembersText(value);
              setPersonFilter("all");
            }}
            maxLength={300}
          />
          <div className="tk-row">
            <Select
              label="여행 범위"
              value={settings.destination}
              options={[
                { value: "domestic", label: "국내" },
                { value: "overseas", label: "해외" },
              ]}
              onChange={(destination) =>
                setSettings({ ...settings, destination })
              }
            />
            <label className="tk-field">
              <span>며칠 여행</span>
              <input
                className="tk-input"
                type="number"
                min="1"
                max="60"
                value={settings.days}
                onChange={(e) =>
                  setSettings({ ...settings, days: e.target.value })
                }
              />
            </label>
            <Select
              label="여행지 기후"
              value={settings.climate}
              options={[
                { value: "mild", label: "온화함" },
                { value: "warm", label: "더움" },
                { value: "cold", label: "추움" },
              ]}
              onChange={(climate) => setSettings({ ...settings, climate })}
            />
          </div>
          <div className="quick-options">
            {(
              [
                { key: "wash", label: "빨래 가능" },
                { key: "swim", label: "물놀이" },
                { key: "outdoors", label: "야외 활동" },
              ] as const
            ).map(({ key, label }) => (
              <label className="ev-check" key={key}>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) =>
                    setSettings({ ...settings, [key]: e.target.checked })
                  }
                />
                {label}
              </label>
            ))}
          </div>
          <p className="tk-note">
            개인 짐은 사람별로, 공용 짐은 한 번만 만듭니다. 여행을 바꾸기 전에
            현재 여행을 저장하세요.
          </p>
        </div>
      </details>
      <div className="tk-filter-row">
        <Select
          label="누구의 짐 보기"
          value={personFilter}
          onChange={setPersonFilter}
          options={[
            { value: "all", label: "모든 사람" },
            { value: "공용", label: "공용" },
            ...members.map((value) => ({ value, label: value })),
          ]}
        />
        <Select
          label="짐 분류"
          value={groupFilter}
          onChange={setGroupFilter}
          options={[
            { value: "all", label: "모든 분류" },
            ...categories.map((value) => ({ value, label: value })),
          ]}
        />
        <Select
          label="준비 상태"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "모두 보기" },
            { value: "todo", label: "아직 안 챙긴 짐" },
            { value: "done", label: "챙긴 짐" },
          ]}
        />
      </div>
      <div className="ev-print ev-stack">
        <div className="ev-print-hide">
          <CollectionView
            items={visibleItems}
            label="짐 목록"
            reveal={reveal}
            getText={(item) => [item.label, item.group, item.owner].join(" ")}
            empty="조건에 맞는 짐이 없어요. 분류나 준비 상태를 바꿔보세요."
          >
            {(pageItems) => (
              <ul className="packing-items">
                {pageItems.map((item) => (
                  <li
                    className={
                      "packing-item" +
                      (checked.includes(item.id) ? " done" : "")
                    }
                    key={item.id}
                  >
                    <label className="ev-check">
                      <input
                        type="checkbox"
                        checked={checked.includes(item.id)}
                        onChange={() =>
                          setChecked((previous) =>
                            previous.includes(item.id)
                              ? previous.filter((id) => id !== item.id)
                              : [...previous, item.id],
                          )
                        }
                      />
                      <span>
                        <span className="packing-item-name">{item.label}</span>
                        <small>{item.group.split(" · ").at(-1)}</small>
                      </span>
                    </label>
                    {item.owner === "공용" ? (
                      <select
                        className="tk-select"
                        aria-label={item.label + " 담당자"}
                        value={assignees[item.id] || ""}
                        onChange={(e) =>
                          setAssignees((old) => ({
                            ...old,
                            [item.id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">담당 미정</option>
                        {members.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="packing-item-owner">
                        {item.owner || "나"}
                      </span>
                    )}
                    <button
                      type="button"
                      className="tk-icon-button"
                      aria-label={item.label + " 빼기"}
                      title="목록에서 빼기"
                      onClick={() => removeItem(item)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CollectionView>
        </div>
        <div className="tk-print-only">
          <h2>
            {tripName || "여행 짐 체크리스트"} · {completed}/{items.length}개
            준비
          </h2>
          {groups.map((group) => (
            <section className="ev-box" key={group}>
              <h3>{group}</h3>
              <ul className="ev-list">
                {items
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <li key={item.id}>
                      {checked.includes(item.id) ? "☑" : "☐"} {item.label} ·{" "}
                      {item.owner === "공용"
                        ? "담당: " + (assignees[item.id] || "미정")
                        : item.owner}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <form
        className="packing-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || custom.length >= 100) return;
          setCustom((previous) => [
            ...previous,
            {
              id: crypto.randomUUID(),
              label: name.trim(),
              group: "직접 추가",
              owner,
            },
          ]);
          setReveal({ index: 0 });
          setName("");
          setPersonFilter("all");
          setGroupFilter("all");
          setStatusFilter("all");
        }}
      >
        <Select
          label="누구의 짐"
          value={owner}
          onChange={setOwner}
          options={[
            { value: "공용", label: "공용" },
            ...members.map((value) => ({ value, label: value })),
          ]}
        />
        <TextInput
          label="내 짐 추가"
          value={name}
          onChange={setName}
          maxLength={80}
          placeholder="예: 보조 배터리"
        />
        <button
          className="tk-btn"
          disabled={!name.trim() || custom.length >= 100}
        >
          추가
        </button>
      </form>
      <div className="ev-actions">
        <CopyButton text={exportText} label="전체 체크리스트 복사" />
        <ResultImage label="전체 짐 목록 이미지 저장·공유" filename="packing-checklist" sheet={{
          title: tripName || "여행 짐 체크리스트",
          subtitle: `${settings.destination === "domestic" ? "국내" : "해외"} ${settings.days}일 · 준비 ${completed}/${items.length}개`,
          sections: groups.map(group => ({ heading: group, rows: items.filter(item => item.group === group).map(item => ({
            text: `${checked.includes(item.id) ? "☑" : "☐"} ${item.label}`,
            detail: item.owner === "공용" ? `공용 · 담당: ${assignees[item.id] || "미정"}` : item.owner || "나",
          })) })),
        }} />
        <button
          type="button"
          className="tk-btn ghost"
          onClick={() => window.print()}
        >
          전체 인쇄
        </button>
        {!!removed.length && (
          <button
            type="button"
            className="tk-btn ghost"
            onClick={() => setRemoved([])}
          >
            뺀 추천 항목 복구
          </button>
        )}
        {!!checked.length && (
          <button
            type="button"
            className="tk-btn ghost"
            onClick={() => setChecked([])}
          >
            모든 체크 해제
          </button>
        )}
      </div>
      <details className="tk-disclosure">
        <summary>여행 저장·불러오기 · 저장한 여행 {trips.length}개</summary>
        <div className="ev-stack">
          <div className="ev-grid">
            <TextInput
              label="여행 이름"
              value={tripName}
              onChange={setTripName}
              maxLength={80}
              placeholder="예: 겨울 제주 여행"
            />
            <Select
              label="저장한 여행 불러오기"
              value={currentTrip}
              options={[
                { value: "", label: "현재 목록" },
                ...trips.map((t) => ({ value: t.id, label: t.name })),
              ]}
              onChange={(id) => {
                const t = trips.find((t) => t.id === id);
                if (!t) return;
                setCurrentTrip(id);
                setTripName(t.name);
                setSettings(t.settings);
                setChecked(t.checked);
                setRemoved(t.removed);
                setCustom(t.custom);
                setMembersText(t.members);
                setAssignees(t.assignees);
                setPersonFilter("all");
                setGroupFilter("all");
                setStatusFilter("all");
                setMessage(
                  "저장한 여행을 불러왔어요. 변경 후 다시 저장하세요.",
                );
              }}
            />
          </div>
          <div className="ev-actions">
            <button
              type="button"
              className="tk-btn"
              disabled={
                !tripName.trim() || (!currentTrip && trips.length >= 30)
              }
              onClick={() => {
                const id = currentTrip || crypto.randomUUID();
                setTrips((old) => [
                  ...old.filter((t) => t.id !== id),
                  {
                    id,
                    name: tripName.trim(),
                    settings,
                    checked,
                    removed,
                    custom,
                    members: membersText,
                    assignees,
                  },
                ]);
                setCurrentTrip(id);
                setMessage("여행을 저장했어요.");
              }}
            >
              현재 여행 저장
            </button>
            <button
              type="button"
              className="tk-btn ghost"
              onClick={() => {
                setCurrentTrip("");
                setTripName("");
                setChecked([]);
                setRemoved([]);
                setCustom([]);
                setAssignees({});
                setPersonFilter("all");
                setGroupFilter("all");
                setStatusFilter("all");
                setReveal({ index: 0 });
                setMessage("새 여행 목록을 준비했어요.");
              }}
            >
              새 여행
            </button>
            {currentTrip && (
              <button
                type="button"
                className="tk-btn ghost"
                onClick={() => {
                  setTrips((old) => old.filter((t) => t.id !== currentTrip));
                  setCurrentTrip("");
                  setMessage("저장한 여행을 지웠어요. 현재 목록은 유지됩니다.");
                }}
              >
                저장한 여행 삭제
              </button>
            )}
          </div>
        </div>
      </details>
      {message && (
        <p className="tk-note" role="status">
          {message}
        </p>
      )}
    </section>
  );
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
    if (!front.trim() || !back) {
      incomplete++;
      continue;
    }
    const key = JSON.stringify([front.trim(), back]);
    unique.set(key, { key, front: front.trim(), back });
  }
  return {
    cards: [...unique.values()].slice(0, 500),
    incomplete,
    malformed: parsed.malformed,
  };
}

function shuffle<T>(items: T[]) {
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
  const [schedule, setSchedule] = useLocal<
    Record<string, { due: number; streak: number }>
  >("flashcard-schedule", {});
  const [language, setLanguage] = useLocal("flashcard-language", "en-US");
  const [audioMessage, setAudioMessage] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const due = cardsDue(source, schedule, now);
  function speak(text: string) {
    if (!("speechSynthesis" in window)) {
      setAudioMessage("이 브라우저에서 음성을 지원하지 않아요.");
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 0.85;
    utterance.onerror = () =>
      setAudioMessage(
        "해당 언어의 음성을 사용할 수 없어요. 기기의 음성 설정을 확인하세요.",
      );
    speechSynthesis.speak(utterance);
  }
  useEffect(
    () => () => {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    },
    [],
  );
  const { cards, incomplete, malformed } = useMemo(
    () => parseCards(source),
    [source],
  );
  const wrongCards = cards.filter((card) => wrong.includes(card.key));
  const current = round[index];
  const planned = cards
    .filter((c) => schedule[c.key])
    .sort((a, b) => schedule[a.key].due - schedule[b.key].due);

  function start(items: Card[], random = false) {
    setRound(random ? shuffle(items) : items);
    setIndex(0);
    setScore(0);
    setRevealed(false);
  }

  function answer(known: boolean) {
    if (!current || !revealed) return;
    if (known) setScore((previous) => previous + 1);
    setWrong((previous) =>
      known
        ? previous.filter((key) => key !== current.key)
        : [...new Set([...previous, current.key])],
    );
    setSchedule((old) => {
      const streak = known ? (old[current.key]?.streak || 0) + 1 : 0;
      const days = [1, 3, 7, 14, 30][Math.min(streak - 1, 4)] || 1;
      return {
        ...old,
        [current.key]: {
          due: Date.now() + (known ? days * 86400000 : 10 * 60000),
          streak,
        },
      };
    });
    setRevealed(false);
    setIndex((previous) => previous + 1);
  }

  useEffect(() => {
    if (!current) return;
    function keyDown(event: KeyboardEvent) {
      if (
        event.repeat ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, button, select, a"))
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        setRevealed((previous) => !previous);
      }
    }
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [current]);

  return (
    <section className="tk-panel ev-stack">
      <PhotoReader
        label="단어장 사진에서 단어·뜻 읽기"
        onRead={(r) => {
          const rows = tableFromWords(r.words)
            .map((row) => row.filter(Boolean))
            .filter((row) => row.length >= 2);
          setSource(
            rows.length
              ? rows
                  .map((row) => row[0] + "\t" + row.slice(1).join(" "))
                  .join("\n")
              : r.text.replace(/ {2,}/g, "\t"),
          );
          setRound([]);
        }}
      />
      <p className="tk-note">
        사진을 읽은 뒤 단어와 뜻 사이를 탭·쉼표·세로줄로 구분해 주세요.
      </p>
      <TextArea
        label="단어와 뜻"
        value={source}
        onChange={(value) => {
          setSource(value);
          setRound([]);
        }}
        placeholder="apple | 사과"
      />
      <p className="ev-muted">
        카드 {cards.length}개 · 다시 볼 카드 {wrongCards.length}개
        {incomplete ? " · 뜻을 입력할 줄 " + incomplete + "개" : ""}
      </p>
      {malformed && <p className="tk-warn">따옴표 형식을 확인하세요.</p>}
      <div className="ev-actions">
        <button
          className="tk-btn ghost"
          disabled={!due.length}
          onClick={() => start(due)}
        >
          지금 복습할 카드 ({due.length})
        </button>
      </div>
      <p className="tk-note">
        틀린 카드는 10분 뒤, 맞힌 카드는 1·3·7·14·30일 간격으로 다시 표시합니다.
        날짜는 이 브라우저에 저장되며 알림을 보내지는 않습니다.
      </p>
      <div className="ev-actions">
        <button
          className="tk-btn"
          type="button"
          disabled={!cards.length || malformed}
          onClick={() => start(cards)}
        >
          순서대로 시작
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          disabled={!cards.length || malformed}
          onClick={() => start(cards, true)}
        >
          섞어서 시작
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          disabled={!wrongCards.length || malformed}
          onClick={() => start(wrongCards)}
        >
          틀린 카드 다시 보기
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          onClick={() => {
            setSource(flashcardExample);
            setRound([]);
          }}
        >
          예시 넣기
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          disabled={!cards.length || malformed}
          onClick={() =>
            downloadFile(
              cards
                .map((card) =>
                  [card.front, card.back]
                    .map((value) => '"' + value.replace(/"/g, '""') + '"')
                    .join("\t"),
                )
                .join("\n"),
              "trendkit-단어장.tsv",
              "text/tab-separated-values;charset=utf-8",
            )
          }
        >
          단어장 TSV 저장
        </button>
      </div>
      <Select
        label="발음 언어"
        value={language}
        onChange={setLanguage}
        options={[
          { value: "en-US", label: "영어 (미국)" },
          { value: "en-GB", label: "영어 (영국)" },
          { value: "ko-KR", label: "한국어" },
          { value: "ja-JP", label: "일본어" },
          { value: "zh-CN", label: "중국어" },
          { value: "fr-FR", label: "프랑스어" },
          { value: "de-DE", label: "독일어" },
          { value: "es-ES", label: "스페인어" },
        ]}
      />
      <p role="status">{audioMessage}</p>
      <label className="ev-check">
        <input
          type="checkbox"
          checked={reverse}
          onChange={(event) => {
            setReverse(event.target.checked);
            setRevealed(false);
          }}
        />
        뜻을 먼저 보기
      </label>
      {!!planned.length && (
        <details>
          <summary>다음 복습 날짜 보기</summary>
          <ul
            className="tk-scroll-list"
            tabIndex={0}
            aria-label="다음 복습 날짜 목록"
          >
            {planned.map((c) => (
              <li key={c.key}>
                {c.front} ·{" "}
                {new Date(schedule[c.key].due).toLocaleString("ko-KR")}
              </li>
            ))}
          </ul>
        </details>
      )}
      {current ? (
        <>
          <button
            type="button"
            className="ev-box ev-flip"
            aria-pressed={revealed}
            onClick={() => setRevealed(!revealed)}
          >
            <span>
              {index + 1} / {round.length} · {revealed ? "정답" : "문제"}
            </span>
            <strong>
              {revealed !== reverse ? current.back : current.front}
            </strong>
            <span className="ev-muted">눌러서 뒤집기</span>
          </button>
          <div className="ev-actions">
            <button
              className="tk-btn ghost"
              onClick={() => speak(current.front)}
            >
              단어 발음 듣기
            </button>
            <button
              className="tk-btn"
              type="button"
              disabled={!revealed}
              onClick={() => answer(true)}
            >
              맞혔어요
            </button>
            <button
              className="tk-btn ghost"
              type="button"
              disabled={!revealed}
              onClick={() => answer(false)}
            >
              다시 볼래요
            </button>
          </div>
        </>
      ) : (
        round.length > 0 && (
          <p className="ev-box" role="status">
            복습 완료 · {round.length}개 중 {score}개 맞혔어요.
          </p>
        )
      )}
    </section>
  );
}

function cardsDue(
  source: string,
  schedule: Record<string, { due: number; streak: number }>,
  now: number,
) {
  return parseCards(source).cards.filter(
    (card) => schedule[card.key] && schedule[card.key].due <= now,
  );
}
