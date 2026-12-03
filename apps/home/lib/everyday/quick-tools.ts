export type DiffPart = { type: "equal" | "remove" | "add"; text: string };
export type DiffMode = "line" | "word" | "character";

/** Bounded LCS, with a truthful coarse replacement for very large changed blocks. */
export function compareText(before: string, after: string, mode: DiffMode = "line", trimEnd = false) {
  if (before.length + after.length > 100_000) throw new Error("두 글을 합쳐 10만 자까지 비교할 수 있어요.");
  const tokenize = (s: string) => mode === "character" ? Array.from(s)
    : mode === "word" ? (s.match(/\s+|[^\s]+/gu) ?? []) : (s.match(/[^\n]*\n|[^\n]+$/gu) ?? []);
  const a = tokenize(before.replace(/\r\n?/g, "\n")), b = tokenize(after.replace(/\r\n?/g, "\n"));
  const key = (s: string) => trimEnd && mode === "line" ? s.replace(/[\t ]+(?=\n?$)/, "") : s;
  const parts: DiffPart[] = [];
  const add = (type: DiffPart["type"], text: string) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.type === type) last.text += text; else parts.push({ type, text });
  };
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && key(a[start]) === key(b[start])) add("equal", a[start++]);
  while (endA > start && endB > start && key(a[endA - 1]) === key(b[endB - 1])) { endA--; endB--; }
  const n = endA - start, m = endB - start;
  const coarse = (n + 1) * (m + 1) > 1_000_000;
  if (coarse) {
    add("remove", a.slice(start, endA).join("")); add("add", b.slice(start, endB).join(""));
  } else {
    const width = m + 1, cells = new Uint32Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      cells[i * width + j] = key(a[start + i]) === key(b[start + j]) ? cells[(i + 1) * width + j + 1] + 1
        : Math.max(cells[(i + 1) * width + j], cells[i * width + j + 1]);
    }
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && key(a[start + i]) === key(b[start + j])) { add("equal", a[start + i++]); j++; }
      else if (i < n && (j === m || cells[(i + 1) * width + j] >= cells[i * width + j + 1])) add("remove", a[start + i++]);
      else add("add", b[start + j++]);
    }
  }
  add("equal", a.slice(endA).join(""));
  return { parts, coarse, changed: parts.some(p => p.type !== "equal") };
}

export type CleanupOptions = { trim: boolean; spaces: boolean; blankLines: boolean; joinLines: boolean; duplicates: boolean };
export function cleanText(text: string, options: CleanupOptions) {
  if (text.length > 100_000) throw new Error("10만 자까지 정리할 수 있어요.");
  let result = text.replace(/\r\n?/g, "\n").replace(/\u00ad/g, "");
  if (options.trim) result = result.split("\n").map(line => line.trim()).join("\n").trim();
  if (options.spaces) result = result.replace(/[\t \u00a0]+/g, " ");
  if (options.joinLines) result = result.split(/\n[\t ]*\n/).map(paragraph => paragraph.replace(/[\t ]*\n[\t ]*/g, " ")).join("\n\n");
  if (options.duplicates) {
    const seen = new Set<string>();
    result = result.split("\n").filter(line => !line.trim() || (!seen.has(line) && Boolean(seen.add(line)))).join("\n");
  }
  if (options.blankLines) result = result.replace(/\n(?:[\t ]*\n){2,}/g, "\n\n");
  return result;
}

export function randomInteger(maxExclusive: number) {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 0xffff_ffff) throw new Error("올바른 추첨 범위가 아니에요.");
  const range = 0x1_0000_0000, limit = range - range % maxExclusive, buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return buffer[0] % maxExclusive;
}
export function shuffled<T>(items: readonly T[], choose = randomInteger) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = choose(i + 1); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function parseEntries(text: string, deduplicate: boolean) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length > 1_000 || lines.some(s => s.length > 100)) throw new Error("항목은 1,000개까지, 한 항목은 100자까지 입력하세요.");
  return deduplicate ? [...new Set(lines)] : lines;
}
export function makeTeams<T>(entries: T[], count: number, choose = randomInteger) {
  if (!Number.isInteger(count) || count < 1 || count > entries.length) throw new Error("팀 수는 참여 인원 이내로 입력하세요.");
  const teams: T[][] = Array.from({ length: count }, () => []);
  shuffled(entries, choose).forEach((item, i) => teams[i % count].push(item));
  return teams;
}

export type BillPerson = { id: string; name: string };
export type BillExpense = { id: string; title: string; amount: number; payer: string; members: string[] };
export function splitBill(people: BillPerson[], expenses: BillExpense[]) {
  if (people.length < 2 || people.length > 30 || expenses.length < 1 || expenses.length > 100) throw new Error("2~30명, 지출 1~100개로 계산하세요.");
  const ids = new Set(people.map(p => p.id));
  if (ids.size !== people.length || people.some(p => !p.name.trim())) throw new Error("참여자 이름을 모두 입력하세요.");
  const rows = people.map(p => ({ ...p, paid: 0, share: 0, balance: 0 }));
  let total = 0;
  for (const [index, expense] of expenses.entries()) {
    if (!Number.isSafeInteger(expense.amount) || expense.amount < 1 || expense.amount > 1_000_000_000) throw new Error("지출 금액은 1~10억 원의 정수로 입력하세요.");
    if (!ids.has(expense.payer) || !expense.members.length || new Set(expense.members).size !== expense.members.length || expense.members.some(id => !ids.has(id))) throw new Error("결제자와 비용을 나눌 사람을 확인하세요.");
    total += expense.amount;
    rows.find(p => p.id === expense.payer)!.paid += expense.amount;
    const share = Math.floor(expense.amount / expense.members.length), remainder = expense.amount % expense.members.length;
    const order = expense.members.slice(index % expense.members.length).concat(expense.members.slice(0, index % expense.members.length));
    order.forEach((id, i) => { rows.find(p => p.id === id)!.share += share + Number(i < remainder); });
  }
  rows.forEach(row => { row.balance = row.paid - row.share; });
  const receivers = rows.filter(p => p.balance > 0).map(p => ({ id: p.id, left: p.balance }));
  const senders = rows.filter(p => p.balance < 0).map(p => ({ id: p.id, left: -p.balance }));
  const transfers: { from: string; to: string; amount: number }[] = [];
  let i = 0, j = 0;
  while (i < senders.length && j < receivers.length) {
    const amount = Math.min(senders[i].left, receivers[j].left);
    transfers.push({ from: senders[i].id, to: receivers[j].id, amount });
    senders[i].left -= amount; receivers[j].left -= amount;
    if (!senders[i].left) i++; if (!receivers[j].left) j++;
  }
  return { total, rows, transfers };
}

export type LabelSettings = { width: number; height: number; margin: number; gap: number };
export function labelLayout({ width, height, margin, gap }: LabelSettings) {
  if (![width, height, margin, gap].every(Number.isFinite) || width < 15 || height < 10 || margin < 0 || margin > 30 || gap < 0 || gap > 15) throw new Error("라벨 너비는 15mm 이상, 높이는 10mm 이상으로 입력하세요. 여백은 0~30mm, 간격은 0~15mm입니다.");
  const columns = Math.floor((210 - 2 * margin + gap + 1e-8) / (width + gap));
  const rows = Math.floor((297 - 2 * margin + gap + 1e-8) / (height + gap));
  if (columns < 1 || rows < 1 || columns * rows > 200) throw new Error("A4 안에 들어가고 한 장에 200개 이하가 되도록 크기를 조절하세요.");
  return { columns, rows, perPage: columns * rows };
}

export function textCsv(rows: (string | number)[][]) {
  return "\ufeff" + rows.map(row => row.map(value => {
    const text = typeof value === "string" && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");
}
