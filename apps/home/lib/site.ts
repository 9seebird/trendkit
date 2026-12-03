// 검색엔진용 사이트 정보 — 메타데이터·sitemap·robots·구조화 데이터가 같이 쓴다
import { URLS } from "./urls";

export const SITE = {
  url: URLS.home.replace(/\/$/, ""),
  name: "TrendKit",
  title: "TrendKit — 무료 온라인 도구·계산기·파일 변환",
  description:
    "설치 없이 쓰는 무료 온라인 도구 모음. 사진 표 엑셀 변환, 서명 만들기, 텍스트 비교, 이미지 압축, 더치페이·할인율 계산, 여행 준비물과 안내문 인쇄까지 브라우저에서 바로 이용하세요.",
  keywords: [
    "엑셀 병합", "엑셀 합치기", "PDF 편집", "PDF 병합", "PDF 수정", "워드클라우드 만들기",
    "키워드 트렌드", "뉴스 키워드 분석", "여행 코스 추천", "연봉 실수령액 계산기", "퇴직금 계산기",
    "연차 계산기", "글자수 세기", "HEIC JPG 변환", "QR코드 만들기", "날짜 계산기", "무료 웹 도구", "TrendKit",
  ],
};
