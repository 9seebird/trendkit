export type ResultSheet = { title: string; subtitle?: string; sections: { heading?: string; rows: { text: string; detail?: string }[] }[] };
export type ImageRole = "title" | "subtitle" | "heading" | "body" | "detail";
export type ImageLine = { text: string; role: ImageRole; y: number };
export type ImagePage = { lines: ImageLine[]; height: number };
export const IMAGE_WIDTH = 1080, IMAGE_MAX_HEIGHT = 1920, IMAGE_MARGIN = 72;
export const imageStyles: Record<ImageRole, { size: number; weight: number; line: number; color: string }> = {
  title: { size: 48, weight: 800, line: 66, color: "#0f172a" },
  subtitle: { size: 26, weight: 500, line: 40, color: "#64748b" },
  heading: { size: 32, weight: 700, line: 48, color: "#1d4ed8" },
  body: { size: 30, weight: 600, line: 46, color: "#1e293b" },
  detail: { size: 24, weight: 500, line: 36, color: "#64748b" },
};

// Pure pagination: measurement comes from Canvas in the browser, deterministic in tests.
export function planResultImages(sheet: ResultSheet, measure: (text: string, role: ImageRole) => number): ImagePage[] {
  const width = IMAGE_WIDTH - IMAGE_MARGIN * 2, bottom = IMAGE_MAX_HEIGHT - 110;
  function wrap(text: string, role: ImageRole) {
    const lines: { text: string; role: ImageRole }[] = [];
    for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
      let line = "";
      for (const char of Array.from(paragraph)) {
        if (line && measure(line + char, role) > width) { lines.push({ text: line, role }); line = char; }
        else line += char;
      }
      lines.push({ text: line, role });
    }
    return lines;
  }
  const header = [...wrap(sheet.title, "title"), ...(sheet.subtitle ? wrap(sheet.subtitle, "subtitle") : [])];
  const pages: ImagePage[] = [];
  let page: ImagePage, y = 0;
  function add(line: { text: string; role: ImageRole }) {
    page.lines.push({ ...line, y }); y += imageStyles[line.role].line;
  }
  function nextPage() {
    page = { lines: [], height: IMAGE_MAX_HEIGHT }; pages.push(page); y = 94;
    header.forEach(add); y += 38;
  }
  nextPage();
  if (y > bottom - 200) throw new Error("이미지 제목이 너무 길어요. 제목을 줄여 주세요.");
  const start = y;
  for (const section of sheet.sections) {
    const heading = section.heading ? wrap(section.heading, "heading") : [];
    let needsHeading = true;
    for (const row of section.rows) {
      const lines = [...wrap(row.text, "body"), ...(row.detail ? wrap(row.detail, "detail") : [])];
      const headingHeight = needsHeading ? heading.reduce((n, l) => n + imageStyles[l.role].line, 0) : 0;
      const height = lines.reduce((n, l) => n + imageStyles[l.role].line, 0);
      // Keep ordinary rows together. Oversized rows continue on the next image without dropping text.
      if (y > start && y + headingHeight + Math.min(height, bottom - start - headingHeight) > bottom) { nextPage(); needsHeading = true; }
      if (needsHeading) { heading.forEach(l => { if (y + imageStyles[l.role].line > bottom) nextPage(); add(l); }); needsHeading = false; }
      for (const line of lines) { if (y + imageStyles[line.role].line > bottom) { nextPage(); heading.forEach(add); } add(line); }
      y += 18;
    }
    y += 20;
  }
  page!.height = Math.min(IMAGE_MAX_HEIGHT, Math.max(640, y + 110));
  return pages;
}
