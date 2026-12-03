"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fittedText } from "@/lib/everyday/canvas-text";
import { labelLayout, type LabelSettings } from "@/lib/everyday/quick-tools";
import { loadQrCode, makeQrCode } from "@/lib/qr-code";
import { sendToTool } from "@/lib/tool-handoff";
import { trackTool } from "@/lib/tool-activity";
import { downloadFile, NumberInput, TextArea, TextInput } from "./shared";
import PrintImages from "./PrintImages";
import SavedWork from "../_components/SavedWork";
import { isNoticeDraft } from "@/lib/everyday/saved-work";
import { noticePresets as presets } from "@/lib/everyday/notice-presets";

async function imageFromData(data: string) { return await (await fetch(data)).blob(); }

export function NoticeMaker() {
  const [preset, setPreset] = useState<keyof typeof presets>("holiday");
  const [title, setTitle] = useState(presets.holiday.title), [body, setBody] = useState(presets.holiday.body), [footer, setFooter] = useState(presets.holiday.footer);
  const [accent, setAccent] = useState("#1d4ed8"), [qr, setQr] = useState(false), [qrText, setQrText] = useState("");
  const [data, setData] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [printing, setPrinting] = useState<string[]>([]);
  const donePrinting = useCallback(() => setPrinting([]), []);
  useEffect(() => {
    let live = true;
    setData(""); setError("");
    const timer = window.setTimeout(() => {
      void (async () => {
        await document.fonts.ready;
        if (!title.trim()) throw new Error("안내문 제목을 입력하세요.");
        const canvas = document.createElement("canvas"); canvas.width = 1240; canvas.height = 1754;
        const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("미리보기를 만들지 못했어요.");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = accent; ctx.fillRect(85, 100, 1070, 14);
        fittedText(ctx, title, 100, 185, 1040, 300, 105, 40, 800, "center");
        ctx.fillStyle = "#1f2937";
        fittedText(ctx, body, 115, 545, 1010, qr ? 590 : 850, 57, 26, 500, "center");
        if (qr) {
          if (!qrText.trim()) throw new Error("QR에 넣을 링크나 글을 입력하세요.");
          await loadQrCode(); const code = makeQrCode(qrText);
          if (!code) throw new Error("QR을 만들지 못했어요.");
          const modules = code.getModuleCount(), unit = 270 / (modules + 8), x = (canvas.width - 270) / 2, y = 1210;
          ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, 270, 270); ctx.fillStyle = "#111111";
          for (let row = 0; row < modules; row++) for (let column = 0; column < modules; column++) if (code.isDark(row, column)) ctx.fillRect(x + (column + 4) * unit, y + (row + 4) * unit, Math.ceil(unit), Math.ceil(unit));
        }
        ctx.fillStyle = "#475569";
        fittedText(ctx, footer, 115, 1540, 1010, 130, 36, 22, 500, "center");
        if (live) setData(canvas.toDataURL("image/png"));
      })().catch(e => { if (live) setError(e instanceof Error ? e.message : "미리보기를 만들지 못했어요."); });
    }, 120);
    return () => { live = false; window.clearTimeout(timer); };
  }, [title, body, footer, accent, qr, qrText]);
  async function save(send: boolean) {
    setBusy(true);
    try { const blob = await imageFromData(data); trackTool("complete", "notice-maker");
      if (send) await sendToTool({ target: "image-converter", kind: "image", blob, name: "notice.png" });
      else downloadFile(blob, "notice.png", "image/png");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="tk-panel quick-panel">
    <SavedWork tool="notice-maker" label="안내문" value={{ preset, title, body, footer, accent, qr, qrText }} validate={isNoticeDraft} onLoad={v => {
      setPreset(v.preset in presets ? v.preset as keyof typeof presets : "free"); setTitle(v.title); setBody(v.body); setFooter(v.footer); setAccent(v.accent); setQr(v.qr); setQrText(v.qrText); setPrinting([]);
    }} />
    <h2>어떤 안내문이 필요한가요?</h2>
    <div className="tk-seg" role="group" aria-label="안내문 양식">{Object.entries(presets).map(([key, value]) => <button type="button" key={key} aria-pressed={preset === key} onClick={() => { setPreset(key as keyof typeof presets); setTitle(value.title); setBody(value.body); setFooter(value.footer); }}>{value.label}</button>)}</div>
    <div className="quick-design-grid"><div className="quick-panel">
      <TextInput label="안내문 제목" value={title} onChange={setTitle} maxLength={80} />
      <TextArea label="안내 내용" value={body} onChange={setBody} maxLength={1_500} />
      <TextInput label="하단 문구·연락처" value={footer} onChange={setFooter} maxLength={150} />
      <label className="tk-field"><span>강조색</span><input type="color" value={accent} onChange={e => setAccent(e.target.value)} /></label>
      <label className="quick-check"><input type="checkbox" checked={qr} onChange={e => setQr(e.target.checked)} />QR 코드 넣기</label>
      {qr && <TextArea label="QR에 넣을 링크·글" value={qrText} onChange={setQrText} maxLength={500} placeholder="예: https://example.com" />}
      <p className="tk-note">서식의 날짜·시간·장소·연락처를 실제 내용으로 바꿔 주세요. 긴 문구는 글꼴 크기가 자동으로 줄어듭니다.</p>
    </div><div className="quick-design-preview" aria-label="안내문 미리보기">{data ? <img src={data} alt="만든 안내문 미리보기" /> : <p>{error || "미리보기 만드는 중…"}</p>}</div></div>
    {error && <p className="tk-warn" role="alert">{error}</p>}
    <div className="ev-actions"><button className="tk-btn" type="button" disabled={!data || busy} onClick={() => void save(false)}>안내문 PNG 저장</button>
      <button className="tk-btn ghost" type="button" disabled={!data || busy} onClick={() => { trackTool("complete", "notice-maker"); trackTool("print", "notice-maker"); setPrinting([data]); }}>A4 인쇄·PDF 저장</button>
      <button className="tk-btn ghost" type="button" disabled={!data || busy} onClick={() => void save(true)}>이미지 변환·압축으로 보내기</button></div>
    <p className="tk-note">인쇄창에서 A4·배율 100%·여백 없음으로 설정하세요. 문구와 QR 내용은 서버로 보내지 않습니다.</p>
    <PrintImages images={printing} onDone={donePrinting} />
  </div>;
}

const initialLabelFields = { width: "62", height: "31", margin: "10", gap: "2" };
export function NameLabels() {
  const [text, setText] = useState(""), [subtitle, setSubtitle] = useState(""), [repeat, setRepeat] = useState("1");
  const [fields, setFields] = useState(initialLabelFields), [border, setBorder] = useState(true), [page, setPage] = useState(0);
  const settings = useMemo(() => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim() === "" ? NaN : Number(value)])) as LabelSettings, [fields]);
  const [preview, setPreview] = useState(""), [error, setError] = useState(""), [printing, setPrinting] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const donePrinting = useCallback(() => setPrinting([]), []);
  let entries: string[] = [], pages = 0, layout: ReturnType<typeof labelLayout> | null = null, formError = "";
  try {
    layout = labelLayout(settings);
    const names = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean), copies = Number(repeat);
    if (!Number.isInteger(copies) || copies < 1 || copies > 20) throw new Error("같은 이름의 출력 수는 1~20개로 입력하세요.");
    if (names.some(s => s.length > 100)) throw new Error("한 이름은 100자까지 입력하세요.");
    if (names.length * copies > 200) throw new Error("한 번에 200개 라벨까지 만들 수 있어요.");
    entries = names.flatMap(name => Array.from({ length: copies }, () => name)); pages = Math.ceil(entries.length / layout.perPage);
    if (pages > 10) throw new Error("한 번에 A4 10장까지 출력할 수 있어요. 이름 수를 줄이거나 라벨 크기를 조절하세요.");
  } catch (e) { formError = (e as Error).message; }
  const currentPage = Math.min(page, Math.max(0, pages - 1));
  async function renderPage(number: number) {
    if (formError || !layout) throw new Error(formError || "라벨 크기를 확인하세요.");
    await document.fonts.ready;
    const canvas = document.createElement("canvas"); canvas.width = 1240; canvas.height = 1754;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("인쇄 이미지를 만들지 못했어요.");
    const scale = canvas.width / 210;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const current = entries.slice(number * layout.perPage, (number + 1) * layout.perPage);
    current.forEach((entry, i) => {
      const x = (settings.margin + (i % layout!.columns) * (settings.width + settings.gap)) * scale;
      const y = (settings.margin + Math.floor(i / layout!.columns) * (settings.height + settings.gap)) * scale;
      const w = settings.width * scale, h = settings.height * scale, padding = Math.min(w, h) * .1;
      if (border) { ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]); }
      const split = entry.indexOf("|"), name = split < 0 ? entry : entry.slice(0, split).trim(), detail = split < 0 ? subtitle : entry.slice(split + 1).trim();
      ctx.fillStyle = "#111827";
      const nameHeight = detail ? h * .58 - padding : h - padding * 2;
      fittedText(ctx, name, x + padding, y + padding, w - padding * 2, nameHeight, Math.min(65, h * .31), 14, 800, "center");
      if (detail) { ctx.fillStyle = "#475569"; fittedText(ctx, detail, x + padding, y + h * .6, w - padding * 2, h * .4 - padding, Math.min(34, h * .17), 12, 500, "center"); }
    });
    return canvas;
  }
  useEffect(() => {
    let live = true; setPreview(""); setError("");
    if (!entries.length || formError) return;
    const timer = window.setTimeout(() => { void renderPage(currentPage).then(canvas => { if (live) setPreview(canvas.toDataURL("image/png")); }).catch(e => { if (live) setError((e as Error).message); }); }, 120);
    return () => { live = false; clearTimeout(timer); };
    // All inputs of the render function are listed explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, subtitle, repeat, settings, border, currentPage, formError]);
  async function save(send: boolean) {
    setBusy(true); setError("");
    try { const image = await imageFromData(preview); trackTool("complete", "name-labels");
      if (send) await sendToTool({ target: "image-converter", kind: "image", blob: image, name: `name-labels-${currentPage + 1}.png` });
      else downloadFile(image, `name-labels-${currentPage + 1}.png`, "image/png");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function printAll() {
    setBusy(true); setError("");
    try {
      const images: string[] = [];
      for (let i = 0; i < pages; i++) images.push((await renderPage(i)).toDataURL("image/png"));
      trackTool("complete", "name-labels"); trackTool("print", "name-labels"); setPrinting(images);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="tk-panel quick-panel">
    <div className="quick-design-grid"><div className="quick-panel">
      <TextArea label="이름 목록" value={text} onChange={v => { setText(v); setPage(0); }} maxLength={20_000} placeholder="한 줄에 한 이름씩\n김하늘\n이바다 | 운영팀" />
      <TextInput label="공통 보조 문구 (선택)" value={subtitle} onChange={setSubtitle} maxLength={100} placeholder="예: 오늘의 모임" />
      <p className="tk-note">이름 뒤에 | 기호를 넣으면 그 이름만의 보조 문구를 지정할 수 있습니다.</p>
      <div className="tk-seg" role="group" aria-label="라벨 크기 서식">{[
        { label: "기본 62×31mm", width: "62", height: "31" },
        { label: "이름표 90×54mm", width: "90", height: "54" },
        { label: "작은 물건 40×20mm", width: "40", height: "20" },
      ].map(p => <button type="button" key={p.label} aria-pressed={fields.width === p.width && fields.height === p.height && fields.margin === "10" && fields.gap === "2"} onClick={() => { setFields({ width: p.width, height: p.height, margin: "10", gap: "2" }); setPage(0); }}>{p.label}</button>)}</div>
      <div className="ev-grid">{([["width", "라벨 너비 (mm)"], ["height", "라벨 높이 (mm)"], ["margin", "종이 바깥 여백 (mm)"], ["gap", "라벨 사이 간격 (mm)"]] as const).map(([key, label]) => <NumberInput key={key} label={label} value={fields[key]} onChange={v => { setFields({ ...fields, [key]: v }); setPage(0); }} />)}</div>
      <NumberInput label="같은 이름 출력 수" value={repeat} onChange={v => { setRepeat(v); setPage(0); }} integer />
      <label className="quick-check"><input type="checkbox" checked={border} onChange={e => setBorder(e.target.checked)} />자르기용 테두리 표시</label>
      <div className="ev-actions"><button className="tk-btn ghost" type="button" onClick={() => { setFields(initialLabelFields); setPage(0); }}>기본 크기로</button><button className="tk-btn ghost" type="button" onClick={() => { setText("김하늘 | 진행\n이바다 | 안내\n박나무 | 운영\n정다온 | 참가"); setPage(0); }}>예시 넣기</button></div>
    </div><div className="quick-design-preview" aria-label="라벨 미리보기">{preview ? <img src={preview} alt={`${currentPage + 1}번째 라벨 인쇄 미리보기`} /> : <p>{formError || error || "이름을 입력하면 미리보기가 나타납니다."}</p>}</div></div>
    {layout && entries.length > 0 && !formError && <div className="ev-actions"><span>가로 {layout.columns}개 × 세로 {layout.rows}개 · 라벨 {entries.length}개 · A4 {pages}장</span><button className="tk-btn ghost" type="button" disabled={currentPage <= 0} onClick={() => setPage(currentPage - 1)}>이전 장</button><span>{currentPage + 1}/{pages}</span><button className="tk-btn ghost" type="button" disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)}>다음 장</button></div>}
    {(formError || error) && <p className="tk-warn" role="alert">{formError || error}</p>}
    <div className="ev-actions"><button className="tk-btn" type="button" disabled={!preview || busy || !!formError} onClick={() => void printAll()}>{busy ? "준비 중…" : "전체 A4 인쇄·PDF 저장"}</button>
      <button className="tk-btn ghost" type="button" disabled={!preview || busy} onClick={() => void save(false)}>현재 장 PNG 저장</button><button className="tk-btn ghost" type="button" disabled={!preview || busy} onClick={() => void save(true)}>이미지 변환·압축으로 보내기</button></div>
    <p className="tk-note">A4·배율 100%·여백 없음·머리글/바닥글 해제로 인쇄하세요. 시판 라벨지는 치수를 직접 맞춰 일반 종이에 먼저 시험 인쇄하세요. 이름과 이미지는 서버로 보내지 않습니다.</p>
    <PrintImages images={printing} onDone={donePrinting} />
  </div>;
}
