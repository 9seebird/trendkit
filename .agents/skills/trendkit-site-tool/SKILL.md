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
- 로컬 검증에서는 승인 도메인의 요청을 테스트 서버로 연결하고 카카오 스크립트를 응답 대체해 PC·모바일 크기, 도구 간 이동 시 슬롯 수, 미리보기 호스트에서의 호출 차단을 확인한다. 실제 소재 노출은 운영에서 확인한다.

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
