"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { queueSecret, queueToken, type QueueOperation, type QueueRoom, type QueueStatus } from "@/lib/everyday/queue";
import { loadQrCode, makeQrCode, qrSvg } from "@/lib/qr-code";
import { CopyButton, downloadFile, Result, TextInput, useLocal } from "./shared";
import { CollectionView } from "../_components/Workspace";

export type QueueMode = "join" | "operator" | "board";
const roomPath = (code: string, mode: QueueMode) => "/tools/queue-display/" + code + "/" + mode;

class QueueError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
type RequestBody = { operation: QueueOperation; code?: string; token?: string; name?: string; expected?: number; session?: number; joinId?: string };

async function requestQueue<T extends QueueRoom>(body: RequestBody, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/queue", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    signal, cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new QueueError(data.error || "대기표 서버에 연결하지 못했어요.", response.status);
  return data as T;
}

export function QueueCreate() {
  const [name, setName] = useState("");
  const [rooms, setRooms] = useLocal<QueueRoom[]>("queue-rooms", []);
  const [created, setCreated] = useState<{ room: QueueRoom; key: string } | null>(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef<{ name: string; token: string } | null>(null);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || loading) return;
    if (!pending.current || pending.current.name !== name.trim()) pending.current = { name: name.trim(), token: queueToken() };
    const { name: roomName, token } = pending.current;
    setLoading(true); setStatus("");
    try {
      const room = await requestQueue<QueueRoom>({ operation: "create", name: roomName, token });
      setRooms((previous) => [room, ...previous.filter((item) => item.code !== room.code)].slice(0, 20));
      setCreated({ room, key: token });
      pending.current = null;
    } catch (error) { setStatus(error instanceof Error ? error.message : "대기실을 만들지 못했어요."); }
    finally { setLoading(false); }
  }
  return <section className="tk-panel ev-stack">
    <form onSubmit={create} className="ev-inline-add">
      <TextInput label="대기실 이름" value={name} onChange={setName} maxLength={64} placeholder="예: 토요일 플리마켓 입장" />
      <button className="tk-btn" disabled={loading || !name.trim()}>{loading ? "만드는 중…" : "대기실 만들기"}</button>
    </form>
    {status && <p role="alert" className="tk-warn">{status}</p>}
    {created && <div className="ev-box ev-stack">
      <h2>{created.room.name} 대기실이 열렸어요</h2>
      <p>다른 기기에서 관리하려면 관리자 코드를 복사해 안전한 곳에 보관하세요. 이 화면에서만 코드를 다시 복사할 수 있습니다.</p>
      <div className="ev-actions"><CopyButton text={created.key} label="관리자 코드 복사" />
        <Link className="tk-btn" href={roomPath(created.room.code, "operator")}>관리 화면 열기</Link></div>
    </div>}
    {rooms.length > 0 && <div className="ev-stack"><h2>이 브라우저에서 만든 대기실</h2>
      <CollectionView items={rooms} label="내 대기실" pageSize={8} getText={room=>room.name}>{pageRooms=><ul className="ev-list">{pageRooms.map((room) => <li className="ev-box ev-actions" key={room.code}>
        <strong>{room.name}</strong>
        <Link href={roomPath(room.code, "operator")}>관리</Link>
        <Link href={roomPath(room.code, "join")}>손님 접수</Link>
        <Link href={roomPath(room.code, "board")}>번호판</Link>
      </li>)}</ul>}</CollectionView></div>}
  </section>;
}

function RoomLinks({ code, name }: { code: string; name: string }) {
  const [origin, setOrigin] = useState("");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState(false);
  const guest = origin + roomPath(code, "join");
  const board = origin + roomPath(code, "board");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    if (!origin) return;
    let mounted = true;
    void loadQrCode().then(() => {
      if (!mounted) return;
      const frame = makeQrCode(guest);
      if (frame) setSvg(qrSvg(frame));
    }).catch(() => { if (mounted) setError(true); });
    return () => { mounted = false; };
  }, [guest, origin]);

  return <div className="ev-box ev-stack">
    <div className="ev-print ev-stack"><h2>{name} · 대기 접수</h2>
      {svg && <img width="168" height="168" alt="손님용 대기 등록 QR 코드" src={"data:image/svg+xml," + encodeURIComponent(svg)} />}
      <p className="ev-muted">QR을 찍고 대기 등록을 눌러주세요.</p><p className="ev-muted">{guest}</p>
    </div>
    {error && <p className="tk-note">QR을 준비하지 못했어요. 고객 링크는 복사할 수 있습니다.</p>}
    <div className="ev-actions">
      <CopyButton text={origin ? guest : ""} label="손님 링크 복사" />
      <CopyButton text={origin ? board : ""} label="번호판 링크 복사" />
      <a className="tk-btn ghost" href={roomPath(code, "board")} target="_blank" rel="noopener">번호판 열기 ↗</a>
      <button className="tk-btn ghost" type="button" disabled={!svg} onClick={() => downloadFile(svg, "trendkit-대기표-" + code + ".svg", "image/svg+xml")}>QR 저장</button>
      <button className="tk-btn ghost" type="button" disabled={!origin} onClick={() => window.print()}>QR 안내문 인쇄</button>
    </div>
  </div>;
}

function savedVisitor(code: string) {
  const key = "trendkit:queue:visitor:" + code;
  const fresh = queueToken();
  try {
    const saved = localStorage.getItem(key);
    if (saved && queueSecret.test(saved)) return saved;
    localStorage.setItem(key, fresh);
  } catch { /* The ticket remains usable while the current page is open. */ }
  return fresh;
}

const ticketLabels = {
  waiting: "대기 중", called: "지금 입장해 주세요", admitted: "입장 완료", cancelled: "대기 취소됨", skipped: "호출이 지나갔어요",
};

export function QueueRoomScreen({ code, mode }: { code: string; mode: QueueMode }) {
  const [guestToken, setGuestToken] = useState<string>();
  const [state, setState] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(true);
  const [connectionMessage, setConnectionMessage] = useState("");
  const [locked, setLocked] = useState(false);
  const [terminal, setTerminal] = useState(false);
  const [credential, setCredential] = useState("");
  const [sound, setSound] = useState(false);
  const joinRequest = useRef<{ id: string; session: number } | null>(null);
  const lastCall = useRef<number | null>(null);
  const running = useRef(false);

  useEffect(() => { if (mode === "join") setGuestToken(savedVisitor(code)); }, [code, mode]);
  const apply = useCallback((next: QueueStatus) => {
    setState((previous) => previous && previous.revision > next.revision ? previous : next);
    setConnected(true);
    setConnectionMessage("");
  }, []);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (mode === "join" && !guestToken) return;
    try {
      const info = await requestQueue<QueueStatus>({ operation: mode === "operator" ? "operator" : "status", code, token: guestToken }, signal);
      if (signal?.aborted) return;
      setLocked(false); apply(info);
    } catch (error) {
      if (signal?.aborted) return;
      if (error instanceof QueueError && error.status === 403 && mode === "operator") {
        setLocked(true);
        return;
      }
      if (error instanceof QueueError && error.status === 404) setTerminal(true);
      setConnected(false);
      setConnectionMessage(error instanceof Error ? error.message : "연결이 잠시 끊어졌어요.");
    }
  }, [apply, code, guestToken, mode]);

  useEffect(() => {
    if (locked || terminal) return;
    let stopped = false;
    let timer: number;
    const controller = new AbortController();
    async function tick() {
      if (stopped) return;
      if (!document.hidden && !running.current) await refresh(controller.signal);
      if (!stopped) timer = window.setTimeout(tick, document.hidden ? 10_000 : 3_000);
    }
    function resume() {
      if (!document.hidden && !running.current) { window.clearTimeout(timer); void tick(); }
    }
    void tick();
    document.addEventListener("visibilitychange", resume);
    return () => {
      stopped = true; controller.abort(); window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [locked, refresh, terminal]);

  useEffect(() => {
    if (state === null) return;
    const previous = lastCall.current;
    lastCall.current = state.callSerial;
    const forMe = mode === "board" || (mode === "join" && state.ticket?.number === state.called);
    if (sound && previous !== null && state.called !== null && state.callSerial > previous && forMe && "speechSynthesis" in window) {
      const announcement = new SpeechSynthesisUtterance(state.called + "번 손님 입장해 주세요");
      announcement.lang = "ko-KR";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(announcement);
    }
  }, [mode, sound, state]);

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!queueSecret.test(credential.trim()) || running.current) return;
    running.current = true; setLoading(true); setMessage("");
    try {
      apply(await requestQueue<QueueStatus>({ operation: "operator", token: credential.trim(), code }));
      setLocked(false); setCredential("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "관리자 코드를 확인해 주세요."); }
    finally { running.current = false; setLoading(false); }
  }

  async function action(operation: QueueOperation, expected?: number) {
    if (running.current || !state || !connected) return;
    running.current = true; setLoading(true); setMessage("");
    if (operation === "join" && joinRequest.current?.session !== state.session) {
      joinRequest.current = { id: crypto.randomUUID(), session: state.session };
    }
    try {
      const next = await requestQueue<QueueStatus>({ operation, code, token: guestToken, expected, session: state.session,
        joinId: operation === "join" ? joinRequest.current?.id : undefined });
      apply(next);
      if (operation === "join") joinRequest.current = null;
    } catch (error) {
      if (error instanceof QueueError && error.status < 500 && operation === "join") joinRequest.current = null;
      await refresh();
      setMessage(error instanceof Error ? error.message : "다시 시도해 주세요.");
    } finally { running.current = false; setLoading(false); }
  }

  const disabled = loading || !connected;
  const ticket = state?.ticket;
  const active = ticket?.status === "waiting" || ticket?.status === "called";
  const title = state?.name ?? (mode === "operator" ? "대기실 관리자" : "QR 현장 대기 번호판");

  return <main className="tk-wrap ev-stack">
    <h1 className="tk-title">{title}</h1>
    {(message || connectionMessage) && <p role="alert" className="tk-warn">{message || connectionMessage}</p>}
    {!connected && !terminal && <button className="tk-btn ghost" type="button" onClick={() => void refresh()}>새로고침</button>}
    {locked ? <form className="tk-panel ev-stack" onSubmit={unlock}>
      <h2>관리자 코드 입력</h2>
      <TextInput label="관리자 코드" type="password" value={credential} onChange={setCredential} maxLength={64} />
      <div className="ev-actions"><button className="tk-btn" disabled={loading || !queueSecret.test(credential.trim())}>관리 화면 열기</button></div>
    </form> : state ? <>
      {mode === "join" && <section className="tk-panel ev-stack">
        <div className="ev-queue-display" aria-live="polite">
          <strong>{ticket ? ticketLabels[ticket.status] : state.open ? "대기 등록 가능" : "접수 마감"}</strong>
          {ticket && <span className="ev-queue-number">{ticket.number}번</span>}
          {ticket?.status === "waiting" && <p>내 앞에 {ticket.ahead}팀</p>}
          {state.called !== null && <p className="ev-muted">지금 호출 · {state.called}번</p>}
        </div>
        <div className="ev-actions">
          {active && ticket && <button className="tk-btn ghost" type="button" disabled={disabled} onClick={() => {
            if (window.confirm(ticket.number + "번 대기를 취소할까요?")) void action("cancel", ticket.number);
          }}>대기 취소</button>}
          {!active && state.open && <button className="tk-btn" type="button" disabled={disabled} onClick={() => void action("join")}>{ticket ? "다시 등록" : "대기 등록"}</button>}
          <button className="tk-btn ghost" type="button" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? "호출 소리 끄기" : "호출 소리 켜기"}</button>
        </div>
        <p className="tk-note">이 화면을 열어두면 대기 순서가 자동으로 갱신됩니다.</p>
      </section>}
      {mode === "operator" && <>
        <section className="tk-panel ev-stack">
          <div className="tk-stats ev-queue-stats" aria-live="polite">
            <Result label="현재 호출" value={state.called === null ? "—" : state.called + "번"} />
            <Result label="다음 번호" value={state.next === null ? "—" : state.next + "번"} />
            <Result label="대기 중" value={state.waiting + "팀"} />
          </div>
          <div className="ev-actions">
            <button className="tk-btn" type="button" disabled={disabled || state.next === null || state.called !== null}
              onClick={() => void action("call", state.next!)}>다음 번호 호출</button>
            <button className="tk-btn ghost" type="button" disabled={disabled || state.called === null} onClick={() => void action("recall", state.called!)}>다시 호출</button>
            <button className="tk-btn ghost" type="button" disabled={disabled || state.called === null} onClick={() => void action("admit", state.called!)}>입장 완료</button>
            <button className="tk-btn ghost" type="button" disabled={disabled || state.called === null} onClick={() => void action("skip", state.called!)}>미응답 건너뛰기</button>
          </div>
          <div className="ev-actions">
            <span>{state.open ? "접수 중" : "접수 마감"}</span>
            <button className="tk-btn ghost" type="button" disabled={disabled}
              onClick={() => void action(state.open ? "close" : "open")}>{state.open ? "접수 마감" : "기존 번호로 접수 재개"}</button>
            {!state.open && state.called === null && state.waiting === 0 && <button className="tk-btn ghost" type="button" disabled={disabled} onClick={() => {
              if (window.confirm("이전 대기표를 정리하고 1번부터 다시 시작할까요?")) void action("restart", state.session);
            }}>1번부터 새로 시작</button>}
          </div>
        </section>
        <RoomLinks code={code} name={title} />
      </>}
      {mode === "board" && <>
        <section className="tk-panel ev-queue-display" aria-live="polite">
          <h2>{state.called === null ? state.open || state.waiting > 0 ? "다음 호출을 기다려 주세요" : "접수가 마감됐어요" : "입장해 주세요"}</h2>
          {state.called !== null && <span className="ev-queue-number" key={state.callSerial}>{state.called}번</span>}
          <p>대기 중 {state.waiting}팀</p>
        </section>
        <div className="ev-actions">
          <button className="tk-btn ghost" type="button" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? "호출 소리 끄기" : "호출 소리 켜기"}</button>
          <button className="tk-btn ghost" type="button" onClick={() => {
            const toggle = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
            void toggle?.catch(() => undefined);
          }}>전체 화면</button>
        </div>
      </>}
    </> : connected && <p role="status">대기실을 불러오는 중…</p>}
    <Link href="/tools/queue-display">QR 현장 대기 번호판</Link>
  </main>;
}
