"use client";

import { useRef, useState, type PointerEvent } from "react";
import { sendToTool } from "@/lib/tool-handoff";
import { trackTool } from "@/lib/tool-activity";
import { downloadFile } from "./shared";

type Point = [number, number];
type Stroke = { points: Point[]; color: string; width: number };
const W = 700, H = 280;

export default function SignatureTool() {
  const [strokes, setStrokes] = useState<Stroke[]>([]), [redo, setRedo] = useState<Stroke[]>([]), [current, setCurrent] = useState<Stroke | null>(null);
  const [width, setWidth] = useState(3), [color, setColor] = useState("#171717"), [white, setWhite] = useState(false), [crop, setCrop] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const active = useRef<Stroke | null>(null), pointer = useRef<number | null>(null);
  const point = (event: PointerEvent<SVGSVGElement>): Point => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return [Math.max(0, Math.min(W, (event.clientX - bounds.left) * W / bounds.width)), Math.max(0, Math.min(H, (event.clientY - bounds.top) * H / bounds.height))];
  };
  function down(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (strokes.length >= 300) { setError("300획까지 그릴 수 있어요. 필요 없는 획을 되돌려주세요."); return; }
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); pointer.current = event.pointerId;
    active.current = { points: [point(event)], color, width }; setCurrent(active.current); setError("");
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== event.pointerId || !active.current) return;
    if (active.current.points.length >= 5_000) return;
    const next = point(event), last = active.current.points.at(-1)!;
    if (Math.hypot(next[0] - last[0], next[1] - last[1]) < .6) return;
    active.current = { ...active.current, points: [...active.current.points, next] }; setCurrent(active.current);
  }
  function up(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== event.pointerId) return;
    if (active.current) { const completed = active.current; setStrokes(value => [...value, completed]); setRedo([]); }
    active.current = null; pointer.current = null; setCurrent(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  async function blob() {
    if (!strokes.length) throw new Error("서명을 먼저 그려주세요.");
    let left = 0, top = 0, right = W, bottom = H;
    if (crop) {
      let minX = W, minY = H, maxX = 0, maxY = 0, thickest = 0;
      for (const stroke of strokes) {
        thickest = Math.max(thickest, stroke.width);
        for (const [x, y] of stroke.points) {
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
      }
      const padding = 16 + thickest;
      left = Math.max(0, Math.floor(minX - padding)); top = Math.max(0, Math.floor(minY - padding));
      right = Math.min(W, Math.ceil(maxX + padding)); bottom = Math.min(H, Math.ceil(maxY + padding));
    }
    const canvas = document.createElement("canvas"), scale = 2;
    canvas.width = Math.max(1, right - left) * scale; canvas.height = Math.max(1, bottom - top) * scale;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("서명을 저장할 작업 공간을 만들지 못했어요.");
    if (white) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.scale(scale, scale); ctx.translate(-left, -top); ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const stroke of strokes) {
      ctx.strokeStyle = ctx.fillStyle = stroke.color; ctx.lineWidth = stroke.width;
      if (stroke.points.length === 1) { ctx.beginPath(); ctx.arc(...stroke.points[0], stroke.width / 2, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.beginPath(); stroke.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    }
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("이미지를 만들지 못했어요.")), "image/png"));
  }
  async function finish(send: boolean) {
    setBusy(true); setError("");
    try {
      const image = await blob(); trackTool("complete", "signature");
      if (send) await sendToTool({ target: "image-converter", kind: "image", blob: image, name: "signature.png" });
      else downloadFile(image, "signature.png", "image/png");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="tk-panel quick-panel">
    <div className="ev-actions"><label className="tk-field"><span>선 굵기 {width}</span><input type="range" min="1" max="10" step=".5" value={width} onChange={e => setWidth(Number(e.target.value))} /></label>
      <label className="tk-field"><span>서명 색</span><input type="color" value={color} onChange={e => setColor(e.target.value)} /></label></div>
    <div className={"quick-signature" + (white ? " white" : "")}>
      {!strokes.length && !current && <span className="quick-signature-hint" aria-hidden="true">여기에 손가락이나 마우스로 서명하세요</span>}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="서명 그리는 영역" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {[...strokes, ...(current ? [current] : [])].map((s, i) => s.points.length === 1 ? <circle key={i} cx={s.points[0][0]} cy={s.points[0][1]} r={s.width / 2} fill={s.color} />
          : <path key={i} d={s.points.map(([x, y], n) => `${n ? "L" : "M"}${x} ${y}`).join(" ")} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
    </div>
    <div className="ev-actions"><button type="button" className="tk-btn ghost" disabled={!strokes.length || !!current} onClick={() => { setRedo([...redo, strokes.at(-1)!]); setStrokes(strokes.slice(0, -1)); }}>한 획 되돌리기</button>
      <button type="button" className="tk-btn ghost" disabled={!redo.length || !!current} onClick={() => { setStrokes([...strokes, redo.at(-1)!]); setRedo(redo.slice(0, -1)); }}>다시 그리기</button>
      <button type="button" className="tk-btn ghost" disabled={!!current || !strokes.length} onClick={() => { setStrokes([]); setRedo([]); }}>전체 지우기</button></div>
    <div className="quick-options"><label className="quick-check"><input type="checkbox" checked={white} onChange={e => setWhite(e.target.checked)} />흰색 배경으로 저장</label>
      <label className="quick-check"><input type="checkbox" checked={crop} onChange={e => setCrop(e.target.checked)} />서명 바깥 여백 자르기</label></div>
    <div className="ev-actions"><button type="button" className="tk-btn" disabled={!strokes.length || !!current || busy} onClick={() => void finish(false)}>{busy ? "이미지 만드는 중…" : "서명 PNG 저장"}</button>
      <button type="button" className="tk-btn ghost" disabled={!strokes.length || !!current || busy} onClick={() => void finish(true)}>이미지 변환·압축으로 보내기</button></div>
    {error && <p role="alert" className="tk-warn">{error}</p>}
    <p className="tk-note">격자 무늬는 투명 배경을 뜻하며 저장 파일에는 들어가지 않습니다. 서명은 서버에 전송하거나 자동 보관하지 않습니다.</p>
  </div>;
}
