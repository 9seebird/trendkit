import type { Metadata } from "next";
import ToolPage, { toolMetadata } from "../_components/ToolPage";
import BusinessAudit from "./BusinessAudit";

const SLUG = "business-info-audit";
export const metadata: Metadata = toolMetadata(
  SLUG,
  "업체 정보 비교 — 네이버·카카오·예약 채널 정보 점검",
  "업주가 확인한 기준 정보와 네이버, 카카오, 숙소 예약 채널, 홈페이지의 업체명·주소·전화번호·운영시간 등을 비교하고 수정할 항목을 정리합니다.",
);

const FAQ = [
  { q: "링크만 넣으면 모든 정보를 자동으로 확인하나요?", a: "아닙니다. 카카오는 공식 API 키가 설정된 경우 이름으로 검색한 후보의 업체명·주소·전화번호를 불러옵니다. 같은 업체인지 직접 선택해야 하며, 영업시간·주차 등 API에 없는 정보와 다른 채널은 원본 페이지를 보고 입력합니다." },
  { q: "표기 차이가 나오면 그 채널 정보가 틀린 건가요?", a: "차이는 입력한 기준 정보와 채널 정보의 비교 결과입니다. 도로명·지번 주소, 시간 표현 방식, 입력 실수 등도 차이로 표시될 수 있습니다. 원본 페이지와 실제 운영 정보를 확인한 뒤 수정 여부를 결정하세요." },
  { q: "네이버 정보는 왜 직접 입력하나요?", a: "네이버 검색 API의 이용 조건 때문에 광고가 있는 이 비교 화면에서 API 검색 결과를 자동 판독·비교에 사용하지 않습니다. 네이버 지도에서 같은 업체인지 확인한 뒤 게시 정보를 직접 입력해 주세요." },
  { q: "정보를 어디서 수정하나요?", a: "네이버는 스마트플레이스, 카카오는 매장관리에서 업체 정보 수정 방법을 확인할 수 있습니다. 숙소 예약 채널은 해당 채널의 파트너센터나 관리 대행사에, 자체 홈페이지는 사이트 관리자에게 문의하세요." },
  { q: "입력한 정보가 저장되나요?", a: "기준 정보와 채널 입력값은 이 페이지에서만 유지되고 새로고침하면 사라집니다. 카카오 후보 조회를 누르면 검색어가 TrendKit 서버를 거쳐 카카오 로컬 API에 전달됩니다. 검색 결과를 서버에 저장하거나 캐싱하지 않습니다. 점검 목록은 복사해서 보관할 수 있습니다." },
];

export default function Page() {
  const kakaoLookupAvailable = Boolean(process.env.KAKAO_REST_API_KEY);
  return <ToolPage
    slug={SLUG}
    lead="우리 업체의 최신 정보와 네이버·카카오·예약 채널·홈페이지에 게시된 정보를 비교하세요. 표기 차이와 수정할 곳을 한눈에 정리할 수 있습니다."
    faq={FAQ}
    related={["clean-link", "text-diff", "trip"]}
    article={<>
      <h2>어떤 정보를 비교하나요?</h2>
      <p>업체명, 주소, 전화번호, 운영시간, 주차를 기본으로 비교합니다. 숙소는 입·퇴실 시간과 반려동물 동반 여부, 음식점·카페는 대표 메뉴와 가격도 확인할 수 있습니다. 먼저 업주가 확인한 기준 정보를 입력한 뒤 각 채널의 업체 페이지 링크와 게시 내용을 적어 주세요.</p>
      <h2>자동 조회가 가능한 범위</h2>
      <p><a href="https://developers.kakao.com/docs/ko/local/dev-guide" target="_blank" rel="noreferrer">카카오 로컬 API</a>는 장소명·주소·전화번호 등을 제공합니다. API 키가 설정되면 이름으로 검색한 후보를 보고 같은 업체인지 직접 선택할 수 있습니다. 후보를 바꾸면 이전 업체의 입력값이 섞이지 않게 교체됩니다. API 키가 없으면 카카오맵을 열어 직접 확인할 수 있습니다.</p>
      <p><a href="https://developers.naver.com/notice/article/33400" target="_blank" rel="noreferrer">네이버 검색 API 이용 조건</a>에 따라 이 광고형 비교 도구는 네이버 검색 결과를 API로 자동 반영하지 않습니다. 네이버 지도에서 업체를 직접 찾고 게시 정보를 입력합니다.</p>
      <p>여기어때·NOL·자체 홈페이지의 임의 페이지는 이 도구가 자동으로 읽지 않습니다. 해당 채널의 게시 정보를 직접 확인해 입력하면 같은 비교 결과를 만들 수 있습니다. 로그인이나 채널 수정은 이 도구에서 진행하지 않습니다.</p>
      <h2>차이가 나오면 이렇게 확인하세요</h2>
      <ol>
        <li>원본 링크를 열어 지금도 같은 정보가 게시되어 있는지 확인합니다.</li>
        <li>기준 정보가 실제 운영 내용과 맞는지 다시 확인합니다.</li>
        <li><a href="https://help.naver.com/service/30026/contents/20379?lang=ko" target="_blank" rel="noreferrer">네이버 스마트플레이스</a>나 <a href="https://kakaobusiness.gitbook.io/main/channel/run/mystore" target="_blank" rel="noreferrer">카카오 매장관리</a>의 공식 안내를 따라 수정합니다. 다른 채널은 파트너센터 또는 관리 대행사에 요청합니다.</li>
        <li>수정 뒤 채널 페이지에 실제로 반영됐는지 다시 확인합니다.</li>
      </ol>
      <p>이 결과는 고객의 실제 행동이나 검색 노출 원인을 증명하지 않습니다. 게시 정보가 방문·예약 판단에 혼선을 줄 가능성이 있는 항목을 점검하는 용도입니다.</p>
    </>}
  ><BusinessAudit kakaoLookupAvailable={kakaoLookupAvailable} /></ToolPage>;
}
