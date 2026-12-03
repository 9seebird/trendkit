"use client";

import { useEffect, useId, useRef, useState } from "react";
import { canvasBlob, canvasFont } from "@/lib/everyday/canvas-text";
import { IMAGE_MARGIN, IMAGE_WIDTH, imageStyles, planResultImages, type ImagePage, type ResultSheet } from "@/lib/everyday/result-image";
import { LIBS, loadScript } from "@/lib/loadScript";
import { downloadFile } from "../_everyday/shared";

function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서 이미지를 만들지 못했어요.");
  return ctx;
}
async function renderPage(page: ImagePage, index: number, total: number) {
  const canvas = document.createElement("canvas"); canvas.width = IMAGE_WIDTH; canvas.height = page.height;
  const ctx = context(canvas);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#2563eb"; ctx.fillRect(IMAGE_MARGIN, 54, 64, 7);
  ctx.textBaseline = "top";
  for (const line of page.lines) {
    const s = imageStyles[line.role]; ctx.font = `${s.weight} ${s.size}px ${canvasFont}`; ctx.fillStyle = s.color;
    ctx.fillText(line.text, IMAGE_MARGIN, line.y);
  }
  ctx.strokeStyle = "#e2e8f0"; ctx.beginPath(); ctx.moveTo(IMAGE_MARGIN, page.height - 86); ctx.lineTo(IMAGE_WIDTH - IMAGE_MARGIN, page.height - 86); ctx.stroke();
  ctx.font = `500 22px ${canvasFont}`; ctx.fillStyle = "#64748b";
  ctx.fillText("TrendKit · trendkit.app", IMAGE_MARGIN, page.height - 59);
  ctx.textAlign = "right"; ctx.fillText(`${index + 1} / ${total}`, IMAGE_WIDTH - IMAGE_MARGIN, page.height - 59);
  const blob = await canvasBlob(canvas); canvas.width = canvas.height = 1;
  return blob;
}

export default function ResultImage({ sheet, filename, label = "결과 이미지 저장·공유" }: { sheet: ResultSheet; filename: string; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null), job = useRef(0), previewJob = useRef(0), url = useRef("");
  const headingId = useId();
  const [pages, setPages] = useState<ImagePage[]>([]), [page, setPage] = useState(0), [preview, setPreview] = useState("");
  const [file, setFile] = useState<File | null>(null), [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false), [zipBusy, setZipBusy] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState("");
  const fileName = (i: number, total: number) => `${filename}${total > 1 ? `-${String(i + 1).padStart(2, "0")}` : ""}.png`;
  function clearPreview() { if (url.current) URL.revokeObjectURL(url.current); url.current = ""; setPreview(""); setFile(null); setCanShare(false); }
  function close() { job.current++; previewJob.current++; dialog.current?.close(); clearPreview(); setPages([]); setBusy(false); setZipBusy(false); }
  useEffect(() => () => { job.current++; previewJob.current++; if (url.current) URL.revokeObjectURL(url.current); }, []);
  async function showPage(plan: ImagePage[], i: number, token: number) {
    const previewToken = ++previewJob.current;
    clearPreview(); setBusy(true); setPage(i); setError("");
    try {
      const blob = await renderPage(plan[i], i, plan.length);
      if (token !== job.current || previewToken !== previewJob.current) return;
      const image = new File([blob], fileName(i, plan.length), { type: "image/png" });
      url.current = URL.createObjectURL(blob); setPreview(url.current); setFile(image);
      setCanShare(typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [image] }));
    } catch (e) { if (token === job.current && previewToken === previewJob.current) setError((e as Error).message); }
    finally { if (token === job.current && previewToken === previewJob.current) setBusy(false); }
  }
  async function open() {
    const token = ++job.current;
    setError(""); setMessage(""); setPages([]); setBusy(true); dialog.current?.showModal();
    try {
      await document.fonts.ready;
      if (token !== job.current) return;
      const ctx = context(document.createElement("canvas"));
      const plan = planResultImages(sheet, (text, role) => { const s = imageStyles[role]; ctx.font = `${s.weight} ${s.size}px ${canvasFont}`; return ctx.measureText(text).width; });
      setPages(plan); await showPage(plan, 0, token);
    } catch (e) { if (token === job.current) { setBusy(false); setError((e as Error).message); } }
  }
  async function zip() {
    const token = job.current; setZipBusy(true); setError("");
    try {
      await loadScript(LIBS.jszip);
      if (!window.JSZip) throw new Error("ZIP 저장을 준비하지 못했어요. 각 장을 PNG로 저장해 주세요.");
      if (token !== job.current) return;
      const archive = new window.JSZip();
      for (let i = 0; i < pages.length; i++) {
        setMessage(`전체 이미지 준비 중… ${i + 1} / ${pages.length}`);
        const blob = await renderPage(pages[i], i, pages.length);
        if (token !== job.current) return;
        archive.file(fileName(i, pages.length), blob);
      }
      const blob = await archive.generateAsync({ type: "blob" });
      if (token !== job.current) return;
      downloadFile(blob, `${filename}.zip`, "application/zip"); setMessage(`${pages.length}장 전체를 ZIP으로 저장했어요.`);
    } catch (e) { if (token === job.current) setError((e as Error).message); }
    finally { if (token === job.current) setZipBusy(false); }
  }
  function share() {
    if (!file || !canShare) return;
    // Call directly from this click; awaiting image rendering first loses user activation.
    void navigator.share({ files: [file] }).then(() => setMessage("공유 창으로 이미지를 전달했어요.")).catch(e => {
      if (e instanceof Error && e.name === "AbortError") return;
      setError("공유 창을 열지 못했어요. PNG로 저장한 뒤 공유해 주세요.");
    });
  }
  return <>
    <button type="button" className="tk-btn ghost" onClick={() => void open()}>{label}</button>
    <dialog ref={dialog} className="tk-image-dialog" aria-labelledby={headingId} onCancel={e => { e.preventDefault(); close(); }}>
      <div className="tk-image-head"><div><h2 id={headingId}>이미지 저장·공유</h2><p className="tk-note">전체 결과를 담습니다. 긴 내용은 여러 장으로 나눕니다.</p></div><button type="button" className="tk-btn ghost" onClick={close}>닫기</button></div>
      <div className="tk-image-preview">{preview ? <img src={preview} alt={`${sheet.title} · ${page + 1}/${pages.length}장 미리보기`} /> : <p role="status">{busy ? "이미지를 만드는 중…" : "이미지를 표시하지 못했어요."}</p>}</div>
      <div className="tk-image-foot">
        {pages.length > 1 && <div className="ev-actions"><button type="button" className="tk-btn ghost" disabled={page === 0 || busy} onClick={() => void showPage(pages, page - 1, job.current)}>이전 이미지</button><span>{page + 1} / {pages.length}장</span><button type="button" className="tk-btn ghost" disabled={page === pages.length - 1 || busy} onClick={() => void showPage(pages, page + 1, job.current)}>다음 이미지</button></div>}
        <div className="ev-actions"><button type="button" className="tk-btn" disabled={!file || busy} onClick={() => file && downloadFile(file, file.name, "image/png")}>{pages.length > 1 ? "이 장 PNG 저장" : "PNG 저장"}</button>
          {canShare && <button type="button" className="tk-btn ghost" disabled={!file || busy} onClick={share}>이 이미지 공유</button>}
          {pages.length > 1 && <button type="button" className="tk-btn ghost" disabled={zipBusy || busy} onClick={() => void zip()}>{zipBusy ? "ZIP 준비 중…" : `전체 ${pages.length}장 ZIP 저장`}</button>}
        </div>
        {!canShare && <p className="tk-note">PNG로 저장한 뒤 메신저에서 공유할 수 있어요. 직접 공유는 지원하는 기기에서 표시됩니다.</p>}
        <p className="tk-note" role="status">{message}</p>{error && <p className="tk-warn" role="alert">{error}</p>}
      </div>
    </dialog>
  </>;
}
