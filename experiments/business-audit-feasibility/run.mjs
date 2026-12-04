import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compareFields, parseVisitKorea, selectCandidates } from "./source-analysis.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(here, "../../../outputs/business-audit-feasibility-20261203");
const cases = [
  {
    id: "lotte", name: "롯데호텔 서울", query: "롯데호텔 서울", address: "서울특별시 중구 을지로 30", type: "lodging",
    pages: [
      { label: "롯데호텔 공식 호텔 찾기", kind: "official-browser", url: "https://app.lottehotel.com/global/ko/brands/hotel-search" },
      { label: "한국관광공사 VISITKOREA", kind: "tourism", url: "https://english.visitkorea.or.kr/svc/whereToGo/locIntrdn/rgnContentsView.do?vcontsId=98906" },
      { label: "Booking.com 숙소 페이지", kind: "probe", url: "https://www.booking.com/hotel/kr/lotte-seoul-seoul.ko.html" },
      { label: "여기어때 숙소 페이지", kind: "probe", url: "https://www.yeogi.com/domestic-accommodations/6674" },
    ],
  },
  {
    id: "ontherocks", name: "온더록스", query: "온더록스 관악구", address: "", type: "general",
    pages: [
      { label: "다이닝코드 업체 페이지", kind: "probe", url: "https://www.diningcode.com/profile.php?rid=vIG5VLPmJCI5" },
      { label: "공개 업체 소개 페이지", kind: "probe", url: "https://food.issue-economy.com/restaurant/88299" },
      { label: "업체 Linktree", kind: "probe", url: "https://linktr.ee/0ntherocks" },
    ],
  },
];

async function boundedText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "TrendKit-Local-Feasibility/0.1", Accept: "text/html" },
    cache: "no-store", signal: AbortSignal.timeout(9_000), redirect: "error",
  });
  if (response.status !== 200) return { status: response.status, text: "" };
  const type = response.headers.get("content-type") || "";
  if (!/text\/html/i.test(type)) return { status: response.status, text: "", note: "HTML 아님" };
  const reader = response.body?.getReader();
  if (!reader) return { status: response.status, text: "", note: "본문 없음" };
  const chunks = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 750_000) throw new Error("750KB 제한 초과");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return { status: response.status, text: Buffer.concat(chunks).toString("utf8") };
}

async function kakaoViaTrip(testCase) {
  // Existing user-owned Trip service is only a temporary local research source.
  const endpoint = testCase.type === "lodging" ? "/api/trip/hotels" : "/api/find";
  const url = new URL(endpoint, "https://trip.trendkit.app");
  url.searchParams.set("q", testCase.query);
  if (testCase.type !== "lodging") url.searchParams.set("limit", "5");
  const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Trip 검색 HTTP ${response.status}`);
  const data = await response.json();
  if (testCase.type === "lodging") {
    if (data.status !== "ok" || !Array.isArray(data.items)) throw new Error(`Trip 숙소 검색: ${data.status || "응답 오류"}`);
    return data.items.map((row) => ({ name: row.name, address: row.addr, phone: "", url: row.kakao_url })).filter((row) => row.name && row.address);
  }
  if (!Array.isArray(data.outside)) throw new Error("Trip 일반 업체 검색 결과가 없습니다.");
  return data.outside.map((row) => ({ name: row.name, address: row.addr, phone: row.phone || "", url: row.url })).filter((row) => row.name && row.address);
}

async function officialBrowserText(url) {
  const moduleName = process.env.TRENDKIT_FEASIBILITY_PLAYWRIGHT;
  if (!moduleName) return { status: "browser-unavailable", text: "", note: "브라우저 실행기 경로 미설정" };
  const { chromium } = await import(pathToFileURL(moduleName).href);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const context = await browser.newContext({ locale: "ko-KR", viewport: { width: 1280, height: 800 } });
    await context.route("**/*", (route) => {
      const type = route.request().resourceType();
      if (["image", "font", "media"].includes(type) || /google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms/.test(route.request().url())) return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    if (response?.status() !== 200) return { status: response?.status() || "no-response", text: "" };
    await page.getByText("더그랜드롯데 서울", { exact: true }).first().waitFor({ timeout: 12_000 });
    return { status: 200, text: await page.locator("body").innerText() };
  } finally { await browser.close(); }
}

function officialLotte(text) {
  const start = text.indexOf("더그랜드롯데 서울");
  if (start < 0) return {};
  const block = text.slice(start, start + 190);
  const times = block.match(/체크인\/아웃\s*(\d{1,2}:\d{2})\s*\/\s*(\d{1,2}:\d{2})/);
  return {
    name: "더그랜드롯데 서울",
    address: block.match(/서울특별시\s+중구\s+을지로\s*30/)?.[0] || "",
    checkin: times?.[1] || "", checkout: times?.[2] || "",
    phone: block.match(/0\d{1,2}-\d{3,4}-\d{4}/)?.[0] || "",
  };
}

async function inspect(testCase) {
  const result = { id: testCase.id, name: testCase.name, query: testCase.query, address: testCase.address, candidates: [], pages: [], comparison: [], errors: [] };
  try { result.candidates = selectCandidates(await kakaoViaTrip(testCase), testCase.name, testCase.address); }
  catch (error) { result.errors.push(`카카오 후보: ${error.message}`); }
  for (const page of testCase.pages) {
    try {
      const fetched = page.kind === "official-browser" ? await officialBrowserText(page.url) : await boundedText(page.url);
      const values = page.kind === "official-browser" ? officialLotte(fetched.text) : page.kind === "tourism" ? parseVisitKorea(fetched.text) : {};
      result.pages.push({ label: page.label, url: page.url, status: fetched.status, note: fetched.note || (fetched.status === 200 && !Object.keys(values).length ? "자동 비교할 구조화 항목 미확인" : ""), values });
    } catch (error) {
      result.pages.push({ label: page.label, url: page.url, status: "unavailable", note: String(error.message).slice(0, 100), values: {} });
    }
  }
  if (testCase.id === "lotte") result.comparison = compareFields(result.pages[0]?.values || {}, result.pages[1]?.values || {});
  return result;
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const valueRows = (values) => Object.entries(values).filter(([, value]) => value).map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join("");
function renderCase(item) {
  const candidates = item.candidates.map((candidate) => `<li>${candidate.url ? `<a href="${esc(candidate.url)}" target="_blank" rel="noopener noreferrer">${esc(candidate.name)}</a>` : `<strong>${esc(candidate.name)}</strong>`}<span>${esc(candidate.address)}</span>${candidate.phone ? `<small>${esc(candidate.phone)}</small>` : ""}<b class="${candidate.addressMatch ? "same" : "unknown"}">${candidate.addressMatch ? "입력 주소와 도로명 일치" : "주소 직접 확인"}</b></li>`).join("");
  const pages = item.pages.map((page) => `<article class="source"><div><h4><a href="${esc(page.url)}" target="_blank" rel="noopener noreferrer">${esc(page.label)} ↗</a></h4><span class="status">${esc(page.status)}</span></div>${page.note ? `<p>${esc(page.note)}</p>` : ""}<dl>${valueRows(page.values)}</dl></article>`).join("");
  const compared = item.comparison.map((row) => `<tr><th>${esc(row.label)}</th><td>${esc(row.left || "—")}</td><td>${esc(row.right || "—")}</td><td><b class="${esc(row.status)}">${esc(row.status === "same" ? row.key === "address" ? "도로명·번호 일치" : "값 일치" : row.status === "different" ? "표기 차이 · 확인 필요" : "비교 전")}</b></td></tr>`).join("");
  return `<section class="case"><div class="case-head"><div><small>${item.id === "lotte" ? "숙소" : "일반 업체"}</small><h2>${esc(item.name)}</h2><p>검색어: ${esc(item.query)}${item.address ? ` · 기준 주소: ${esc(item.address)}` : " · 기준 주소 미지정"}</p></div></div>${item.errors.map((x) => `<p class="error">${esc(x)}</p>`).join("")}<h3>실시간 카카오 후보</h3><p class="hint">기존 여행 서비스의 카카오 조회를 임시로 재사용했습니다. 같은 이름의 다른 주소를 자동으로 합치지 않습니다.</p><ul class="candidates">${candidates || "<li>후보 없음 또는 조회 실패</li>"}</ul><h3>공개 페이지 접근·판독</h3><div class="sources">${pages}</div>${compared ? `<h3>자동 필드 비교</h3><div class="table-wrap"><table><thead><tr><th>항목</th><th>롯데호텔 공식</th><th>VISITKOREA</th><th>상태</th></tr></thead><tbody>${compared}</tbody></table></div>` : "<p class=\"hint\">동명 후보의 주소가 달라 비교할 업체를 먼저 선택해야 합니다.</p>"}</section>`;
}

const results = [];
for (const testCase of cases) results.push(await inspect(testCase));
const report = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TrendKit 업체 정보 자동 비교 가능성</title><style>
:root{font-family:system-ui,-apple-system,sans-serif;color:#15223d;background:#f4f7fb}*{box-sizing:border-box}body{margin:0}main{max-width:1100px;margin:auto;padding:32px 18px 80px}header{background:#10294e;color:white;padding:36px 18px}header>div{max-width:1100px;margin:auto}h1{margin:5px 0 10px;font-size:clamp(25px,5vw,30px);word-break:keep-all}h2{margin:0;font-size:25px}h3{margin:26px 0 8px;font-size:18px}h4{margin:0;font-size:15px}p{line-height:1.55}a{color:#1559b2}header p{color:#d9e9ff}.case{background:white;border:1px solid #dbe5f0;border-radius:18px;padding:24px;margin:22px 0;box-shadow:0 8px 28px #113b6910}.case-head{border-bottom:1px solid #e5ecf4;padding-bottom:14px}.case-head small{color:#4d6590;font-weight:700}.case-head p{margin:8px 0;color:#52647b}.hint{color:#5b6b81;font-size:14px}.candidates{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}.candidates li,.source{border:1px solid #e1e8f2;border-radius:12px;padding:14px;background:#fbfdff}.candidates li{display:grid;gap:5px}.candidates span{font-size:14px}.candidates small{color:#617084}.sources{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:10px}.source>div:first-child{display:flex;justify-content:space-between;gap:10px}.source p{font-size:13px;color:#6b4b2b}.source dl{margin:10px 0 0}.source dl div{display:flex;gap:10px;padding:4px 0;border-top:1px solid #edf1f6}.source dt{min-width:75px;color:#5d6c7f}.source dd{margin:0;overflow-wrap:anywhere}.status{font-weight:700;color:#5b6b81}.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:620px}th,td{border:1px solid #dfe7f0;padding:10px;text-align:left;vertical-align:top}th{background:#f5f8fc}b.same{color:#147348}b.different,.error{color:#ac3b2e}b.unknown{color:#6c5c35}.candidates b{font-size:12px}.note{padding:18px;border:1px solid #cbd9e9;background:#edf5ff;border-radius:12px}
</style></head><body><header><div><small>LOCAL FEASIBILITY · 2026-12-03</small><h1>업체 정보 자동 비교 가능성</h1><p>이름 검색 → 후보 분리 → 공개 페이지 접근 → 실제 읽힌 항목만 비교한 로컬 실험입니다. 운영 서비스에 연결되지 않았습니다.</p></div></header><main><div class="note"><b>판독 기준</b><p>주소·이름이 같은 업체인지 확인하기 전에는 서로 다른 후보의 값을 섞지 않습니다. HTTP 202/403/503은 수집 성공이 아닙니다. ‘표기 차이’도 오류 확정이 아니라 원본 확인 대상입니다.</p></div>${results.map(renderCase).join("")}<p class="hint">실험 데이터는 실행 시점의 응답입니다. 상세 HTML 원문이나 API 키를 저장하지 않았습니다.</p></main></body></html>`;
await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "result.json"), JSON.stringify({ generatedAt: new Date().toISOString(), cases: results }, null, 2));
await writeFile(path.join(outputDir, "index.html"), report);
console.log(path.join(outputDir, "index.html"));
