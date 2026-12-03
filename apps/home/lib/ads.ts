// Approved banner units for the trendkit.app medium. Other subdomains own separate units.
export const ADFIT_UNITS = {
  pc: { unit: "DAN-jOpDNz4ve9XF9oWQ", width: 728, height: 90 },
  mobile: { unit: "DAN-TcVxmySMIFIuin4t", width: 320, height: 100 },
} as const;

export function adFitSize(width: number): "pc" | "mobile" | null {
  if (!Number.isFinite(width)) return null;
  return width >= 728 ? "pc" : width >= 320 ? "mobile" : null;
}

export function canShowAdSense(enabled: string | undefined, client: string | undefined, slot: string | undefined, hostname: string, pathname: string) {
  return enabled === "true" && !!client && !!slot && hostname === "trendkit.app" && pathname === "/";
}
