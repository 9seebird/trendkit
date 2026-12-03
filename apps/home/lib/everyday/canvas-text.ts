"use client";

export const canvasFont = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const char of Array.from(paragraph)) {
      if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = char; } else line += char;
    }
    lines.push(line);
  }
  return lines;
}
export function fittedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number, maxSize: number, minSize: number, weight = 500, align: CanvasTextAlign = "left") {
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${canvasFont}`;
    const lines = wrapLines(ctx, text, width), lineHeight = size * 1.55;
    if (lines.length * lineHeight <= height) {
      ctx.textAlign = align; ctx.textBaseline = "top";
      lines.forEach((line, i) => ctx.fillText(line, align === "center" ? x + width / 2 : x, y + i * lineHeight));
      return lines.length * lineHeight;
    }
  }
  throw new Error("입력한 글이 영역보다 길어요. 문구를 줄이거나 라벨 크기를 키워주세요.");
}
export function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("이미지를 저장하지 못했어요.")), "image/png"));
}
