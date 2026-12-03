"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ADFIT_UNITS, adFitSize } from "@/lib/ads";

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
  const [size, setSize] = useState<"pc" | "mobile">("pc");
  const [measured, setMeasured] = useState(false);
  const [fits, setFits] = useState(false);
  const selected = useRef<"pc" | "mobile" | null>(null);
  const initialized = useRef(false);
  const sdkScript = useRef<HTMLScriptElement | null>(null);
  const unit = size === "mobile" ? ADFIT_UNITS.mobile : ADFIT_UNITS.pc;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      if (!selected.current) {
        selected.current = adFitSize(width);
        if (selected.current) setSize(selected.current);
      }
      setFits(!!selected.current && width >= ADFIT_UNITS[selected.current].width);
      setMeasured(true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const ins = ref.current;
    if (!ins || !measured || !fits || initialized.current || window.location.hostname !== "trendkit.app") return;
    initialized.current = true;
    const script = document.createElement("script");
    script.src = "https://t1.kakaocdn.net/kas/static/ba.min.js";
    script.async = true;
    script.charset = "utf-8";
    document.body.appendChild(script);
    sdkScript.current = script;
  }, [measured, size, fits]);
  useEffect(() => () => { sdkScript.current?.remove(); }, []);

  return (
    <div
      ref={container}
      className={`adfit-wrap ${className}`.trim()}
      aria-label={label}
      data-ad-state={!measured ? "measuring" : fits ? "ready" : "too-narrow"}
      style={{
        width: "100%",
        maxWidth: "100%",
        position: "relative",
        display: "flex",
        paddingTop: !measured || fits ? 18 : 0,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        minHeight: !measured || fits ? unit.height : 0,
        ...style,
      }}
    >
      {(!measured || fits) && <span className="ad-label" aria-hidden="true">광고</span>}
      <ins
        key={size}
        ref={ref}
        className="kakao_ad_area"
        style={{ display: "none", width: unit.width, height: unit.height, flex: "none", visibility: fits ? "visible" : "hidden" }}
        data-ad-unit={unit.unit}
        data-ad-width={String(unit.width)}
        data-ad-height={String(unit.height)}
      />
    </div>
  );
}
