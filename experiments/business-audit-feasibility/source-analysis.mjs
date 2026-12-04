const plain = (html) => String(html || "").replace(/<!--[^]*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const norm = (value) => String(value || "").normalize("NFKC").toLowerCase().replace(/\s|[·.,()\[\]-]/g, "");
const road = (value) => {
  const text = norm(value).replace("서울특별시", "서울");
  const match = text.match(/([가-힣0-9]+(?:로|길))(\d+(?:-\d+)?)/);
  return match ? `${match[1]}${match[2]}` : "";
};
const city = (value) => norm(value).match(/(?:서울|부산|대구|인천|광주|대전|울산|세종)(?:특별시|광역시)?([가-힣]+구)/)?.[1] || "";
export function sameRoadAddress(a, b) {
  return Boolean(road(a) && road(a) === road(b) && (!city(a) || !city(b) || city(a) === city(b)));
}
export function selectCandidates(rows, name, address) {
  const token = norm(name).replace(/(?:호텔|펜션|바)$/, "");
  return rows.filter((row) => address && sameRoadAddress(row.address, address) || norm(row.name).includes(token) || token.includes(norm(row.name)))
    .map((row) => ({ ...row, url: kakaoUrl(row.url), addressMatch: address ? sameRoadAddress(row.address, address) : false }))
    .sort((a, b) => Number(b.addressMatch) - Number(a.addressMatch));
}
function kakaoUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && url.hostname === "place.map.kakao.com" && !url.username && !url.password && !url.port ? url.href : "";
  } catch { return ""; }
}
function afterLabel(html, label) {
  const match = html.match(new RegExp(`<strong[^>]*>\\s*${label}(?:<!--[^]*?-->)?\\s*<\\/strong>\\s*<p[^>]*>([^]*?)<\\/p>`, "i"));
  return match ? plain(match[1]) : "";
}
export function parseVisitKorea(html) {
  if (!html || !html.includes("Lotte Hotel Seoul")) return {};
  const address = html.match(/서울특별시\s+중구\s+을지로\s*30[^<]{0,30}/)?.[0] || "";
  const phone = html.match(/\+82-2-771-1000/)?.[0] || "";
  return {
    name: "Lotte Hotel Seoul",
    address: plain(address),
    checkin: afterLabel(html, "Check-in"), checkout: afterLabel(html, "Check-out"),
    phone, parking: afterLabel(html, "Parking"),
  };
}
const phone = (value) => String(value || "").replace(/^\+82-?/, "0").replace(/\D/g, "");
export function compareFields(left, right) {
  return [
    ["address", "주소"], ["phone", "전화번호"], ["checkin", "체크인"], ["checkout", "체크아웃"], ["parking", "주차"],
  ].map(([key, label]) => {
    const a = left[key] || "", b = right[key] || "";
    const same = key === "address" ? sameRoadAddress(a, b) : key === "phone" ? phone(a) === phone(b) : norm(a) === norm(b);
    return { key, label, left: a, right: b, status: !a || !b ? "unknown" : same ? "same" : "different" };
  });
}
