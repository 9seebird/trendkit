"use client";

import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const ins = ref.current;
    if (!ins || window.location.hostname !== "trendkit.app") return;

    const availableWidth = ins.parentElement?.clientWidth ?? 0;
    const unit = availableWidth >= ADFIT_UNITS.pc.width ? ADFIT_UNITS.pc : ADFIT_UNITS.mobile;
    if (availableWidth < unit.width) return;

    ins.setAttribute("data-ad-unit", unit.unit);
    ins.setAttribute("data-ad-width", String(unit.width));
    ins.setAttribute("data-ad-height", String(unit.height));
    const script = document.createElement("script");
    script.src = "https://t1.kakaocdn.net/kas/static/ba.min.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  return (
    <div
      className={`adfit-wrap ${className}`.trim()}
      aria-label={label}
      style={{
        width: "100%",
        maxWidth: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        minHeight: "90px",
        ...style,
      }}
    >
      <ins
        ref={ref}
        className="kakao_ad_area"
        style={{ display: "block", maxWidth: "100%" }}
        data-ad-unit={ADFIT_UNITS.pc.unit}
        data-ad-width={String(ADFIT_UNITS.pc.width)}
        data-ad-height={String(ADFIT_UNITS.pc.height)}
      />
    </div>
  );
}
