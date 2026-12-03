"use client";

import { useEffect, useState } from "react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(
      document.documentElement.scrollHeight - window.innerHeight > 600
      && window.scrollY > Math.max(300, window.innerHeight * 0.5),
    );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (!visible) return null;
  return <button type="button" className="excel-back-to-top" aria-label="맨 위로 가기" onClick={() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) window.scrollTo(0, 0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }}><span aria-hidden="true">↑</span> 맨 위로</button>;
}
