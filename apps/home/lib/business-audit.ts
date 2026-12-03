export type BusinessKind = "general" | "lodging" | "restaurant";
export type Channel = "naver" | "kakao" | "yeogi" | "nol" | "website" | "other";
export type FieldKey = "name" | "address" | "phone" | "hours" | "parking" | "checkin" | "pets" | "menu";
export type Values = Record<FieldKey, string>;
export type PlaceCandidate = { name: string; address: string; phone: string; detailUrl: string; category: string };

export const EMPTY_VALUES: Values = {
  name: "", address: "", phone: "", hours: "", parking: "", checkin: "", pets: "", menu: "",
};

export const FIELDS: { key: FieldKey; label: string; kinds: BusinessKind[]; impact: string }[] = [
  { key: "name", label: "업체명", kinds: ["general", "lodging", "restaurant"], impact: "검색 결과에서 다른 업체로 오인할 수 있습니다." },
  { key: "address", label: "주소", kinds: ["general", "lodging", "restaurant"], impact: "방문자가 다른 위치로 길찾기를 할 수 있습니다." },
  { key: "phone", label: "전화번호", kinds: ["general", "lodging", "restaurant"], impact: "문의나 예약 전화가 다른 번호로 연결될 수 있습니다." },
  { key: "hours", label: "영업·운영시간", kinds: ["general", "lodging", "restaurant"], impact: "방문 가능 시간을 다르게 이해할 수 있습니다." },
  { key: "parking", label: "주차", kinds: ["general", "lodging", "restaurant"], impact: "차량 방문 계획에 혼선이 생길 수 있습니다." },
  { key: "checkin", label: "입·퇴실 시간", kinds: ["lodging"], impact: "도착·퇴실 계획을 다르게 잡을 수 있습니다." },
  { key: "pets", label: "반려동물 동반", kinds: ["lodging"], impact: "동반 가능 여부를 잘못 이해할 수 있습니다." },
  { key: "menu", label: "대표 메뉴·가격", kinds: ["restaurant"], impact: "메뉴나 가격을 다르게 예상할 수 있습니다." },
];

export const CHANNELS: { key: Channel; label: string; guide?: string; guideLabel?: string }[] = [
  { key: "naver", label: "네이버", guide: "https://help.naver.com/service/30026/contents/20379?lang=ko", guideLabel: "스마트플레이스 정보 수정 안내" },
  { key: "kakao", label: "카카오", guide: "https://kakaobusiness.gitbook.io/main/channel/run/mystore", guideLabel: "카카오 매장관리 안내" },
  { key: "yeogi", label: "여기어때" },
  { key: "nol", label: "NOL·야놀자" },
  { key: "website", label: "자체 홈페이지" },
  { key: "other", label: "기타 채널" },
];

export type AuditStatus = "different" | "same" | "no-baseline" | "not-entered";

function normalized(value: string, key: FieldKey) {
  const clean = value.normalize("NFKC").trim().toLocaleLowerCase("ko-KR");
  if (key === "phone") return clean.replace(/[^0-9]/g, "");
  return clean.replace(/[\s·.,()\[\]{}\-_]/g, "");
}

export function compareField(key: FieldKey, baseline: string, listed: string): AuditStatus {
  if (!baseline.trim()) return "no-baseline";
  if (!listed.trim()) return "not-entered";
  return normalized(baseline, key) === normalized(listed, key) ? "same" : "different";
}

export function applyPlaceCandidate(values: Values, imported: FieldKey[], candidate: PlaceCandidate, previous: PlaceCandidate | null = null) {
  const samePlace = previous?.name === candidate.name && previous?.address === candidate.address && previous?.detailUrl === candidate.detailUrl;
  const next = samePlace ? { ...values } : { ...EMPTY_VALUES };
  if (samePlace) for (const field of imported) next[field] = "";
  next.name = candidate.name;
  next.address = candidate.address;
  if (candidate.phone) next.phone = candidate.phone;
  return { values: next, imported: (candidate.phone ? ["name", "address", "phone"] : ["name", "address"]) as FieldKey[] };
}

export function safeSourceUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    if (!url.hostname || url.hostname === "localhost" || url.hostname.endsWith(".localhost")) return null;
    return url.href;
  } catch { return null; }
}
