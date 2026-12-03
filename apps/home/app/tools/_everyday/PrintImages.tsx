"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function PrintImages({ images, onDone }: { images: string[]; onDone: () => void }) {
  useEffect(() => {
    if (!images.length) return;
    let stopped = false;
    const finish = () => { if (!stopped) { stopped = true; document.body.classList.remove("tk-printing"); onDone(); } };
    document.body.classList.add("tk-printing");
    window.addEventListener("afterprint", finish, { once: true });
    let timer: number;
    void Promise.all(images.map(src => new Promise<void>(resolve => { const image = new Image(); image.onload = () => resolve(); image.onerror = () => resolve(); image.src = src; })))
      .then(() => { if (!stopped) timer = window.setTimeout(() => { window.print(); finish(); }, 80); });
    return () => { stopped = true; clearTimeout(timer); window.removeEventListener("afterprint", finish); document.body.classList.remove("tk-printing"); };
  }, [images, onDone]);
  if (!images.length || typeof document === "undefined") return null;
  return createPortal(<div className="tk-print-root">{images.map((src, i) => <div className="quick-print-page" key={i}><img src={src} alt={`인쇄할 페이지 ${i + 1}`} /></div>)}</div>, document.body);
}
