"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function ToolsScrollTop() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const longPage = document.documentElement.scrollHeight - window.innerHeight > 600;
      setVisible(longPage && window.scrollY > Math.max(300, window.innerHeight * 0.5));
    };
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
  }, [pathname]);

  if (!visible) return null;
  return <button type="button" className="tk-back-to-top" onClick={() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) window.scrollTo(0, 0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }} aria-label="맨 위로 가기">
    <span aria-hidden="true">↑</span> 맨 위로
  </button>;
}
