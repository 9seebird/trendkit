"use client";

import { useEffect, useState } from "react";
import { KitchenTools } from "./KitchenTools";

export default function KitchenRoute() {
  const [input, setInput] = useState({ tab: "shopping", imported: "" });
  useEffect(() => {
    const url = new URL(window.location.href);
    setInput({
      tab: url.searchParams.get("view") ?? "shopping",
      imported: (new URLSearchParams(url.hash.slice(1)).get("recipe") ?? "").slice(0, 32_000),
    });
  }, []);
  return <KitchenTools key={input.tab} initialTab={input.tab} imported={input.imported} />;
}
