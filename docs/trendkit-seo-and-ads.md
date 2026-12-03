# 검색 노출·광고 배치 유지보수

2026-12-03 로컬 구현·검증 기록. 이 문서 작성 시 운영 배포는 하지 않았다.

## 검색 페이지

- `apps/home/lib/tool-guides.ts`에 일상 도구 22개의 검색 제목·설명과 화면에 보이는 사용 순서·합성 예시·제약·추가 FAQ를 둔다. `_components/ToolGuide.tsx`와 `_everyday/EverydayPage.tsx`가 서버 렌더링한다. 지원하지 않는 기능이나 확인하지 않은 효과를 검색어 때문에 추가하지 않는다.
- `toolMetadata()`는 canonical, 도구별 Open Graph와 Twitter 제목·설명을 함께 만든다. 홈페이지 제목·소개도 현재 무료 도구 서비스와 맞췄다.
- `app/sitemap.ts`는 공개 주소 37개다. 실제 콘텐츠 수정일 근거가 없어 매 요청 시각을 넣던 `lastModified`를 제거했다. 관리자·API·개인 대기방은 공개 sitemap에 추가하지 않는다.
- FAQ 구조화 데이터는 화면의 실제 질문·답변과 일치시킨다. 검색 순위·색인 생성·FAQ 리치 결과·광고 승인을 보장하지 않는다. 나머지 기존 도구의 설명은 유지했다.

## 현재 광고 구성

| 화면 | 위치 | 유형·수량 |
| --- | --- | --- |
| 홈 | 소개 영역 다음, 새 도구 목록 앞 | 애드핏 배너 1개 |
| 전체 도구 | 첫 8개 카드 다음. 검색 결과가 8개 이하면 결과 뒤 | 애드핏 배너 1개 |
| 도구 상세 | 사용 영역 뒤, 사용 설명 앞 | 애드핏 배너 1개 |
| 홈의 향후 애드센스 | 새 도구 목록 뒤, 전체 도구 목록 앞 | 승인 후 명시적으로 켜는 반응형 디스플레이 1개 |

승인된 **trendkit.app 매체** 단위를 `lib/ads.ts`에서 관리한다.

| 실제 가용 폭 | 단위 | 크기 |
| --- | --- | --- |
| 728px 이상 | `DAN-jOpDNz4ve9XF9oWQ` | 728×90 |
| 320~727px | `DAN-TcVxmySMIFIuin4t` | 320×100 |
| 320px 미만 | 요청하지 않음 | — |

사용자가 따로 만든 `DAN-Iz3fUvZurAS4ouew`와 `DAN-Q2CuItxJfU2b94tB`를 없애거나 임의로 다른 매체에 쓰지 않았다. 승인된 모든 단위를 한 페이지에 넣을 필요는 없다. 현재 홈·목록·상세는 같은 단위를 공유하므로 단위 보고서도 합산된다. 페이지별 성과를 분리하려면 승인 매체 안에서 위치별 단위를 발급하고 그 실제 코드를 연결한다. 새 단위 자체가 단가를 높이지는 않는다.

`AdFitAd`는 최초로 들어갈 수 있는 크기를 고른 다음 **크기 변경으로 새 광고를 요청하지 않는다**. 나중에 폭이 부족해지면 기존 배너를 숨긴다. 새 크기의 광고는 다음 페이지 진입·새로고침에서 고른다. 목록 검색은 슬롯을 다시 만들지 않는다. SDK는 `trendkit.app`에서만 부르고, localhost·Vercel Preview에서는 실제 광고 요청을 하지 않는다. 광고 표기와 24~32px 간격을 두고, 인쇄에서는 제외한다. 작은 화면에서는 컨테이너 좌우 여백을 풀어 실제 320px을 확보한다.

## 애드센스 승인 전·후

- 승인 전에는 `NEXT_PUBLIC_ADSENSE_ENABLED`를 설정하지 않거나 `false`로 둔다. 클라이언트 ID만 있다고 광고 SDK·광고 요청을 실행하지 않는다. 기존 `google-adsense-account` 소유 확인 메타 태그는 유지한다.
- 승인 후 실제 발급받은 값을 Vercel **Production**에 설정하고 다시 빌드·배포한다.

```dotenv
NEXT_PUBLIC_ADSENSE_ENABLED=true
NEXT_PUBLIC_ADSENSE_CLIENT_ID=실제_발급받은_클라이언트_ID
NEXT_PUBLIC_ADSENSE_SLOT_ID=실제_발급받은_반응형_디스플레이_단위_ID
```

공개 환경변수이므로 광고 ID만 넣는다. API 비밀 키를 넣지 않는다. `canShowAdSense()`는 명시적 활성화·client·slot·운영 hostname·홈 경로를 모두 확인한다. 현재 코드는 홈의 수동 슬롯 하나만 준비했다. 애드핏과의 사이에는 새 도구 콘텐츠가 있고, 같은 영역에 두 광고를 겹치지 않는다. 이 설정만으로 Google 계정의 자동 광고 배치까지 통제할 수는 없으므로 승인 후 AdSense의 자동 광고 설정도 확인한다. 수동 배치를 유지하려면 자동 광고를 끈다.

Google은 다른 광고 네트워크와의 병행을 허용한다. 두 회사 광고를 합쳐 콘텐츠보다 광고가 많아지지 않도록 하고, 메뉴·다운로드·계산 버튼과 혼동되는 배치는 피한다. 애드핏의 미충전 대체 광고로 다른 광고사를 넣는 경우에는 공식 SDK의 같은 크기·비동기 지침을 별도로 따른다. 이번에는 대체 광고 연동을 추가하지 않았다.

## 검증과 반영

실제 광고를 클릭하거나 테스트 노출을 반복하지 않는다. 로컬에서 다음을 실행한다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
npm run build --workspace=apps/home
node --experimental-strip-types --test apps/home/tests/ads.mjs apps/home/tests/quick-tools.mjs apps/home/tests/saved-work-and-images.mjs
npm run start --workspace=apps/home -- -p 3197
```

별도 터미널에서:

```sh
cd /Users/axteam/Documents/Codex/trendkit
node --experimental-strip-types apps/home/tests/seo.mjs
```

검증 결과: production build·타입 검사 성공, 단위/기존 기능 테스트 13건, 공개 페이지 37개와 사용 안내 22개·canonical·제목·description·JSON-LD·noindex 관리자·404 검사 통과. Chrome에서 데스크톱과 360px 화면, 모바일 실제 가용 폭 345px·320px 배너 선택·페이지 가로 넘침 없음·목록 검색 후 슬롯 1개·로컬 SDK 요청 0개를 확인했다. 실제 소재 노출과 수익은 배포 후 확인해야 한다.

아래는 현재 main 작업을 사용자가 업로드하는 명령이다. 다른 작업 변경은 먼저 `git status --short`로 확인한다. 무관한 미추적 스킬 폴더는 추가하지 않는다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
git status --short
git add apps/home docs/trendkit-seo-and-ads.md .agents/skills/trendkit-site-tool/SKILL.md
git commit -m "Improve tool search content and ad placements"
git push origin main
```

기존 연결상 `main` push가 Vercel `trendkit-home` 배포를 시작한다. Vercel이 Ready인지 확인하고 공개 홈·도구 목록·상세에서 소재가 표시되는지 각 화면을 한 번 확인한다. 별도 Ubuntu 작업은 없다. Search Console에서는 새 sitemap 읽기와 URL 검사의 Google 선택 canonical을 확인하고, 핵심 도구만 색인 생성을 요청한다. 순위·유입·실제 노출률은 배포 직후 수치로 판단하지 말고 같은 기간·기기 조건으로 비교한다.

중앙 스킬 사본은 별도 저장소에 있으므로 함께 업로드한다. 다른 스킬·미추적 자료는 포함하지 않는다.

```sh
cd /Users/axteam/Documents/Codex/my-ai-skills
git add skills/trendkit/trendkit-site-tool/SKILL.md skills/trendkit/trendkit-trip/SKILL.md
git commit -m "Update TrendKit SEO and advertising workflows"
git push origin main
```

이번 중앙 스킬 검증: 카탈로그 생성·링크 검사 오류 0개, 설치/복원 테스트 9건 통과, 프로젝트·중앙 사본 4개 모두 quick_validate 통과.

## 공식 근거

- [Google SEO 기본 가이드](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [제목 링크 작성](https://developers.google.com/search/docs/appearance/title-link)
- [sitemap·신뢰할 수 있는 lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [AdFit 공식 Web SDK](https://github.com/adfit/adfit-web-sdk)
- [AdSense와 다른 광고 네트워크 병행](https://support.google.com/adsense/answer/9728)
- [AdSense 광고 배치 권장사항](https://support.google.com/adsense/answer/1282097)
- [Google 게시자 정책](https://support.google.com/adsense/answer/10502938)
