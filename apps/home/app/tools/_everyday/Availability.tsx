"use client";
import { useEffect, useRef, useState } from "react";
import { CollectionView } from "../_components/Workspace";
import { calendar, validDate } from "@/lib/everyday/exports";
import { CopyButton, downloadFile, Select, TextInput } from "./shared";
type Room = {
  code: string;
  title: string;
  options: string[];
  chosen: string | null;
  closed: boolean;
  manager: boolean;
  expiresAt: string;
  votes: { name: string; slots: string[]; mine: boolean }[];
};
function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function label(s: string) {
  return s.replace("T", " ") + " (한국 시간)";
}
export default function Availability() {
  const [roomId, setRoomId] = useState(""),
    [room, setRoom] = useState<Room | null>(null),
    [title, setTitle] = useState(""),
    [dates, setDates] = useState<string[]>([]),
    [date, setDate] = useState(""),
    [from, setFrom] = useState("9"),
    [to, setTo] = useState("18"),
    [step, setStep] = useState("60"),
    [name, setName] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [chosen, setChosen] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [actor, setActor] = useState("");
  const createToken = useRef("");
  const working = useRef(false);
  const hydrated = useRef(false);
  useEffect(() => {
    const id = new URLSearchParams(location.hash.slice(1)).get("room");
    if (id && /^[a-f0-9]{20}$/.test(id)) setRoomId(id);
    try {
      createToken.current =
        sessionStorage.getItem("tk-meeting-create") || token();
      sessionStorage.setItem("tk-meeting-create", createToken.current);
    } catch {
      createToken.current = token();
    }
  }, []);
  async function request(body: object) {
    const response = await fetch("/api/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok)
      throw new Error(data.error || "일정을 불러오지 못했어요.");
    return data as Room;
  }
  useEffect(() => {
    if (!roomId) return;
    let person = "";
    try {
      person = localStorage.getItem("tk-meeting-person:" + roomId) || token();
      localStorage.setItem("tk-meeting-person:" + roomId, person);
    } catch {
      person = token();
      setMessage(
        "브라우저 저장이 차단되어 새로고침하면 내 응답을 수정할 수 없어요.",
      );
    }
    setActor(person);
    hydrated.current = false;
    setRoom(null);
    let active = true;
    async function load() {
      if (working.current) return;
      try {
        const data = await request({
          operation: "read",
          code: roomId,
          token: person,
        });
        if (!active || working.current) return;
        setRoom(data);
        if (!hydrated.current) {
          const mine = data.votes.find((v) => v.mine);
          if (mine) {
            setName(mine.name);
            setSelected(mine.slots);
          } else {
            setSelected([]);
            setName("");
          }
          setChosen(data.chosen || "");
          hydrated.current = true;
        }
      } catch (e) {
        if (active) setMessage((e as Error).message);
      }
    }
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [roomId]);
  async function act(operation: string, extra: object = {}) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await request({
        operation,
        code: roomId,
        token: actor,
        ...extra,
      });
      setRoom(result);
      setMessage(
        operation === "vote"
          ? "가능한 시간을 저장했어요."
          : operation === "withdraw"
            ? "내 응답을 취소했어요."
            : "일정 상태를 바꿨어요.",
      );
      if (operation === "withdraw") setSelected([]);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  async function create() {
    if (working.current) return;
    const options = dates.flatMap((d) => {
      const slots: string[] = [];
      for (let m = +from * 60; m < +to * 60; m += +step)
        slots.push(
          d +
            "T" +
            String(Math.floor(m / 60)).padStart(2, "0") +
            ":" +
            String(m % 60).padStart(2, "0"),
        );
      return slots;
    });
    if (
      !title.trim() ||
      !dates.length ||
      +to <= +from ||
      options.length > 336
    ) {
      setMessage("일정 이름·날짜와 시간 범위를 확인하세요.");
      return;
    }
    working.current = true;
    setBusy(true);
    try {
      const result = await request({
        operation: "create",
        token: createToken.current,
        title: title.trim(),
        options,
      });
      setRoom(result);
      location.hash = "room=" + result.code;
      setRoomId(result.code);
      createToken.current = token();
      try {
        sessionStorage.setItem("tk-meeting-create", createToken.current);
      } catch {}
      setMessage("링크를 복사해 참여자에게 보내세요.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  const counts = (s: string) =>
    room?.votes.filter((v) => v.slots.includes(s)).length || 0;
  const common =
    room?.options.filter(
      (s) => room.votes.length > 0 && counts(s) === room.votes.length,
    ) || [];
  const best =
    room?.options
      .slice()
      .sort((a, b) => counts(b) - counts(a) || a.localeCompare(b))
      .slice(0, 5) || [];
  function exportSlot(s: string) {
    if (!room) return;
    const index = room.options.indexOf(s);
    const sameDay = room.options[index + 1]?.slice(0, 10) === s.slice(0, 10);
    const interval = sameDay
      ? (+new Date(room.options[index + 1] + ":00+09:00") -
          +new Date(s + ":00+09:00")) /
        60000
      : room.options.some((o) => o.endsWith(":30"))
        ? 30
        : 60;
    const end = new Date(
      +new Date(s + ":00+09:00") + interval * 60000 + 9 * 3600000,
    )
      .toISOString()
      .slice(0, 16);
    downloadFile(
      calendar({
        title: room.title,
        start: s,
        end,
        allDay: false,
        location: "",
        description: "TrendKit에서 정한 약속",
      }),
      "trendkit-약속.ics",
      "text/calendar;charset=utf-8",
    );
  }
  return (
    <section className="tk-panel ev-stack">
      {!roomId ? (
        <>
          <TextInput
            label="어떤 약속인가요?"
            value={title}
            onChange={setTitle}
            maxLength={80}
          />
          <div className="ev-actions">
            <TextInput
              label="후보 날짜 (최대 7일)"
              type="date"
              value={date}
              onChange={setDate}
            />
            <button
              className="tk-btn ghost"
              disabled={
                !validDate(date) || dates.length >= 7 || dates.includes(date)
              }
              onClick={() => {
                setDates((d) => [...d, date].sort());
                setDate("");
              }}
            >
              날짜 추가
            </button>
          </div>
          <div className="ev-dates">
            {dates.map((d) => (
              <button
                className="tk-btn ghost"
                key={d}
                onClick={() => setDates((old) => old.filter((v) => v !== d))}
                aria-label={d + " 빼기"}
              >
                {d} ×
              </button>
            ))}
          </div>
          <div className="tk-row">
            <Select
              label="시작 시각 (한국 시간)"
              value={from}
              onChange={setFrom}
              options={Array.from({ length: 24 }, (_, i) => ({
                value: String(i),
                label: i + "시",
              }))}
            />
            <Select
              label="종료 시각"
              value={to}
              onChange={setTo}
              options={Array.from({ length: 24 }, (_, i) => ({
                value: String(i + 1),
                label: i + 1 + "시",
              }))}
            />
            <Select
              label="시간 칸 크기"
              value={step}
              onChange={setStep}
              options={[
                { value: "60", label: "1시간" },
                { value: "30", label: "30분" },
              ]}
            />
          </div>
          <button
            className="tk-btn"
            disabled={busy || !title.trim() || !dates.length}
            onClick={create}
          >
            공유 일정 만들기
          </button>
          <p className="tk-note">
            후보는 만들고 나면 변경하지 않습니다. 링크를 가진 사람이 참여자
            이름과 시간을 볼 수 있어요. 최대 100명, 생성 후 30일 동안 이용할 수
            있습니다.
          </p>
        </>
      ) : room ? (
        <>
          <h2>{room.title}</h2>
          <CopyButton
            label="참여 링크 복사"
            text={
              typeof window !== "undefined"
                ? location.origin + "/tools/availability#room=" + room.code
                : ""
            }
          />
          <p>
            {room.votes.length}명 응답 ·{" "}
            {new Date(room.expiresAt).toLocaleDateString("ko-KR")}까지 이용
          </p>
          {room.chosen && (
            <div className="ev-box">
              <h3>확정된 약속 · {label(room.chosen)}</h3>
              <button
                className="tk-btn"
                onClick={() => exportSlot(room.chosen!)}
              >
                캘린더 저장
              </button>
            </div>
          )}
          <div className="ev-box ev-stack">
            <TextInput
              label="내 이름·별명"
              value={name}
              onChange={setName}
              maxLength={40}
            />
            <p>가능한 시작 시간을 모두 누르세요. 선택 {selected.length}개</p>
            <div className="ev-actions">
              <button
                className="tk-btn ghost"
                disabled={room.closed}
                onClick={() => setSelected([...room.options])}
              >
                전체 선택
              </button>
              <button
                className="tk-btn ghost"
                disabled={room.closed}
                onClick={() => setSelected([])}
              >
                선택 해제
              </button>
            </div>
            <div
              className="ev-stack tk-time-options"
              role="region"
              aria-label="날짜별 가능한 시간"
              tabIndex={0}
            >
              {[...new Set(room.options.map((s) => s.slice(0, 10)))].map(
                (day, dayIndex) => (
                  <details
                    className="tk-disclosure"
                    key={day}
                    open={dayIndex === 0}
                  >
                    <summary>
                      {day} · 선택{" "}
                      {selected.filter((s) => s.startsWith(day)).length}개
                    </summary>
                    <div className="ev-slot-grid">
                      {room.options
                        .filter((s) => s.startsWith(day))
                        .map((s) => (
                          <button
                            className={
                              "ev-slot" + (common.includes(s) ? " all" : "")
                            }
                            key={s}
                            disabled={room.closed}
                            aria-pressed={selected.includes(s)}
                            onClick={() =>
                              setSelected((old) =>
                                old.includes(s)
                                  ? old.filter((v) => v !== s)
                                  : [...old, s],
                              )
                            }
                          >
                            {s.slice(11)} · {counts(s)}/{room.votes.length}명
                          </button>
                        ))}
                    </div>
                  </details>
                ),
              )}
            </div>
            <div className="ev-actions">
              <button
                className="tk-btn"
                disabled={busy || room.closed || !actor || !name.trim()}
                onClick={() =>
                  act("vote", { name: name.trim(), slots: selected })
                }
              >
                내 가능한 시간 저장
              </button>
              {room.votes.some((v) => v.mine) && (
                <button
                  className="tk-btn ghost"
                  disabled={busy || room.closed}
                  onClick={() => act("withdraw")}
                >
                  내 응답 취소
                </button>
              )}
            </div>
          </div>
          <div className="ev-box">
            <h3>모두 가능한 시간 {common.length}개</h3>
            <p className="tk-scroll-list">
              {common.length
                ? common.map(label).join(" · ")
                : room.votes.length
                  ? "모두 가능한 시간은 아직 없어요."
                  : "첫 응답을 기다리고 있어요."}
            </p>
            {room.votes.length > 0 && !common.length && (
              <p>
                많이 겹치는 시간:{" "}
                {best.map((s) => label(s) + " " + counts(s) + "명").join(" · ")}
              </p>
            )}
          </div>
          <details className="tk-disclosure">
            <summary>참여자별 응답 보기</summary>
            <div className="ev-stack">
              <CollectionView
                items={room.votes}
                label="참여자 응답"
                pageSize={8}
                getText={(vote) => vote.name}
              >
                {(votes) => (
                  <ul className="ev-list">
                    {votes.map((v, i) => (
                      <li key={i}>
                        <details className="tk-disclosure">
                          <summary>
                            {v.name}
                            {v.mine ? " (나)" : ""} · 가능한 시간{" "}
                            {v.slots.length}개
                          </summary>
                          <p className="tk-scroll-list">
                            {v.slots.length
                              ? v.slots.slice().sort().map(label).join(", ")
                              : "가능한 시간 없음"}
                          </p>
                        </details>
                      </li>
                    ))}
                  </ul>
                )}
              </CollectionView>
            </div>
          </details>
          {room.manager && (
            <div className="ev-box ev-stack">
              <h3>주최자</h3>
              {room.closed ? (
                <button
                  className="tk-btn ghost"
                  disabled={busy}
                  onClick={() => act("reopen")}
                >
                  다시 응답 받기
                </button>
              ) : (
                <>
                  <Select
                    label="확정할 시간"
                    value={chosen}
                    onChange={setChosen}
                    options={[
                      { value: "", label: "시간을 고르세요" },
                      ...room.options.map((s) => ({
                        value: s,
                        label: label(s) + " · " + counts(s) + "명 가능",
                      })),
                    ]}
                  />
                  <button
                    className="tk-btn"
                    disabled={busy || !chosen}
                    onClick={() => act("finalize", { chosen })}
                  >
                    이 시간으로 확정
                  </button>
                </>
              )}
            </div>
          )}
          <p className="tk-note">
            5초마다 새 응답을 확인합니다. 같은 브라우저에서 내 응답을 수정할 수
            있어요. 주최자는 일정을 만든 브라우저에서 확정할 수 있습니다.
          </p>
        </>
      ) : (
        <p>공유 일정 읽는 중…</p>
      )}
      <p role="status" className="tk-warn">
        {message}
      </p>
    </section>
  );
}
