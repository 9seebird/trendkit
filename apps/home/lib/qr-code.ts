import { LIBS, loadScript } from "./loadScript";

type Correction = "L" | "M" | "Q" | "H";
type QR = { addData(data: string, mode?: string): void; make(): void; getModuleCount(): number; isDark(row: number, column: number): boolean };

declare global {
  interface Window {
    qrcode?: ((type: number, level: Correction) => QR) & { stringToBytes: unknown; stringToBytesFuncs: Record<string, unknown> };
  }
}

export async function loadQrCode() {
  await loadScript(LIBS.qrcode);
  if (!window.qrcode) throw new Error("QR 코드를 준비하지 못했어요.");
  window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
}

export function makeQrCode(data: string, level: Correction = "M") {
  if (!window.qrcode) return null;
  const qr = window.qrcode(0, level);
  qr.addData(data, "Byte");
  qr.make();
  return qr;
}

export function qrSvg(qr: QR, foreground = "#111111", background = "#ffffff") {
  const count = qr.getModuleCount();
  const size = count + 8;
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) if (qr.isDark(row, column)) path += "M" + (column + 4) + " " + (row + 4) + "h1v1h-1z";
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size + '" shape-rendering="crispEdges">'
    + '<rect width="100%" height="100%" fill="' + background + '"/><path d="' + path + '" fill="' + foreground + '"/></svg>';
}
