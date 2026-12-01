import { LIBS, loadScript } from "../loadScript";
const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
function column(n: number): string {
  let s = "";
  for (n++; n; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export async function spreadsheet(
  rows: string[][],
  numbers = false,
): Promise<Blob> {
  await loadScript(LIBS.jszip);
  const zip = new window.JSZip!();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  zip.file(
    "xl/workbook.xml",
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="사진 속 표" sheetId="1" r:id="rId1"/></sheets></workbook>',
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  );
  zip.file(
    "xl/worksheets/sheet1.xml",
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows
        .map(
          (row, i) =>
            '<row r="' +
            (i + 1) +
            '">' +
            row
              .map((s, j) => {
                const ref = column(j) + (i + 1);
                const plain = s.replace(/,/g, "");
                const numeric =
                  numbers &&
                  /^-?(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d+)?$/.test(
                    s,
                  ) &&
                  plain.replace(/[-.]/g, "").length <= 15;
                return numeric
                  ? `<c r="${ref}" t="n"><v>${plain}</v></c>`
                  : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(s)}</t></is></c>`;
              })
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>",
  );
  return zip.generateAsync({ type: "blob" });
}
export function validDate(s: string) {
  const d = new Date(s + "T00:00:00Z");
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(+d) &&
    d.toISOString().slice(0, 10) === s
  );
}
export function addMonths(date: string, months: number) {
  if (
    !validDate(date) ||
    !Number.isInteger(months) ||
    months < 0 ||
    months > 1200
  )
    return "";
  const [y, m, d] = date.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();
  end.setUTCDate(Math.min(d, last));
  return end.toISOString().slice(0, 10);
}
export type CalendarEvent = {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  description: string;
};
const escapeIcs = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
function folded(s: string) {
  const lines: string[] = [];
  let current = "";
  const encoder = new TextEncoder();
  for (const c of s) {
    if (encoder.encode(current + c).length > 73) {
      lines.push(current);
      current = " ";
    }
    current += c;
  }
  return [...lines, current].join("\r\n");
}
export function calendar(event: CalendarEvent): string {
  if (!event.title.trim()) throw new Error("일정 이름을 입력하세요.");
  let start: string, end: string;
  if (event.allDay) {
    if (
      !validDate(event.start) ||
      !validDate(event.end) ||
      event.end < event.start
    )
      throw new Error("시작일과 마지막 날을 확인하세요.");
    start = "DTSTART;VALUE=DATE:" + event.start.replace(/-/g, "");
    const d = new Date(event.end + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    end = "DTEND;VALUE=DATE:" + d.toISOString().slice(0, 10).replace(/-/g, "");
  } else {
    const parse = (s: string) =>
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) &&
      validDate(s.slice(0, 10))
        ? new Date(s + ":00+09:00")
        : new Date(NaN);
    const a = parse(event.start),
      b = parse(event.end);
    if (!Number.isFinite(+a) || !Number.isFinite(+b) || b <= a)
      throw new Error("종료 시간을 시작 시간 뒤로 입력하세요.");
    const utc = (d: Date) =>
      d
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
    start = "DTSTART:" + utc(a);
    end = "DTEND:" + utc(b);
  }
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TrendKit//Calendar//KO",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@trendkit.app",
      "DTSTAMP:" +
        new Date()
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}/, ""),
      start,
      end,
      "SUMMARY:" + escapeIcs(event.title),
      "LOCATION:" + escapeIcs(event.location),
      "DESCRIPTION:" + escapeIcs(event.description),
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(folded)
      .join("\r\n") + "\r\n"
  );
}
export function posterFields(text: string) {
  const date = text.match(
    /(20\d{2})\s*[.년/\-]\s*(\d{1,2})\s*[.월/\-]\s*(\d{1,2})/,
  );
  const start = date
    ? `${date[1]}-${date[2].padStart(2, "0")}-${date[3].padStart(2, "0")}`
    : "";
  const location =
    text
      .split(/\r?\n/)
      .find((s) => /^(장소|위치)\s*[:：]/.test(s.trim()))
      ?.replace(/^(장소|위치)\s*[:：]\s*/, "") || "";
  const times = [
    ...text.matchAll(
      /(오전|오후|AM|PM)?\s*(\d{1,2})\s*(?::\s*([0-5]\d)|시(?:\s*([0-5]?\d)\s*분)?)/gi,
    ),
  ].flatMap((match) => {
    let hour = Number(match[2]);
    const minute = Number(match[3] || match[4] || 0);
    const meridiem = match[1]?.toLowerCase();
    if (meridiem) {
      if (hour < 1 || hour > 12) return [];
      hour = (hour % 12) + (meridiem === "오후" || meridiem === "pm" ? 12 : 0);
    } else if (match[3] === undefined && hour > 0 && hour < 12) return [];
    return hour <= 23
      ? [String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0")]
      : [];
  });
  return {
    title: text.split(/\r?\n/).find((s) => s.trim()) || "",
    date: validDate(start) ? start : "",
    location,
    startTime: times.length <= 2 ? times[0] || "" : "",
    endTime: times.length === 2 ? times[1] : "",
  };
}
