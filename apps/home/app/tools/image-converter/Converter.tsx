"use client";

import { useEffect, useRef, useState } from "react";
import { LIBS, loadScript } from "@/lib/loadScript";
import { takeToolHandoff } from "@/lib/tool-handoff";
import { trackTool } from "@/lib/tool-activity";
import { CollectionView } from "../_components/Workspace";

type Fmt = "image/jpeg" | "image/png" | "image/webp";
type Item = {
  id: number;
  name: string;
  size: number;
  status: "wait" | "work" | "done" | "error";
  out?: Blob;
  outName?: string;
  w?: number;
  h?: number;
  error?: string;
  preview?: string;
};

const EXT: Record<Fmt, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const kb = (n: number) =>
  n >= 1_048_576
    ? `${(n / 1_048_576).toFixed(2)}MB`
    : `${Math.max(1, Math.round(n / 1024))}KB`;
const isHeic = (f: File) =>
  /heic|heif/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

declare global {
  interface Window {
    heic2any?: (o: {
      blob: Blob;
      toType?: string;
      quality?: number;
    }) => Promise<Blob | Blob[]>;
    JSZip?: new () => {
      file(n: string, d: Blob | string): void;
      generateAsync(o: { type: "blob" }): Promise<Blob>;
    };
  }
}

async function toBitmapSource(file: File): Promise<Blob> {
  if (!isHeic(file)) return file;
  await loadScript(LIBS.heic2any);
  const r = await window.heic2any!({ blob: file, toType: "image/png" });
  return Array.isArray(r) ? r[0] : r;
}

async function convert(
  file: File,
  fmt: Fmt,
  quality: number,
  maxSide: number,
  width: string,
  height: string,
  target: string,
  keep: boolean,
) {
  const requestedW = width ? Number(width) : 0,
    requestedH = height ? Number(height) : 0,
    targetBytes = target ? Number(target) * 1024 : 0;
  if (
    [requestedW, requestedH].some(
      (n) => !Number.isInteger(n) || n < 0 || n > 16384,
    ) ||
    (target &&
      (!Number.isFinite(targetBytes) ||
        targetBytes < 1024 ||
        targetBytes > 100 * 1024 * 1024))
  )
    throw new Error("픽셀은 1~16384, 목표 용량은 1~102400KB로 입력하세요.");
  const src = await toBitmapSource(file),
    url = URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("이미지를 읽지 못했어요"));
      i.src = url;
    });
    let w = img.naturalWidth,
      h = img.naturalHeight;
    if (requestedW || requestedH) {
      if (keep) {
        const k = Math.min(
          requestedW ? requestedW / w : Infinity,
          requestedH ? requestedH / h : Infinity,
        );
        w = Math.max(1, Math.round(w * k));
        h = Math.max(1, Math.round(h * k));
      } else {
        const ratio = w / h;
        w = requestedW || Math.round(requestedH * ratio);
        h = requestedH || Math.round(requestedW / ratio);
      }
    } else if (maxSide && Math.max(w, h) > maxSide) {
      const k = maxSide / Math.max(w, h);
      w = Math.max(1, Math.round(w * k));
      h = Math.max(1, Math.round(h * k));
    }
    if (w * h > 40_000_000)
      throw new Error("결과 크기를 4천만 픽셀 이하로 줄여주세요.");
    const c = document.createElement("canvas");
    async function render(q: number) {
      return new Promise<Blob>((res, rej) =>
        c.toBlob((b) => (b ? res(b) : rej(new Error("변환 실패"))), fmt, q),
      );
    }
    for (let attempt = 0; attempt < 14; attempt++) {
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("이미지 작업 공간을 만들지 못했어요.");
      if (fmt === "image/jpeg") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      let blob = await render(quality);
      if (blob.type !== fmt)
        throw new Error(
          "이 브라우저에서 선택한 이미지 형식을 지원하지 않아요.",
        );
      if (!targetBytes || blob.size <= targetBytes) return { blob, w, h };
      if (fmt !== "image/png") {
        const minimum = await render(0.05);
        if (minimum.size <= targetBytes) {
          let low = 0.05,
            high = quality;
          blob = minimum;
          for (let i = 0; i < 8; i++) {
            const mid = (low + high) / 2,
              b = await render(mid);
            if (b.size <= targetBytes) {
              low = mid;
              blob = b;
            } else high = mid;
          }
          return { blob, w, h };
        }
        blob = minimum;
      }
      if (requestedW || requestedH)
        throw new Error(
          "지정한 픽셀 크기로는 목표 용량을 맞추지 못했어요. 크기를 줄이거나 목표 KB를 높여주세요.",
        );
      if (w === 1 && h === 1) break;
      const scale = Math.min(0.85, Math.sqrt(targetBytes / blob.size) * 0.9);
      w = Math.max(1, Math.floor(w * scale));
      h = Math.max(1, Math.floor(h * scale));
    }
    throw new Error("목표 용량을 맞추지 못했어요. 목표 KB를 높여주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Converter() {
  const [items, setItems] = useState<Item[]>([]);
  const [fmt, setFmt] = useState<Fmt>("image/jpeg");
  const [quality, setQuality] = useState(0.8);
  const [maxSide, setMaxSide] = useState(0);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [target, setTarget] = useState("");
  const [keep, setKeep] = useState(true);
  const [drag, setDrag] = useState(false);
  const files = useRef(new Map<number, File>());
  const seq = useRef(0);
  const previewUrls = useRef(new Set<string>());
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { void takeToolHandoff("image-converter").then(item => { if (item?.kind === "image") add([new File([item.blob], item.name, { type: item.blob.type })]); }).catch(() => {}); }, []);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  function add(list: FileList | File[] | null) {
    if (!list) return;
    const next: Item[] = [];
    for (const f of Array.from(list)) {
      if (!/^image\//.test(f.type) && !isHeic(f)) continue;
      const id = ++seq.current;
      files.current.set(id, f);
      next.push({ id, name: f.name, size: f.size, status: "wait" });
    }
    setItems((v) => [...v, ...next].slice(-50));
  }

  async function runAll() {
    let completed = false;
    for (const it of items) {
      const f = files.current.get(it.id);
      if (!f) continue;
      setItems((v) =>
        v.map((x) =>
          x.id === it.id
            ? {
                ...x,
                status: "work",
                error: undefined,
                out: undefined,
                outName: undefined,
              }
            : x,
        ),
      );
      try {
        const { blob, w, h } = await convert(
          f,
          fmt,
          quality,
          maxSide,
          width,
          height,
          target,
          keep,
        );
        completed = true;
        const base = it.name.replace(/\.[^.]+$/, "");
        setItems((v) =>
          v.map((x) => {
            if (x.id !== it.id) return x;
            if (x.preview) URL.revokeObjectURL(x.preview);
            const preview = URL.createObjectURL(blob);
            previewUrls.current.add(preview);
            return {
              ...x,
              status: "done",
              out: blob,
              outName: `${base}.${EXT[fmt]}`,
              w,
              h,
              preview,
            };
          }),
        );
      } catch (e) {
        setItems((v) =>
          v.map((x) =>
            x.id === it.id
              ? { ...x, status: "error", error: (e as Error).message }
              : x,
          ),
        );
      }
    }
    if (completed) trackTool("complete", "image-converter");
  }

  function save(blob: Blob, name: string) {
    trackTool("download", "image-converter");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function saveZip() {
    await loadScript(LIBS.jszip);
    const zip = new window.JSZip!();
    const used = new Set<string>();
    for (const it of items)
      if (it.out && it.outName) {
        let n = it.outName,
          k = 1;
        while (used.has(n)) n = it.outName.replace(/(\.[^.]+)$/, `-${k++}$1`);
        used.add(n);
        zip.file(n, it.out);
      }
    save(await zip.generateAsync({ type: "blob" }), "trendkit-images.zip");
  }

  const done = items.filter((i) => i.out);
  const before = done.reduce((n, i) => n + i.size, 0),
    after = done.reduce((n, i) => n + (i.out?.size || 0), 0);

  return (
    <div className="tk-panel">
      <div
        className={`tk-drop ${drag ? "on" : ""}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
      >
        <div style={{ fontSize: 28 }}>🖼️</div>
        <b>사진을 끌어다 놓거나 눌러서 고르세요</b>
        <div style={{ fontSize: 13, marginTop: 4 }}>
          JPG · PNG · WEBP · HEIC(아이폰) · 한 번에 여러 장
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <button
        className="tk-btn ghost"
        style={{ marginTop: 12 }}
        onClick={async () => {
          try {
            const response = await fetch("/examples/table.png");
            if (!response.ok) throw Error();
            add([
              new File([await response.blob()], "예시표.png", {
                type: "image/png",
              }),
            ]);
          } catch {
            setItems((v) => [
              ...v,
              {
                id: ++seq.current,
                name: "예시",
                size: 0,
                status: "error",
                error: "예시를 불러오지 못했어요.",
              },
            ]);
          }
        }}
      >
        예시 이미지 추가
      </button>
      <div className="tk-row" style={{ marginTop: 16 }}>
        <div className="tk-field">
          <span>바꿀 형식</span>
          <div className="tk-seg">
            {(Object.keys(EXT) as Fmt[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={fmt === f}
                onClick={() => setFmt(f)}
              >
                {EXT[f].toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <label className="tk-field">
          <span>
            화질 {Math.round(quality * 100)}%{" "}
            {fmt === "image/png" ? "(PNG는 화질 설정 없음)" : ""}
          </span>
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={quality}
            disabled={fmt === "image/png"}
            onChange={(e) => setQuality(+e.target.value)}
          />
        </label>
        <label className="tk-field">
          <span>크기 줄이기 (긴 변)</span>
          <select
            className="tk-select"
            value={maxSide}
            onChange={(e) => setMaxSide(+e.target.value)}
          >
            <option value={0}>원본 크기</option>
            <option value={3840}>3840px (4K)</option>
            <option value={2560}>2560px</option>
            <option value={1920}>1920px (FHD)</option>
            <option value={1280}>1280px</option>
            <option value={800}>800px</option>
          </select>
        </label>
      </div>

      <div className="tk-row" style={{ marginTop: 16 }}>
        <label className="tk-field">
          <span>가로 픽셀 (선택)</span>
          <input
            className="tk-input"
            type="number"
            min="1"
            max="16384"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
          />
        </label>
        <label className="tk-field">
          <span>세로 픽셀 (선택)</span>
          <input
            className="tk-input"
            type="number"
            min="1"
            max="16384"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label className="tk-field">
          <span>목표 용량 KB (선택)</span>
          <input
            className="tk-input"
            type="number"
            min="1"
            max="102400"
            placeholder="예: 500"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
      </div>
      <label className="ev-check">
        <input
          type="checkbox"
          checked={keep}
          onChange={(e) => setKeep(e.target.checked)}
        />
        가로세로 비율 유지 (둘 다 입력하면 지정한 크기 안에 맞춤)
      </label>
      <p className="tk-note">
        목표 KB 이하가 되도록 화질을 조절합니다. 픽셀을 직접 지정하지 않으면
        필요할 때 크기도 줄입니다. 픽셀 지정은 긴 변 설정보다 우선합니다.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
        <button
          type="button"
          className="tk-btn"
          onClick={runAll}
          disabled={!items.length || items.some((i) => i.status === "work")}
        >
          {items.some((i) => i.status === "work")
            ? "변환 중…"
            : `변환하기 (${items.length}장)`}
        </button>
        <button
          type="button"
          className="tk-btn ghost"
          onClick={saveZip}
          disabled={done.length < 2}
        >
          모두 받기 (ZIP)
        </button>
        <button
          type="button"
          className="tk-btn ghost"
          onClick={() => {
            items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
            setItems([]);
            files.current.clear();
          }}
          disabled={!items.length || items.some((i) => i.status === "work")}
        >
          목록 비우기
        </button>
      </div>

      {done.length > 0 && (
        <p style={{ fontSize: 14, marginTop: 12 }}>
          {kb(before)} → <b>{kb(after)}</b>
          {after < before ? (
            <span style={{ color: "var(--status-live-text)" }}>
              {" "}
              ({Math.round((1 - after / before) * 100)}% 줄었어요)
            </span>
          ) : null}
        </p>
      )}

      {items.length > 0 && <CollectionView items={items} label="이미지 파일" getText={item=>item.name} pageSize={8}>{pageItems=><div className="ev-overflow" tabIndex={0} role="region" aria-label="이미지 변환 결과"><table className="tk-table">
          <thead>
            <tr>
              <th>파일</th>
              <th className="n">원본</th>
              <th className="n">결과</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((i) => (
              <tr key={i.id}>
                <td
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    minWidth: 0,
                  }}
                >
                  {i.preview ? (
                    <img
                      src={i.preview}
                      alt=""
                      width={40}
                      height={40}
                      style={{ objectFit: "cover", borderRadius: 6 }}
                    />
                  ) : (
                    <span style={{ width: 40 }} />
                  )}
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxWidth: 240,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {i.outName || i.name}
                  </span>
                </td>
                <td className="n">{kb(i.size)}</td>
                <td className="n">
                  {i.status === "done" ? (
                    <>
                      {kb(i.out!.size)}
                      <br />
                      <small style={{ color: "var(--text-muted)" }}>
                        {i.w}×{i.h}
                      </small>
                    </>
                  ) : i.status === "work" ? (
                    "변환 중…"
                  ) : i.status === "error" ? (
                    <span className="tk-warn">{i.error}</span>
                  ) : (
                    "대기"
                  )}
                </td>
                <td className="n">
                  {i.out && (
                    <button
                      type="button"
                      className="tk-btn ghost"
                      style={{ padding: "6px 12px" }}
                      onClick={() => save(i.out!, i.outName!)}
                    >
                      받기
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>}</CollectionView>}
      <p className="tk-note">
        사진은 서버로 올라가지 않고 이 브라우저 안에서만 변환돼요. HEIC 변환은
        처음 한 번 변환 도구(약 1MB)를 내려받아요.
      </p>
    </div>
  );
}
