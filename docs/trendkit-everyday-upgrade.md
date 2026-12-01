# 생활 도구 확장 — 2026-12-01

작업 위치는 기존 `trendkit` 저장소의 `main`이다. 이 변경은 로컬 구현이며 GitHub 푸시와 운영 배포는 사용자가 수행한다. 기프티콘 도구는 포함하지 않는다.

## 제공 기능

| 경로 | 기능과 저장 범위 |
| --- | --- |
| `/tools/photo-table` | 한국어·영어 OCR, 위치에 따른 표 행·열 구성, 셀 편집, 행·열 추가, 행 삭제, XLSX·CSV·TSV 복사. 500행·100열. XLSX의 일반 숫자는 계산 가능한 숫자, 선행 0·긴 ID·수식 문자열은 텍스트. |
| `/tools/poster-calendar` | 사진·텍스트에서 제목·명시된 연월일·시각·장소를 읽고 사용자가 확인. 종일/시각 일정 ICS. 시각은 한국 시간에서 UTC로 변환. 연도 없는 날짜와 모호한 오전·오후를 추정하지 않음. |
| `/tools/availability` | 최대 7일·336개 후보, 링크 참여, 내 응답 수정·취소, 공통 시간·참여자별 응답, 주최자 확정/재개, ICS. Supabase 서버 저장, 링크는 30일 후 만료. |
| `/tools/warranty-tracker` | 물건·구매일·보증 종료일·영수증, 영수증 OCR, 월말을 고려한 개월 계산, 검색/상태 필터, 종료 30일 전 ICS, 영수증 포함 JSON 백업·합치기. IndexedDB 500개·전체 30MB 이내, 영수증 한 장 5MB. |
| `/tools/unit-price` | 최대 10개, 지원 쇼핑몰 링크·가격표 OCR, 1+1·2+1 증정, 배송비, 같은 단위 종류별 최저 단가. 행사 수량은 결제하는 수량이며 가격은 실제 전체 결제액. |
| `/tools/image-converter` | 목표 KB 이하 화질·크기 탐색, 가로·세로 픽셀, 비율 유지. 픽셀 지정 시 용량을 맞출 수 없으면 명시적으로 실패. |
| `/tools/recipe-servings` | 레시피 사진 OCR → 수정 가능한 재료 → 인분 계산 → 기존 장보기 가져오기. |
| `/tools/packing-checklist` | 최대 12명 개인 짐, 공용 담당자, 최대 30개 이름 있는 여행 저장·복원. 기존 현재 목록 저장 키 유지. |
| `/tools/flashcards` | 사진 단어·뜻 열 읽기, 기기 음성 발음, 오답 10분 후·정답 1/3/7/14/30일 복습과 날짜 표시. 브라우저 저장, 자동 알림 발송 없음. |
| `/tools/csv-preview` | 전체/열 검색, 완전히 같은 행 중복 제외, 선택 열 내보내기. 원본 미변경, 따옴표/줄바꿈/한글/선행 0 보존. 1,000열 초과 시 열 선택 없이 전체 열 저장. |

사진은 서버로 업로드하지 않는다. Tesseract.js 6.0.1과 한국어·영어 언어 데이터를 사용 시 내려받아 브라우저 Worker에서 OCR을 실행한다. 인식 결과를 사용자가 편집한다. 공통 소스는 `lib/everyday/ocr.ts`, `exports.ts`, `_everyday/PhotoReader.tsx`다. 유료 AI API 키가 필요하지 않다.

## 일정 공유 배포 준비

기존 대기표와 같은 Supabase를 사용할 수 있다. 운영 DB 변경은 사용자가 적용한다.

1. Supabase SQL Editor에서 `apps/home/db/availability.sql` 전체를 실행한다. 또는 DB 연결 환경변수가 준비된 터미널에서 실행한다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
psql "$TRENDKIT_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/home/db/availability.sql
```

2. Vercel **trendkit-home**의 Production 환경변수를 확인한다.

```text
NEXT_PUBLIC_SUPABASE_URL=사용할 Supabase 프로젝트 URL
SUPABASE_SERVICE_ROLE_KEY=해당 프로젝트의 서버 전용 키
```

실제 값은 Git에 넣지 않는다. `AVAILABILITY_POSTGREST_URL`은 로컬 독립 PostgREST 검증용 REST 기본 주소다. 설정하지 않으면 Supabase URL에서 `/rest/v1`을 사용한다. 브라우저에 service-role 키를 노출하지 않는다.

3. 운영 반영 후 서로 다른 브라우저에서 링크 참여, 응답 취소·수정, 주최자 확정과 캘린더 저장을 확인한다. SQL·환경변수가 없으면 공유 도구가 서버 미연결 안내를 표시한다. 다른 새 도구는 별도 DB 설정 없이 동작한다.

테이블은 RLS를 켜고 공개·anon·authenticated 접근을 막는다. 서버 service_role만 RPC를 실행한다. 참가 토큰은 해시로 보관하고, 주최자는 HttpOnly 쿠키로 인증한다. 참여자의 별명과 가능 시간은 링크를 가진 사람에게 공개된다. 서버는 방을 잠근 뒤 인원을 제한하고 응답을 갱신한다. 생성 재시도는 같은 방을 반환한다.

만료된 링크는 읽기·수정할 수 없다. 물리적 데이터 정리는 운영 DB의 보관 정책에 맞춰 아래 문장을 예약하거나 관리자가 실행할 수 있다. 서버 로그 전체를 조회할 필요는 없다.

```sql
delete from public.trendkit_meetings where code in (
  select code from public.trendkit_meetings
  where expires_at < now() order by expires_at limit 100
);
```

## 카카오 광고

공통 `ToolPage`의 AdSense 자리를 AdFit으로 교체했고 `/tools` 목록에도 연결했다. 내부 상세 23페이지가 같은 광고 컴포넌트를 쓴다.

- PC 728×90: `DAN-jOpDNz4ve9XF9oWQ`
- 모바일 320×100: `DAN-TcVxmySMIFIuin4t`
- 실제 `trendkit.app`에서만 Kakao 스크립트를 요청한다. 로컬·Preview는 요청하지 않는다.
- 별도 호스트 서비스에는 해당 호스트의 기존 광고 단위를 유지한다. 위 단위를 다른 서브도메인에 복사하지 않는다.
- 실제 광고 채움은 배포 후 Kakao 응답에 따른다. 코드 설치와 실제 광고 송출은 구분한다.

## 검증

- Next production build·타입 검사 통과.
- 내부 상세 23페이지 + 목록 HTTP 200·AdFit 슬롯 각 1개, 신규 4개 sitemap 등록.
- 한국어 표 PNG를 실제 브라우저 OCR → 3×3 표로 복원.
- 브라우저에서 XLSX 다운로드 → OpenPyXL로 한글·`0007` 텍스트·수량 숫자 확인.
- 한국 시간 14:00–16:00 ICS를 다운로드해 UTC 05:00–07:00 확인. 종일 종료일, 이스케이프, 월말 보증 계산도 검증.
- 5KB 목표 JPEG 실제 5,001바이트, 600px 가로 지정 결과 확인.
- CSV에서 `0007` 검색 후 메모 열만 내보낸 파일의 두 행을 확인.
- 보증 기록 새로고침 유지, 가족 여행·공용 담당자 복원, 오답 다음 복습 날짜 표시 확인.
- 모바일 폭 390px에서 일정·상품 비교·보증 화면 확인.
- 별도 로컬 Postgres/PostgREST에서 생성 재시도, 동시 참여, 후보 검증, 타인 취소 방지, 주최자 인증, 확정/잠금/재개 확인.

로컬 DB와 서버가 준비된 상태에서 API 통합 검증:

```sh
TRENDKIT_TEST_ORIGIN=http://localhost:3196 node apps/home/tests/availability.mjs
```

테스트는 localhost/127.0.0.1만 허용하며 합성 토큰·일정만 생성한다. 운영 DB에서 실행하지 않는다.

## Git 반영

아래 명령은 도구 스킬 변경도 포함한다. 기존 미추적 정산 스킬 폴더는 이 작업에 포함하지 않는다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
git add apps/home .agents/skills/trendkit-site-tool/SKILL.md README.md docs/trendkit-everyday-upgrade.md
git commit -m "Add photo, calendar, availability and warranty tools"
git push origin main
```

현재 `trendkit-home`은 GitHub의 main을 사용하는 Vercel 프로젝트다. 푸시 후 해당 프로젝트의 Production 배포 완료를 확인한다. API 키 점검은 별도 `gemini-key-checker` 저장소이므로 이 푸시에 포함되지 않는다.
