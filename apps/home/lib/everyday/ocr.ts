import { LIBS, loadScript } from "../loadScript";
export type OcrWord = {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  confidence: number;
};
export type OcrResult = { text: string; words: OcrWord[] };
type Worker = {
  recognize(
    image: Blob,
    options: object,
    output: object,
  ): Promise<{ data: { text: string; tsv: string } }>;
  terminate(): Promise<void>;
};
declare global {
  interface Window {
    Tesseract?: {
      createWorker(
        langs: string,
        mode: number,
        options: object,
      ): Promise<Worker>;
    };
  }
}

export async function readImage(
  file: File,
  progress: (message: string) => void,
): Promise<OcrResult> {
  if (
    !/^image\/(png|jpeg|webp|bmp)$/.test(file.type) ||
    file.size > 15 * 1024 * 1024
  )
    throw new Error("15MB 이하 JPG·PNG·WEBP·BMP 사진을 선택하세요.");
  progress("사진 인식 도구 불러오는 중…");
  await loadScript(LIBS.tesseract);
  let worker: Worker | undefined;
  try {
    worker = await window.Tesseract!.createWorker("kor+eng", 1, {
      logger: (event: { status: string; progress: number }) => {
        progress(
          event.status === "recognizing text"
            ? `글자 읽는 중… ${Math.round(event.progress * 100)}%`
            : "한국어·영어 인식 자료 준비 중…",
        );
      },
    });
    const result = await worker.recognize(file, {}, { text: true, tsv: true });
    const words = result.data.tsv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .flatMap((line) => {
        const parts = line.split("\t");
        if (parts[0] !== "5" || !parts.slice(11).join("\t").trim()) return [];
        return [
          {
            text: parts.slice(11).join("\t"),
            x: +parts[6],
            y: +parts[7],
            w: +parts[8],
            h: +parts[9],
            confidence: +parts[10],
          },
        ];
      });
    return { text: result.data.text.trim(), words };
  } finally {
    await worker?.terminate();
  }
}

export function tableFromWords(words: OcrWord[]): string[][] {
  const rows: OcrWord[][] = [];
  for (const word of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.find(
      (r) =>
        Math.abs(r[0].y + r[0].h / 2 - (word.y + word.h / 2)) <
        Math.max(r[0].h, word.h) * 0.65,
    );
    if (row) row.push(word);
    else rows.push([word]);
  }
  const heights = words.map((w) => w.h).sort((a, b) => a - b);
  const gap = Math.max(
    12,
    (heights[Math.floor(heights.length / 2)] || 16) * 1.5,
  );
  const cells = rows.map((row) => {
    const result: { x: number; text: string; end: number }[] = [];
    for (const w of row.sort((a, b) => a.x - b.x)) {
      const previous = result[result.length - 1];
      if (previous && w.x - previous.end < gap) {
        previous.text += " " + w.text;
        previous.end = w.x + w.w;
      } else result.push({ x: w.x, text: w.text, end: w.x + w.w });
    }
    return result;
  });
  const anchors: number[] = [];
  for (const row of [...cells].sort((a, b) => b.length - a.length))
    for (const cell of row)
      if (!anchors.some((x) => Math.abs(x - cell.x) < gap))
        anchors.push(cell.x);
  anchors.sort((a, b) => a - b);
  return cells
    .map((row) => {
      const values = Array(Math.min(anchors.length, 100)).fill("") as string[];
      for (const cell of row) {
        const index = anchors.reduce(
          (best, x, i) =>
            Math.abs(x - cell.x) < Math.abs(anchors[best] - cell.x) ? i : best,
          0,
        );
        if (index < 100)
          values[index] = [values[index], cell.text].filter(Boolean).join(" ");
      }
      return values;
    })
    .slice(0, 500);
}
