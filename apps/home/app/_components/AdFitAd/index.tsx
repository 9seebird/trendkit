"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

// 카카오 애드핏 광고단위 (매체: trendkit / trendkit.app)
export const ADFIT_UNITS = {
  pc: { unit: "DAN-jOpDNz4ve9XF9oWQ", width: 728, height: 90 },
  mobile: { unit: "DAN-TcVxmySMIFIuin4t", width: 320, height: 100 },
};

type AdFitAdProps = {
  label?: string;
  className?: string;
  style?: CSSProperties;
};

// 광고 칸(<ins>)은 서버가 그린 HTML 에 PC 단위로 바로 넣는다 — 애드핏 매체 심사가 설치를 알아볼 수 있게.
// 노출할 수 있는 크기를 먼저 적용한 다음 승인된 도메인에서만 스크립트를 불러온다.
export default function AdFitAd({ label = "Advertisement", className = "", style }: AdFitAdProps) {
  const ref = useRef<HTMLModElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<"pc" | "mobile" | "hidden">("pc");
  const [measured, setMeasured] = useState(false);
  const unit = size === "mobile" ? ADFIT_UNITS.mobile : ADFIT_UNITS.pc;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      setSize(width >= ADFIT_UNITS.pc.width ? "pc" : width >= ADFIT_UNITS.mobile.width ? "mobile" : "hidden");
      setMeasured(true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const ins = ref.current;
    if (!ins || !measured || size === "hidden" || window.location.hostname !== "trendkit.app") return;
    const script = document.createElement("script");
    script.src = "https://t1.kakaocdn.net/kas/static/ba.min.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [measured, size]);

  return (
    <div
      ref={container}
      className={`adfit-wrap ${className}`.trim()}
      aria-label={label}
      style={{
        width: "100%",
        maxWidth: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        minHeight: size === "mobile" ? "100px" : "90px",
        ...style,
      }}
    >
      <ins
        key={size}
        ref={ref}
        className="kakao_ad_area"
        style={{ display: size === "hidden" ? "none" : "block", maxWidth: "100%" }}
        data-ad-unit={unit.unit}
        data-ad-width={String(unit.width)}
        data-ad-height={String(unit.height)}
      />
    </div>
  );
}
