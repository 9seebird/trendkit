---
name: trendkit-site-tool
description: Add or maintain a browser-based utility on TrendKit's Next.js home site, including catalog, SEO, official guidance, and local validation.
---

# TrendKit site tools

Use this workflow for a new tool served from `trendkit.app/tools/*`.

## Map the existing entry points

- `apps/home/lib/tools.ts` holds metadata, search keywords, category, and slug for first-party tools.
- `apps/home/lib/catalog.ts` combines first-party tools and linked services. Set `CATALOG_ORDER` to change the shared card order. The first four entries appear at the top of the home page, the first eight in its full-view tool grid, and the first six in the footer. The `/tools` page shows all entries.
- `apps/home/app/tools/<slug>/page.tsx` owns the server-rendered page, metadata, article, and FAQ. Reuse `ToolPage` and `toolMetadata` from `apps/home/app/tools/_components/ToolPage.tsx`.
- `apps/home/app/tools/<slug>/<Component>.tsx` holds client-side interactions.
- `apps/home/app/tools/tools.css` contains shared tool styles. Prefix new feature styles to avoid collisions.
- `apps/home/app/sitemap.ts` builds tool URLs from `TOOLS`; adding a valid slug to `apps/home/lib/tools.ts` adds the route to the sitemap.
- `apps/home/app/tools/page.tsx` owns the catalog page title, description, and common FAQ.

For a separately hosted tool, put its public URL in `apps/home/lib/urls.ts` and add an external card in `apps/home/lib/catalog.ts`. The API key checker links to `https://keys.trendkit.app/` immediately after `subscription-cancel` in `CATALOG_ORDER`. Keep its implementation and administrator URL in the separate private project.

## Add or update a tool

1. State the visitor's task and the success state in plain language.
2. For service policies, verify claims and destination URLs against official provider documentation. Keep links to the source beside the related instructions. Do not claim to read account-specific plans, prices, dates, or states unless the app actually does so.
3. Add the tool's metadata and Korean search phrases to `apps/home/lib/tools.ts`.
4. Add a catalog category if the existing groups do not fit. Add the tool key to `CATALOG_ORDER` when it needs a specific position. Tools without an assigned position appear after the ranked entries.
5. Create the route page and interactive component. Put substantial explanatory text and FAQ in the server-rendered page so search crawlers can read it.
6. Reuse the shared ad, related-tool, breadcrumb, and footer placement from `ToolPage`.
7. Update catalog page copy when it would otherwise omit the new tool or misdescribe its behavior.

For subscription cancellation guidance, treat service cancellation and payment-channel cancellation as separate paths. Include App Store, Google Play, direct billing, partner billing, and an unknown-billing path. Make clear that visitors finish cancellation on the provider's site and verify the renewal status there. Keep refunds separate from stopping future renewals.

The service suggestions and curated instructions come from `apps/home/lib/subscription-guides.ts`. Add a canonical name, category, and common Korean/English aliases there. The service picker in `SubscriptionFinder.tsx` filters the registry by category and by partial names or aliases. Update the subscription tool metadata in `apps/home/app/tools/subscription-cancel/page.tsx` and search keywords in `apps/home/lib/tools.ts` when adding a provider. Confirm each account-management and support link on the provider's official site, and keep trial wording conditional because eligibility and billing dates are account-specific. Names absent from the registry remain typeable and open a user-initiated web search query; the app does not crawl accounts or automatically verify search results. Keep an in-page reminder to confirm that the result belongs to the provider or billing partner.

## 도구 상세 하단 광고

- trendkit.app의 도구 상세는 ToolPage에서 공통 AdFitAd 배너를 한 번 넣는다. 도구 사용 영역과 설명 사이에 배치한다.
- 홈과 도구 상세는 승인된 trendkit 매체의 PC 하단(728×90), 모바일 하단(320×100) 광고단위를 공유한다. 광고단위별 보고서에서 홈과 도구 노출은 함께 집계된다. 별도로 집계할 때만 매체 안에 도구용 광고단위를 발급한다.
- AdFitAd는 배너 컨테이너 폭을 확인한 뒤 해당 크기의 광고단위를 설정하고 trendkit.app에서만 카카오 스크립트를 불러온다. 배너가 들어갈 폭이 부족하면 광고를 호출하지 않는다. 320px 도구 상세 화면에서는 본문 좌우 여백을 활용해 전체 크기를 확보한다.
- 로컬 검증에서는 PC·모바일 크기, 도구 간 이동 시 슬롯 수, 미리보기 호스트에서의 SDK 호출 차단을 확인한다. 실제 소재 노출은 운영에서 확인하며 테스트 광고를 클릭하지 않는다.

## 도구 UI와 긴 데이터 표시

- UI 개편 시 프로젝트 `docs/trendkit-ui-review.md`를 참고한다. 내부 도구는 ToolPage의 `.tk-workspace`와 `tools.css`를 공유한다. 별도 도메인의 PDF·엑셀·여행·키 점검 등의 UI까지 같은 변경이 적용됐다고 설명하지 않는다.
- `_components/Workspace.tsx`의 `TextEditor`는 높이가 제한된 원문과 같은 상태를 쓰는 native dialog 확대 편집·보기를 제공한다. 기존 글자 제한을 보존하고 읽기 전용 결과·Escape·좁은 화면 닫기 버튼을 확인한다.
- `CollectionView`는 검색·페이지를 위한 표시 계층이다. 계산·내보내기에 페이지 배열을 재사용하지 않는다. `reveal`은 추가·새 데이터 반영 시에만 새 객체로 전달해 해당 행의 페이지를 열며, 셀 편집 중 매 렌더마다 요청하지 않는다. 사진 표는 원본 행 인덱스로 수정·삭제한다.
- 짐은 사람·분류·상태 필터와 압축된 목록을 사용한다. 기존 packing 저장 키·스냅샷을 유지하고 전체 복사·인쇄는 현재 필터/페이지와 분리한다. 공용 짐의 체크·담당자·삭제에 각각 자리를 주고 작은 화면은 두 줄로 배치한다.
- 카드 그리드는 `align-items:start`, 내부 stack은 `align-content:start`를 유지해 빈 공간이 늘어나지 않게 한다. 긴 표는 한정된 스크롤 영역, 큰 목록은 검색·페이지, 부가 설정·긴 메모는 접기를 사용한다. 기본 리스트는 12개, 보증/변환/응답은 8개, 사진 표는 20행이며 사용자가 표시 개수를 늘릴 수 있다.
- 검증은 PC·320~360px·필요 시 태블릿에서 긴 이름/연속 문자열/큰 데이터와 키보드 확대 편집을 확인한다. 표 다음 페이지 수정과 전체 CSV, 추첨 전체 보존, 체크·담당자 페이지 왕복을 확인한다. 기본 화면 점검과 파일/DB/인쇄 전체 흐름 검증을 구분해 기록한다. 승인 광고 SDK는 운영 도메인에서만 호출하는 기존 규칙을 유지한다.

## 밝은 공통 테마

- 시각 디자인 변경은 프로젝트 `docs/trendkit-light-theme.md`를 참고한다. `styles/globals.css`의 흰 페이지/카드, 옅은 보조 배경, 짙은 본문, 파란 CTA·선택 상태 토큰을 공유한다. 머리말·푸터에 회갈색 배경이나 검은 푸터를 개별 하드코딩해 다시 섞지 않는다.
- 공통 `ToolCard`는 PC에서 세로 정보 순서, 560px 이하에서 아이콘 옆 글 배치를 사용한다. 설명은 화면에서 두 줄로 제한하되 전체 내용을 DOM에 남긴다. 별표는 링크 밖의 독립 버튼이며 기존 저장 키를 보존한다.
- `CatalogGrid`의 검색/개인 모음 패널과 분류 버튼 줄을 구분한다. 검색어 지우기를 유지하고 카드 순서·별칭·분류 개수·즐겨찾기·최근 사용의 동작을 함께 확인한다. `BrandMark.tsx`는 머리말/푸터 공통 SVG다.
- 머리말 높이와 콘텐츠 상단 간격은 `--nav-height`로 연결한다. 메뉴는 모바일 링크·Escape로 닫힌다. 320~360px, 태블릿, PC에서 홈·목록·상세·공통 페이지와 키보드 포커스를 확인하고 기존 표 내부 스크롤을 페이지 깨짐과 구분한다. 축소 동작 선호 설정과 광고의 좁은 화면 여백도 유지한다.

## Validate locally

From the repository root, run:

```sh
npm ci
npm run build --workspace=apps/home
npm run dev --workspace=apps/home
```

Open `/tools/<slug>` and check the principal selection flows, provider links, phone-width layout, page title and description, catalog discovery, and sitemap entry. The production build runs Next.js compilation and type validation. Do not add dependencies or edit the lockfile for a tool that can use existing packages.

After changing `CATALOG_ORDER`, check the card order at the top of `/` and under the default tab on `/tools`. Category tabs filter the same ordered list.

On `/tools/subscription-cancel`, open the service list and check that it stays below the input at desktop and phone widths. Select a category, type a Korean alias such as `애플뮤직`, and select the matching service. Try a name outside the registry and check that the web search action appears. Use Tab to reach the category and service buttons, Enter to select, and Escape to close the list.

## Git and release

Follow the user's branch preference. If the user has asked to work directly on `main`, stay on `main`; otherwise use a feature branch. Leave commits, pushes to GitHub, and production deployment to the user unless the user explicitly asks for those actions. When asked for next steps, provide commands from the repository root and keep Git publication before the user's hosting deployment step.

## 생활 도구와 현장 대기표

- 상품 단가, 할인율, 레시피, 요리·장보기, 여행 짐, 링크, 파일 비교, CSV, 단어장, 분수의 페이지는 apps/home/app/tools/[slug]/page.tsx에서 정적으로 등록한다. metadata·본문·FAQ·관련 도구는 apps/home/lib/everyday/catalog.ts에서 정의하고, 화면은 apps/home/app/tools/_everyday에 둔다. 별도 대기 화면은 apps/home/app/tools/queue-display 아래에 두며, 개별 대기실은 검색에 노출하지 않는다.
- 기능 상태의 저장 범위를 설명한다. 레시피·냉동실·도시락표·짐 체크·단어장 오답은 브라우저에 보관한다. CSV·파일 비교·링크 정리는 서버에 입력을 보내지 않는다. 레시피를 장보기로 보낼 때는 주소 프래그먼트를 사용하고, 기존 목록에 추가하는 버튼을 둔다.
- CSV는 인코딩과 구분자를 자동 감지하고 수동 선택을 허용한다. 따옴표 안의 줄바꿈과 구분자를 보존한다. EUC-KR/CP949 파일, 선행 0, 따옴표 안의 쉼표를 직접 검증한다. 같은 파일 비교는 크기와 원본 바이트만 확인하고 큰 파일은 일정 크기로 나눠 읽는다.
- 상품 링크 요청은 apps/home/lib/everyday/product-sources.ts에 명시된 쇼핑몰 호스트와 상품 상세 경로만 사용한다. 동원몰·샵풀무원·이케아 코리아의 공개 JSON-LD 및 가격 메타데이터를 실제 상세 페이지에서 확인한다. 허용된 상품번호만 서버에서 정규화하고 리디렉션을 따라가지 않는다. 상품 옵션·복수 공개 가격·누락 수량·로그인 쿠폰이나 배송료를 추정하지 않는다. 500mL × 20병 × 2박스처럼 상품명에서 읽은 수량은 교정 가능한 값으로 채운다.
- 대기표 SQL은 apps/home/db/queue.sql이다. Vercel에서는 NEXT_PUBLIC_SUPABASE_URL과 서버 전용 SUPABASE_SERVICE_ROLE_KEY를 사용한다. 로컬 PostgREST를 붙일 때만 QUEUE_POSTGREST_URL로 기본 주소를 바꿀 수 있다. 범용 CMS의 저장 함수나 익명 키를 대기표 쓰기에 사용하지 않는다.
- 대기실 생성과 번호 발급은 같은 요청을 재시도해도 중복 생성되지 않아야 한다. 호출에는 화면에서 보고 있던 번호와 접수 회차를 함께 보내고, SQL에서 대기실을 잠근 뒤 다시 확인한다. 관리자 코드는 응답 URL에 넣지 않으며 브라우저에서는 HttpOnly 쿠키로 접속을 이어간다. 접수 종료 후 호출·대기가 모두 끝났을 때 번호를 1번으로 재시작할 수 있고, 기존 QR 주소는 계속 사용한다.
- 배포 전 검증에서 서로 다른 손님 브라우저 두 개와 관리자·번호판을 열어 대기 취소, 호출, 입장 완료가 맞춰지는지 본다. API에서는 동시 발급과 동시 호출, 같은 등록 재시도, 다른 손님의 취소 차단, 접수 재개 시 과거 요청 차단을 확인한다. 호출 음성은 화면에 접속한 사람이 켜는 브라우저 음성이고, 백그라운드 알림 채널은 따로 제공하지 않는다.

## 사진·일정·보증과 기존 도구 확장 (2026-12-01)

- `photo-table`, `poster-calendar`, `availability`, `warranty-tracker`는 everyday catalog와 동적 정적 생성 경로에 등록한다. 상세 기능·검증·배포 준비는 `docs/trendkit-everyday-upgrade.md`를 확인한다. 기프티콘 도구는 사용자가 제외했다.
- OCR은 `lib/everyday/ocr.ts`와 `_everyday/PhotoReader.tsx`의 브라우저 Tesseract Worker다. 6.0.1은 기본 출력에 단어 좌표가 없으므로 `recognize(file, {}, {text:true, tsv:true})`로 TSV를 명시한다. Worker를 종료하고, 결과를 확정값처럼 숨겨 저장하지 않는다. 서버나 AI API로 사진을 보내도록 변경하지 않는다.
- 표는 최대 500행·100열로 교정하고 `exports.ts`의 XLSX writer로 저장한다. 일반 숫자 변환은 선택할 수 있으며 선행 0·16자리 이상 ID·수식 문자열은 inlineStr로 유지한다. CSV/TSV는 따옴표와 줄바꿈을 보존하고 수식 실행을 방지한다.
- 캘린더는 ICS 이스케이프·UTF-8 줄 접기·고유 UID를 유지한다. 종일 종료일은 마지막 날의 다음 날이며 시각은 명시된 한국 시간을 UTC로 변환한다. 연도 누락, 오전·오후가 모호한 `2시`, 종료 시각 누락을 임의 보완하지 않는다.
- 보증 정보와 영수증은 IndexedDB에 저장한다. `saveWarranties`에서 같은 트랜잭션 안에 기존 기록과 합쳐 최대 500개·전체 30MB를 검사해 자기 백업이 40MB 복원 한도를 넘지 않게 한다. 영수증은 한 장 5MB이며 백업·합치기 경로에서도 형식과 날짜를 검증한다. 달력상의 보증 개월 계산은 월말을 처리한다. 보증기간 자체는 제조사 조건을 추정하지 않는다.
- 일정 공유 SQL은 `db/availability.sql`, API는 `/api/availability`다. 기존 Supabase URL·서버 전용 service-role 키를 사용하고 로컬만 `AVAILABILITY_POSTGREST_URL`로 바꾼다. RLS·테이블 revoke·service_role RPC grant를 유지한다. 이름·슬롯은 공개 방 링크를 가진 참여자에게 보이고 원문 참가 토큰/주최자 토큰은 응답하지 않는다. 주최자 쿠키 경로는 `/api/availability`이며 HttpOnly다. 방 잠금, 생성 재시도, 본인 응답 upsert, 확정 후 쓰기 차단을 지킨다. 링크는 30일 만료이며 실제 DB 행 삭제는 운영 보관 작업과 구분한다.
- 상품 비교는 최대 10개·단위 종류별 순위다. 행사 수량은 돈을 내는 수량이며 1+1/2+1의 무료 수량은 계산기가 더한다. 링크 읽기 도중 편집·삭제·다른 링크 선택 시 오래된 응답이 값을 덮어쓰지 않게 한다.
- 이미지 목표 KB는 품질 탐색과 필요시 크기 축소로 맞춘다. 픽셀을 지정한 경우 목표 KB에 맞추려고 몰래 크기를 더 줄이지 않는다. 브라우저가 다른 MIME으로 폴백하면 파일 확장자를 속이지 말고 실패를 표시한다.
- 짐 목록은 기존 현재 상태 키를 유지하며 가족별 개인 항목·공용 담당자와 이름 있는 여행 스냅샷을 저장한다. 단어장은 사진 열 분리·기기 음성·10분 오답 및 1/3/7/14/30일 복습을 지원한다. 자동 푸시 알림을 제공한다고 설명하지 않는다.
- CSV 검색·중복 제거는 원본 전체 행을 기준으로 하고 저장 파일은 검색 결과와 선택 열을 사용한다. 제목 행을 데이터 중복과 섞지 않는다. 미리보기 50행/100열과 실제 전체 결과 내보내기를 구분한다. 1,000열 초과 파일은 대량 체크박스를 만들지 않고 전체 열을 저장한다.
- 검증은 production build·타입 검사, 실제 한국어 OCR, 내려받은 XLSX/ICS/CSV 읽기, 목표 KB 바이트 확인, 모바일 배치와 별도 로컬 DB 통합 검사를 포함한다. `tests/availability.mjs`는 운영 호스트를 차단하며 합성 정보만 사용한다. 실키·실영수증·실참여자 정보를 테스트 fixture나 Git에 넣지 않는다.


## 생활 도구·탐색·관리자 통계 (2026-12-03)

- 상세 구현과 검증은 프로젝트 `docs/trendkit-quick-tools.md`를 확인한다. `signature`, `text-diff`, `text-cleaner`, `random-picker`, `split-bill`, `notice-maker`, `name-labels` 메타데이터는 `lib/everyday/new-tools-catalog.ts`, 컴포넌트는 `_everyday`에 있고 기존 정적 `[slug]` 경로와 ToolPage 광고를 공유한다.
- `quick-tools.ts`의 diff는 100만 LCS 셀을 넘으면 큰 교체 구간으로 표시한다. 더치페이는 정수 원·지출별 참여자·결제자와 순환 나머지를 유지해 총합과 송금 후 잔액을 검사한다. 랜덤은 crypto rejection sampling이며 임의 정렬 comparator를 쓰지 않는다. CSV 수식 문자열은 이스케이프한다.
- 서명은 포인터 캡처와 SVG 획으로 입력하고 PNG를 브라우저 Canvas에서 만든다. 범위 계산은 큰 배열의 spread 없이 반복한다. 안내문/라벨은 한글 글꼴 준비 후 A4 이미지로 렌더링한다. 라벨 치수는 문자열 입력 상태를 보존하고 mm로 검증한다. 인쇄 포털은 광고·사이트 UI를 인쇄에서 제외하며 최대 200개/10장으로 제한한다.
- 공통 카탈로그는 검색·의도 별칭·즐겨찾기·최근 사용을 지원한다. 로컬 저장 키는 `trendkit:tool-library:v1`이고 도구 식별자만 보관한다. 홈 새 도구 목록은 `NEW_TOOL_KEYS`로 관리한다. `tool-handoff.ts`의 1회용 IndexedDB(5분, 글 10만 자/이미지 10MB)로 결과를 전달하고 본문을 URL이나 통계에 넣지 않는다.
- 기존 `/admin`의 통계는 `db/analytics.sql`, `/api/analytics`, `/api/admin/stats`, `lib/analytics-server.ts`, `admin/Statistics.tsx`를 사용한다. SQL RLS/revoke와 service_role 전용 RPC를 유지한다. Vercel 서버 전용 `SUPABASE_SERVICE_ROLE_KEY`에 현대 sb_secret_ 또는 legacy JWT를 넣고 현대 키에는 apikey 헤더만 전송한다. NEXT_PUBLIC에 서버 키를 넣지 않는다. 로컬만 `ANALYTICS_POSTGREST_URL`로 격리한다.
- 통계는 페이지·시간·작업종류·화면 구간·유입 hostname과 날짜별 HMAC 세션만 저장한다. 원본 IP·서명·글·파일·참가자 이름·방 코드·전체 URL을 보내지 않는다. 탭별 30분 세션은 사람 수가 아니며 일별 합산이다. DNT=1과 미리보기/로컬은 기본 수집 제외다. 완료는 연결된 도구의 이벤트, 외부 도구는 열기까지만 집계한다.
- 통계 RPC는 UUID 중복을 한 번만 집계하고 세션당 90건/분으로 제한한다. 관리자 조회 기간은 7/14/30일, 최근 원본 조회는 100건이다. raw/session 31일, 집계 365일 이후 수신 시 테이블당 최대 100건씩 정리한다. 대량 로그 조회·삭제로 변경하지 않는다. 배포 전 데이터가 소급 집계된다고 설명하지 않는다.
- 관리자 비밀번호는 기존 환경변수를 유지하며 없거나 [SENSITIVE] 대체값이면 인증을 차단한다. 기본 비밀번호/고정 서명 비밀로 운영을 열지 않는다. 쿠키 30분·HttpOnly·SameSite=Lax·운영 Secure를 유지한다.
- 검증: `node --experimental-strip-types --test apps/home/tests/quick-tools.mjs`, home production build, 격리 Postgres/PostgREST 권한·중복·API 검증, 브라우저 모바일/도구 전달/실제 PNG 크기/관리자 표시를 확인한다. 실제 광고 소재와 통계 수집 성공은 운영에서 확인한다. 기존 승인 단위를 바꾸거나 테스트 광고를 클릭하지 않는다.

- 모바일 배너: 360px 데스크톱 브라우저의 스크롤바까지 고려해 400px 이하에서는 상세/목록 광고 wrapper의 좌우 16px 여백을 풀고 홈 광고 컨테이너 padding을 제거한다. AdFitAd는 ResizeObserver 최초 측정 뒤 맞는 단위를 고정하며, 이후 폭이 부족하면 기존 광고를 숨긴다. 크기 변경으로 광고를 새로 요청하지 않는다. 360px에서 실제 가용 폭 345px·배너 높이 100px을 확인했다. 좁아서 320px도 확보할 수 없으면 호출하지 않는다.

## 결과 이미지·이름 있는 작업 저장

- 프로젝트 `docs/trendkit-share-and-saved-work.md`를 참고한다. `_components/ResultImage.tsx`와 `lib/everyday/result-image.ts`는 더치페이·추첨/팀·짐 전체 원본을 PNG(1080px, 높이 최대 1920px) 여러 장으로 나눈다. 화면 필터/페이지를 내보내기에 사용하거나 긴 내용을 잘라 버리지 않는다. ZIP은 기존 JSZip을 재사용해 순차 렌더링한다.
- 글꼴 준비·닫기/페이지 변경의 비동기 토큰·Blob URL 해제를 유지한다. Web Share는 실제 File의 canShare 결과로 표시하고, 미리 만든 File로 사용자 클릭에서 share를 바로 호출한다. 공유 취소를 오류로 취급하지 않으며 전송 대상 선택은 사용자에게 맡긴다.
- `SavedWork.tsx`/`saved-work.ts`는 더치페이·안내문·상품 비교를 `trendkit:saved-work:v1:<tool>`에 도구별 최대 20개·직렬화 JSON 40만 UTF-16 코드 단위로 수동 저장한다. 미완성 입력을 보존하고, 저장 직전 최신 값을 읽으며, 버전·길이·중복/참조 ID·단위 검증과 저장 공간 오류를 처리한다. 손상된 저장본을 자동 삭제하거나 조용히 덮어쓰지 않는다. 현재 입력과 저장본의 중첩 배열을 분리한다.
- 가격 비교 복원은 진행 중인 링크 요청을 취소하고 사진 판독기를 복원 버전으로 remount해 오래된 응답이 덮어쓰지 못하게 한다. 저장한 가격은 자동 갱신되지 않는다. 기존 짐의 현재 상태·여행 저장 키를 새 공통 키로 이전하지 않는다.
- 안내문은 `notice-presets.ts`의 12종과 편집 가능 문구, 라벨은 일반 mm 크기 3종이다. 날짜·연락처를 추정하거나 특정 시판 라벨지 호환을 주장하지 않는다. 저장/공유 데이터는 서버·URL·통계로 보내지 않고 기기 간 동기화/영구 보관을 약속하지 않는다. 기존 광고 단위/배치도 유지한다.
- 검증은 `node --experimental-strip-types --test apps/home/tests/quick-tools.mjs apps/home/tests/saved-work-and-images.mjs`, production build, 320~360px UI, 저장/새로고침/복원, 실제 PNG 치수·ZIP 엔트리/CRC와 전체 결과 보존으로 한다. OS 공유창의 실제 타인 전송을 테스트 완료로 꾸미지 않는다.


## 검색 연결·광고 배치 유지보수

- 프로젝트 `docs/trendkit-seo-and-ads.md`를 읽는다. `lib/tool-guides.ts`의 22개 도구 검색 제목·설명·예시·제약·FAQ는 `ToolGuide`와 `EverydayPage`가 서버 렌더링한다. 기능이 바뀌면 화면 설명과 검색 메타데이터를 함께 고친다. 근거 없는 수정 시각을 sitemap에 넣지 않으며 색인·순위·광고 승인을 보장하지 않는다.
- 홈 애드핏은 소개 다음, `/tools`는 첫 8개 카드 다음, 상세는 사용 영역과 설명 사이에 한 개씩이다. `CatalogGrid`의 ad 슬롯은 필터 변경으로 remount하지 않는다. `lib/ads.ts`의 승인 단위·실제 폭 기준과 페이지당 한 슬롯을 유지한다. 최초 선택 뒤 창 크기 변경은 기존 배너 표시/숨김만 바꾸며 광고를 재요청하지 않는다.
- 애드센스는 `NEXT_PUBLIC_ADSENSE_ENABLED=true`, 실제 client/slot, 운영 hostname·홈 경로가 모두 맞을 때만 SDK를 부른다. 심사용 소유 확인 메타는 별개로 유지한다. 승인 후 새 도구 목록을 사이에 둔 별도 수동 슬롯을 사용한다. 계정의 자동 광고 설정까지 이 플래그로 제어한다고 설명하지 않는다.
- 검증은 home production build·`tests/ads.mjs` 및 기존 기능 테스트·로컬 3197에서 `tests/seo.mjs`를 실행한다. 공개 37개 페이지/22개 안내의 canonical·제목·실제 안내·private/404와 페이지당 광고 한 개를 검사한다. 브라우저에서 PC/360px과 목록 검색 후 슬롯 유지·미리보기 SDK 차단을 확인한다. 운영 소재와 수익 확인은 배포 후 별도다. 배포는 현재 사용자 지시를 따르고 main 명령을 전달한다.

## 업체 정보 비교 도구 (2026-12-03)

- 프로젝트 `docs/trendkit-business-info-audit.md`를 읽는다. `/tools/business-info-audit`는 업주가 확정한 기준값과 채널별 입력값의 **표기 차이**를 보여준다. 빈 값은 `비교 전`이며 오류로 단정하지 않는다. 주소 도로명/지번의 동일 여부와 실제 고객 행동은 추측하지 않는다.
- `lib/business-audit.ts`가 업종별 필드·채널·비교 규칙을 정의한다. `app/tools/business-info-audit/BusinessAudit.tsx`는 네이버·카카오·여기어때·NOL·홈페이지·기타 채널의 링크와 게시 정보를 받는다. 임의 URL을 서버에서 크롤링하지 않는다.
- `/api/business-listing`은 **카카오 로컬 키워드 API만** 실시간 호출한다. 서버 전용 `KAKAO_REST_API_KEY`가 없으면 직접 입력을 안내한다. `lib/business-listing-providers.ts`는 공식 응답의 이름·주소·전화·링크만 판독한다. 서버 캐시·DB 저장·다른 사용자에게 결과 재사용을 하지 않는다. 후보를 바꾸면 이전 업체의 입력값·링크를 지우고 새 후보를 비교한다.
- 2026-09-07 개정 네이버 검색 API 조건은 결과 가공·광고 페이지의 검색 결과 표시를 제한한다. 이 광고형 비교 도구에서 네이버 API 결과를 자동 반영하지 않는다. 사용자가 네이버 지도에서 직접 확인한 정보를 입력한다. 근거와 API HUB 이관 일정은 프로젝트 문서에 있다. 여기어때·NOL·임의 홈페이지도 자동 판독하지 않는다.
- 기존 `ToolPage`의 애드핏 단일 슬롯을 그대로 사용한다. 승인 단위/키를 새로 만들거나 바꾸지 않는다. 메타데이터·카탈로그·sitemap 연결을 함께 확인한다. 공개 페이지 수는 새 경로 포함 38개다.
- 검증: home production build, `node --experimental-strip-types --test apps/home/tests/business-audit.mjs apps/home/tests/ads.mjs`, 로컬 `SEO_TEST_BASE=... node --experimental-strip-types apps/home/tests/seo.mjs`, PC/360px 비교·광고·원본 링크. 운영 키 사용 전 제공사 이용 조건과 전역 호출 제한을 검토한다. 배포와 Git 업로드는 현재 사용자 지시를 따른다.

## 긴 도구 화면의 맨 위로 가기 (2026-12-03)

- 프로젝트 `docs/trendkit-scroll-navigation.md`를 읽는다. `apps/home/app/tools/layout.tsx`의 `ToolsScrollTop`이 모든 내부 도구·목록에 공통 적용된다. 문서가 화면보다 600px 이상 길고 사용자가 300px 또는 화면 높이 절반 이상 내려갔을 때만 하단 버튼을 보인다. `ResizeObserver`로 결과가 늘어난 뒤의 길이를 반영한다.
- 같은 저장소의 별도 화면인 Excel Merger, Wordcloud, TrendKeyword에도 각각 같은 조건을 적용한다. API 키 점검과 여행 서비스는 각자의 `gemini-key-checker`·`trendkit-trip` 프로젝트 스킬을 따른다. PDF 편집기는 별도 `PDF-editor` 저장소의 `#cs` 문서 스크롤 전용 버튼을 쓴다. 페이지 메뉴의 ‘맨 위로 이동’은 페이지 순서 변경, 모바일 막대의 ‘맨 위’는 썸네일 목록 이동이다. 엑셀 광고 SDK는 운영 호스트 `excel.trendkit.app`에서만 호출한다.
- 360px, 긴 입력·결과, 맨 위 이동, 키보드, 모션 줄이기, 대화상자·인쇄 숨김을 확인한다. 광고를 클릭하거나 로컬에서 광고 SDK를 반복 호출하지 않는다.

## 업체 정보 자동 비교 가능성 실험 (2026-12-03)

- 프로젝트 `experiments/business-audit-feasibility/README.md`를 읽는다. 운영 `/tools/business-info-audit`와 분리한 두 사례 전용 로컬 실험이며 이번 작업에서는 Git 푸시·배포하지 않았다. `run.mjs`는 기존 Trip의 카카오 후보 API를 일시적으로 쓰고 공식 롯데호텔 페이지는 브라우저 렌더링, VISITKOREA는 HTML의 명시 항목을 판독한다. 후보 URL은 사례별 고정값이고 범용 URL 검색은 미구현이다.
- 롯데호텔 서울은 공식/관광공사의 주소·전화·체크인 일치, 체크아웃 11:00/12:00 차이를 확인했다. 온더록스는 카카오 동명 후보가 관악구의 서로 다른 두 주소로 나와 자동 병합하지 않는다. Booking.com 202, 여기어때·다이닝코드 403, 다른 소개 페이지 503, Linktree 200이나 비교 필드 없음으로 기록했다. HTTP 차단을 우회하지 않는다.
- `node --test experiments/business-audit-feasibility/test.mjs`와 실제 두 사례 실행, 출력 HTML 모바일 화면을 확인한다. 추출값과 HTTP 상태만 저장하고 페이지 원문·키를 저장하지 않는다. 실험 성공을 네이버·NOL·여기어때·Booking.com 범용 자동 비교 성공 또는 운영 수집 허가로 설명하지 않는다.
