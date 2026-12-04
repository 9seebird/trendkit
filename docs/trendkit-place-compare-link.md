# 독립 업체 정보 자동 비교 시험판 연결

`apps/home/lib/catalog.ts`의 `place-compare`는 `trendkit.app/tools`에 표시되는 외부 도구 카드다. 실제 앱은 별도 비공개 저장소 `9seebird/place-compare-lab`의 `web/`에서 빌드되고 Vercel 프로젝트 `place-compare-lab`의 `https://place-compare-lab.vercel.app/`에 배포된다. 홈 사이트는 `apps/home/lib/urls.ts`의 `URLS.placeCompare`로 연결한다. 기존 `/tools/business-info-audit`는 업주 기준값과 채널 값을 직접 입력하는 별도 도구이며 대체하지 않는다.

공개 시험판은 카카오 장소검색 공식 API의 이름·주소·전화 후보와 확인한 공개 HTTPS 페이지의 명시값을 비교한다. 동명 후보는 사용자가 고르고, 선택한 후보와 도로명 건물번호·지번이 다른 외부 출처는 `동일 업체 확인 필요`로 분리한다. 네이버 지도 원문에서 사용자가 확인한 장소 URL·주소·전화는 `네이버 지도 · 사용자 확인` 출처로 추가할 수 있다. 네이버 자동 검색·지도 브라우저 수집은 공개판에서 실행하지 않는다. 로컬 Python·Chrome 실험은 독립 저장소 루트에 남아 있으며 사이트에서 호출하지 않는다.

카카오 키는 **별도** Vercel 프로젝트 Production 환경변수 `KAKAO_REST_API_KEY`에만 설정한다. TrendKit 홈 환경변수 또는 Git에 복사하지 않는다. 키가 없으면 앱에서 `API 키 미설정`으로 표시한다. 공개 시험판은 검색 결과와 외부 페이지 값을 영구 저장하거나 서버 캐시하지 않으며, `robots: noindex` 상태다.

2026-12-04 확인: 독립 앱의 production URL `GET /` 200, 실제 카카오 API로 보드람치킨 난곡점의 카카오·다이닝코드·114On 3개 출처 수집 성공. 온더록스는 카카오 동명 후보 2곳이 서로 다른 도로명 주소로 나와 선택을 요구하고, 한 지점을 고르면 주소가 다른 외부 출처는 비교에서 제외됐다. 독립 앱 Node 검사 6개·빌드·PC 1280px/모바일 390px 화면을 확인했다. `trendkit.app/tools` 운영 배포 후 PC/390px에서 카드 표시·새 창 이동·독립 앱 감성코끼리 3개 출처 조회를 확인했다.
