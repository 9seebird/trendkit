"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Script from "next/script";
import { canShowAdSense } from "@/lib/ads";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

type AdSenseAdProps = {
  slot?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
};

export default function AdSenseAd({
  slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT_ID,
  label = "Advertisement",
  className = "",
  style,
}: AdSenseAdProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const enabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED;
  const [live, setLive] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    setLive(canShowAdSense(enabled, client, slot, location.hostname, location.pathname));
  }, [enabled, client, slot]);
  const initialize = () => {
    if (initialized.current) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      initialized.current = true;
    } catch (error) {
      console.warn("AdSense failed to initialize", error);
    }
  };

  if (!live) return null;

  return (
    <>
    <Script id="trendkit-adsense" src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`} strategy="afterInteractive" crossOrigin="anonymous" onReady={initialize} />
    <div
      className={`adsense-wrap ${className}`.trim()}
      aria-label={label}
      style={{
        width: "100%",
        maxWidth: "100%",
        margin: "24px auto",
        textAlign: "center",
        overflow: "hidden",
        position: "relative",
        paddingTop: 18,
        minHeight: 108,
        ...style,
      }}
    >
      <span className="ad-label" aria-hidden="true">광고</span>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
    </>
  );
}
