# 생활 도구·탐색·관리자 통계 (2026-12-03)

## 새 도구

`apps/home/lib/everyday/new-tools-catalog.ts`에서 메타데이터를 정의하고 기존 everyday catalog와 `[slug]/page.tsx`의 정적 경로에 연결한다. 전체 카탈로그는 36개다.

| 경로 | 동작 |
| --- | --- |
| `/tools/signature` | 포인터 서명, 획별 색·굵기, 되돌리기·다시 그리기, 투명/흰 배경, 여백 자른 PNG |
| `/tools/text-diff` | 줄/단어/Unicode 글자 비교, 줄 끝 공백 옵션, 결과 복사/TXT |
| `/tools/text-cleaner` | 공백·빈 줄·문단 안 줄바꿈·중복 줄 정리, 원문 유지, 복사/TXT |
| `/tools/random-picker` | 당첨자/발표 순서/인원 차이 1명 이하 팀, 중복·이전 당첨자 제외, CSV |
| `/tools/split-bill` | 지출별 결제자·분담자, 원 단위 정확한 분배, 대납·송금 안내, CSV |
| `/tools/notice-maker` | 양식 4개, 문구·색·선택 QR, A4 PNG/인쇄/PDF |
| `/tools/name-labels` | mm 단위 A4 배치, 이름별 보조 문구, 반복·여러 장, PNG/인쇄/PDF |

새 도구 입력은 브라우저에서 처리한다. 서명·텍스트·이름·지출을 통계에 보내지 않는다. QR 라이브러리는 기존 CDN 스크립트를 불러오되 QR 본문은 원격 API에 보내지 않는다. 안내문·라벨은 1240×1754 PNG이며 인쇄는 A4·100%·여백 없음으로 맞춘다. 라벨은 최대 200개/10장이다. 실제 라벨지는 시험 인쇄로 치수를 확인한다.

`quick-tools.ts`는 순수 계산 모듈이다. diff의 LCS는 최대 100만 셀이며 큰 변경 구간은 전체 교체로 표시한다. 더치페이는 각 지출의 나머지를 순환 배분하고 paid/share 총합과 송금 후 잔액이 정확히 맞아야 한다. CSV 문자열의 수식 시작 문자를 이스케이프한다. 난수는 crypto rejection sampling으로 만든다.

## 탐색과 결과 연결

- 홈에 새 도구 7개, 카탈로그에 검색·즐겨찾기·최근 사용을 추가했다. 검색은 의도 별칭(`사진 작게`, `한글 깨짐`, `싸인`, `엔빵`)을 포함한다.
- `tool-activity.ts`의 `trendkit:tool-library:v1`은 최대 50개 즐겨찾기/12개 최근 도구다. 카드 별표와 상세 저장 버튼을 사용한다.
- `tool-handoff.ts`는 IndexedDB의 1회용 항목을 다음 도구에서 읽은 후 지운다. 5분 만료, 텍스트 10만 자/이미지 10MB, 허용된 대상만 사용한다. 텍스트·이미지 본문을 URL/분석 이벤트에 넣지 않는다.
- 정리 글→글자 수/차이 비교, 서명·안내문·라벨→이미지 변환·압축을 연결했다.
- 새 도구는 기존 `ToolPage`의 승인된 AdFit PC 728×90·모바일 320×100 슬롯을 공유한다. 실제 광고 호출은 trendkit.app에서만 허용한다. 소재 노출은 광고 재고·브라우저 차단 상태에도 영향을 받는다.

## 관리자 통계

기존 `/admin`에 통계 탭을 추가했다. 기존 비밀번호와 30분 HttpOnly 쿠키를 유지한다. 인증 환경변수가 없으면 기본 비밀번호로 열지 않고 차단한다. 서명 비교와 비밀번호 검사는 timing-safe 비교를 사용한다.

`db/analytics.sql`을 기존 Supabase trendkit 프로젝트에 적용한다. 테이블 4개와 버전 RPC 2개만 추가하며 기존 CMS 자료를 변경하지 않는다. RLS와 anon/authenticated revoke를 유지하고 RPC는 service_role만 실행한다. 서버 전용 `SUPABASE_SERVICE_ROLE_KEY`는 legacy JWT 또는 기존 `sb_secret_` 값을 받는다. 현대 키에는 apikey만, JWT에는 Authorization도 보낸다. CMS도 두 형식을 지원한다. 환경변수는 Vercel **trendkit-home / Production / Secret**에만 보관한다. 현재 프로젝트는 무료 Supabase 복원을 완료한 뒤 새 통계 스키마를 적용했다.

- POST `/api/analytics`: 같은 Origin, 고정 slug/action/화면 구간/UUID, 본문 2KB 제한, 유입 hostname만 수신한다. session ID는 날짜별 HMAC으로 바꿔 DB에 저장한다. 원본 IP·입력 내용·전체 URL·원본 세션 ID를 저장하지 않는다.
- 이벤트: view/complete/download/copy/print/open_external. 완료는 신규 도구와 이벤트를 연결한 기존 도구만 집계한다. 파일 저장·인쇄는 요청 횟수이며 실제 보관/출력 성공은 확인할 수 없다. 외부 서비스는 열기까지만 센다.
- sessionStorage 탭별 30분 미활동 후 새 세션. 조회 기간의 일자별 세션 합계이며 고유 사람 수가 아니다. DNT=1이면 전송하지 않는다. 미리보기/로컬은 기본 수집 제외다.
- GET `/api/admin/stats?days=7|14|30`: 로그인 필수, no-store. 날짜별 합계·도구별 작업·화면 구간·상위 유입·최근 100건·CSV를 표시한다. 과거 접속을 소급 복원하지 않는다.
- UUID 중복 재시도는 1회 집계, 세션별 90건/분 제한. 오래된 raw/session은 31일, 합계는 365일 후 다음 수신 시 테이블당 100건씩 정리한다. 대량 원본 로그를 조회하거나 일괄 삭제하지 않는다.

## 검증

```sh
node --experimental-strip-types --test apps/home/tests/quick-tools.mjs
npm run build --workspace=apps/home
```

순수 계산 5개 테스트(다수 fixture), 별도 로컬 Postgres/PostgREST에 스키마 적용·익명 권한 차단·중복 집계 방지·7일 합계 및 Next API 로그인/Origin/검증을 확인했다. 브라우저에서 7개 도구, 44,000원 부분 분담, 2팀, 텍스트/이미지 전달, 즐겨찾기·검색, A4 이미지 2장/모바일 360px, 기존 비밀번호 방식의 관리자 통계를 확인했다. 내려받은 PNG는 서명 468×382 RGBA, 안내문·라벨 1240×1754 RGBA였다. 인쇄는 사용자 브라우저 인쇄 설정에 따른다.

## 배포

사용자가 이번 작업의 직접 배포와 서버 전용 키 등록을 승인했다. 브랜치는 main을 유지한다. 일반 작업은 사용자 배포 원칙을 따르고 직접 배포를 추정하지 않는다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
git pull --ff-only origin main
npm run build --workspace=apps/home
git push origin main
```

main push 시 연결된 Vercel trendkit-home이 배포된다. 성공 상태와 실제 trendkit.app의 새 경로/광고 슬롯/API를 확인한 뒤에만 완료로 보고한다. 별도 Ubuntu 서비스 배포는 필요 없다. 롤백은 해당 기능 커밋을 `git revert <commit>` 후 push하거나 Vercel 이전 정상 배포를 복원한다. 통계 테이블은 비어 있거나 남아 있어도 이전 코드 실행을 방해하지 않는다.

운영 검증: home과 excel-merger의 Vercel 배포가 성공했으며 새 7개 경로는 HTTP 200·공통 광고·사이트맵을 확인했다. 운영 브라우저에서 안내문 저장 후 DB에 view/complete/download가 각 1건 기록됐다. PC 광고는 카카오 safeframe을 반환했다. 모바일 광고는 360px 화면에서 여백·스크롤바로 폭이 부족한 기존 문제를 보정했으며, 로컬 홈·목록·상세의 배너 단위가 320×100으로 선택됨을 확인했다.
