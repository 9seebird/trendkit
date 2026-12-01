export type Delimiter = "," | "\t" | ";" | "|";
export type Encoding = "utf-8" | "euc-kr" | "utf-16le" | "utf-16be";
const delimiters: Delimiter[] = [",", "\t", ";", "|"];

export function decodeTable(
  bytes: Uint8Array,
  selected: Encoding | "auto" = "auto",
) {
  if (selected !== "auto")
    return {
      encoding: selected,
      text: new TextDecoder(selected).decode(bytes),
    };
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return decodeTable(bytes, "utf-16le");
  if (bytes[0] === 0xfe && bytes[1] === 0xff)
    return decodeTable(bytes, "utf-16be");
  const sample = bytes.subarray(0, 1000);
  let evenZeros = 0;
  let oddZeros = 0;
  for (let index = 0; index < sample.length; index++) {
    if (sample[index] === 0) index % 2 ? oddZeros++ : evenZeros++;
  }
  if (oddZeros > sample.length / 6 && evenZeros === 0)
    return decodeTable(bytes, "utf-16le");
  if (evenZeros > sample.length / 6 && oddZeros === 0)
    return decodeTable(bytes, "utf-16be");
  try {
    return {
      encoding: "utf-8" as const,
      text: new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    };
  } catch {
    return decodeTable(bytes, "euc-kr");
  }
}

export function parseTable(
  text: string,
  delimiter: Delimiter,
  limit = Infinity,
) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  let malformed = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') field += character;
      else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = false;
        closedQuote = true;
      }
      continue;
    }
    if (character === '"' && field === "" && !closedQuote) {
      quoted = true;
      continue;
    }
    if (character === delimiter || character === "\r" || character === "\n") {
      row.push(field);
      field = "";
      closedQuote = false;
      if (character !== delimiter) {
        rows.push(row);
        if (rows.length === limit) return { rows, malformed };
        row = [];
        if (character === "\r" && text[index + 1] === "\n") index++;
      }
      continue;
    }
    if (closedQuote || character === '"') malformed = true;
    field += character;
  }
  if (field || row.length || closedQuote || quoted) rows.push([...row, field]);
  return { rows, malformed: malformed || quoted };
}

export function detectDelimiter(text: string): Delimiter {
  let best: Delimiter = ",";
  let score = 0;
  const sample = text.slice(0, 65_536);
  for (const delimiter of delimiters) {
    const rows = parseTable(sample, delimiter, 25).rows.filter((row) =>
      row.some(Boolean),
    );
    const counts = new Map<number, number>();
    for (const row of rows)
      if (row.length > 1)
        counts.set(row.length, (counts.get(row.length) ?? 0) + 1);
    const candidate = Math.max(
      0,
      ...[...counts].map(
        ([width, count]) =>
          (count * 100) / Math.max(rows.length, 1) + Math.min(width, 20),
      ),
    );
    if (candidate > score) {
      best = delimiter;
      score = candidate;
    }
  }
  return best;
}

export function encodeCsv(rows: string[][], delimiter: Delimiter = ",") {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          // A field opened in a spreadsheet should remain a value, including formulas imported from an untrusted CSV.
          const value =
            /^[\s\uFEFF]*[=+\-@]/.test(cell) && !/^[+-]?\d+(\.\d+)?$/.test(cell)
              ? "'" + cell
              : cell;
          return '"' + value.replace(/"/g, '""') + '"';
        })
        .join(delimiter),
    )
    .join("\r\n");
}
