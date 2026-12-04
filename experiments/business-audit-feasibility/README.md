# 업체 정보 자동 비교 가능성: 로컬 실험

2026-12-03. 운영 도구 `/tools/business-info-audit`와 분리한 **두 사례 전용** 실험이다. 이 코드를 배포용 검색·크롤러로 사용하지 않는다.

## 질문과 접근

- 숙소 `롯데호텔 서울`과 일반 업체 `온더록스(관악구)`의 이름으로 실제 후보를 찾을 수 있는가?
- 서로 다른 주소·이름 변경을 한 업체로 잘못 합치지 않는가?
- 페이지를 읽어 주소·전화·입퇴실 시간 등을 추출하고, 실제 차이를 제시할 수 있는가?
- 채널이 응답을 거절하거나 구조화 정보가 없을 때 이를 성공으로 오인하지 않는가?

`run.mjs`는 기존 사용자 소유 `trip.trendkit.app`의 카카오 검색 경로를 **일시적 연구용 후보 공급원**으로 호출한다. 숙소는 `/api/trip/hotels`, 일반 업체는 `/api/find`의 `outside`를 쓴다. 일반 업체 경로는 여행 검색의 보완 결과이므로 범용 업체 검색을 보장하지 않는다. 두 사례에서 공개 검색으로 찾은 URL만 최대 한 번씩 조회한다. 새 업체 URL을 자동 발견하는 기능은 만들지 않았다. 원문 HTML·API 키는 출력에 저장하지 않고 추출값과 HTTP 상태만 저장한다.

롯데호텔 공식 사이트는 HTTP 응답이 JavaScript 앱 셸이어서 Chrome으로 렌더링한 표시 텍스트를 읽는다. 관광공사 VISITKOREA는 HTML의 명시적인 `Check-in`·`Check-out`·주소·전화·주차 항목을 읽는다. Booking.com·여기어때·다이닝코드 등은 이번 일반 HTTP 접근 상태만 기록하며 차단을 우회하지 않는다. 원본에 없는 값을 추정하지 않는다.

## 재현

TrendKit 저장소 루트에서:

```sh
node --test experiments/business-audit-feasibility/test.mjs
TRENDKIT_FEASIBILITY_PLAYWRIGHT=/Users/axteam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs \
  node experiments/business-audit-feasibility/run.mjs
open /Users/axteam/Documents/Codex/outputs/business-audit-feasibility-20261203/index.html
```

브라우저 모듈 경로가 다른 환경에서는 `TRENDKIT_FEASIBILITY_PLAYWRIGHT`를 해당 Playwright `index.mjs`로 지정한다. Chrome이 없으면 공식 롯데호텔 브라우저 판독은 불가로 기록된다. 직접 외부 사이트를 다시 조회하므로 반복 실행하지 않는다.

## 2026-12-03 실제 결과

| 사례 | 확인한 내용 |
| --- | --- |
| 롯데호텔 서울 | 카카오 후보는 `더그랜드롯데 서울`과 `이그제큐티브타워`가 모두 `을지로 30`. 공식 호텔 페이지와 VISITKOREA의 주소·전화·체크인은 일치. **체크아웃 공식 11:00 / 관광공사 12:00**으로 표기 차이. 어느 값을 고칠지는 숙소 확인 전 확정하지 않음. |
| 온더록스 | 카카오에 `난곡로 343`과 `남부순환로161가길 71`의 동명 후보 2개. 사용자가 주소를 지정하지 않았으므로 자동 병합·비교하지 않음. |
| 일반 HTTP | Booking.com은 202 확인 페이지, 여기어때와 다이닝코드는 403, 다른 소개 페이지는 503. Linktree는 200이지만 비교할 주소·전화 필드가 없음. |

직접 검색 HTML 시험에서는 Bing이 두 검색어에 무관한 결과를 반환했다. 따라서 현재 환경의 무키 검색 HTML만으로 일반 사이트 URL 자동 발견이 신뢰성 있게 작동한다고 주장할 수 없다. 서류 이름·주소에서 검색 후보를 찾는 트립11 로컬 코드와 달리, 이 실험은 고정된 사례 URL을 사용한다.

## 다음 구현을 위한 판정

- **가능성 확인:** 이름 후보 검색, 주소를 이용한 후보 분리, 읽힌 필드의 출처별 비교, 불일치 표시.
- **미검증:** 임의 업체명에서 네이버·NOL·여기어때·Booking.com URL을 자동 발견하고 상세 필드를 지속적으로 읽는 범용 흐름. 일반 HTTP는 일부 채널에서 차단됐고, 브라우저 수집·계약 권한·유지보수는 별도 검토가 필요하다.
- [네이버 이용약관](https://policy.naver.com/rules/service.html), [NOL 약관](https://policy.yanolja.com/pf/policy/service), [여기어때 약관](https://www.yeogi.com/term_project/contents/terms/terms-2026-06-01.html)을 확인한다. 로컬 실험이 운영 서비스의 수집 허가를 의미하지 않는다. 제휴 문의에는 실제 필요 필드와 이번 차단 상태를 근거로 제시할 수 있다.

검증용 명령은 `node --check`와 4개 단위 테스트, 실제 두 사례 수집, 모바일 리포트 화면 확인이다. Git 푸시·운영 배포는 하지 않았다.
