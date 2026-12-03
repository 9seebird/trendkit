# 긴 도구 화면의 맨 위로 가기

2026-12-03 로컬 작업 기록. 운영 배포는 하지 않았다.

## 점검 범위와 적용

| 화면 | 긴 화면이 생기는 경우 | 적용 위치 |
| --- | --- | --- |
| `trendkit.app/tools/*`의 내부 도구와 `/tools` 목록 | 입력·결과·설명·목록이 길어질 때 | `apps/home/app/tools/layout.tsx`의 `ToolsScrollTop` 한 개 |
| Excel Smart Merger | 파일 카드와 병합 설정·미리보기가 늘어날 때 | `apps/excel-merger/app/page.tsx`의 `BackToTop` |
| 워드클라우드 | 생성 이미지·상위 단어가 나타날 때 | `apps/wordcloud/app/static/wordcloud.html` |
| 키워드 트렌드 | 키워드 목록·차트가 나타날 때 | `apps/trendkeyword/app/static/trends.html` |
| API 키 점검 | 제공사별 모델·응답 결과가 길어질 때 | 별도 `gemini-key-checker/public` 저장소의 공개 화면 |
| 반나절·여러 날 여행 | 검색·날짜별 일정·장소 목록이 길어질 때 | 별도 `trip-rag` 체크아웃의 공유 CSS/JS와 공개 페이지 |
| PDF 편집기 | 긴 PDF 문서를 열고 편집 영역을 내릴 때 | 별도 `PDF-editor` 체크아웃의 `#cs` 전용 버튼 |

- 문서 높이가 화면보다 600px 넘게 길고 사용자가 `max(300px, 화면 높이의 절반)` 이상 내려갔을 때만 오른쪽 아래 버튼을 보인다. 입력/결과가 나중에 늘어나는 화면은 `ResizeObserver`로 높이 변화를 반영한다.
- 버튼은 키보드로 접근할 수 있고 `맨 위로 가기` 이름을 제공한다. 모션 줄이기 설정에서는 즉시 이동한다. 인쇄에서는 숨기고 360px 화면의 안전 영역 안쪽에 놓는다. 홈 도구에서 편집 대화상자가 열려 있을 때도 숨긴다.
- API 키 점검은 별도 `gemini-key-checker` 저장소에서, 여행 서비스는 `/Users/axteam/Documents/Codex/outputs/trip-rag-scroll-top-20261203` 독립 체크아웃에서 같은 동작을 구현했다. PDF 편집기는 `/Users/axteam/Documents/Codex/outputs/pdf-editor-scroll-top-20261203` 독립 체크아웃에 추가했다. 기존 페이지 메뉴의 ‘맨 위로 이동’은 PDF 페이지 순서 변경 기능이고, 모바일 페이지 막대의 ‘맨 위’는 썸네일 목록 이동이어서 문서 편집 영역 `#cs`의 상단 복귀 버튼이 따로 필요했다. 이 저장소의 공통 도구 레이아웃 변경이 독립 서비스에 자동 적용됐다고 설명하지 않는다.
- 엑셀 병합기의 기존 AdFit 컴포넌트가 로컬에서도 광고 SDK를 호출하는 것을 확인해, 승인된 `excel.trendkit.app` 호스트에서만 호출하도록 수정했다. 승인 단위와 운영 광고 배치는 그대로 둔다.

## 검증

- `npm run build --workspace=apps/home`와 `npm run build --workspace=apps/excel-merger` 성공.
- 브라우저에서 업체 비교 도구의 긴 페이지를 내려 버튼이 나타나는 것, 클릭 시 맨 위로 이동해 버튼이 사라지는 것, 360px에서 가로 넘침 없이 버튼이 하단에 표시되는 것을 확인했다.
- Wordcloud/Trend HTML의 인라인 스크립트 구문을 `node --check`로 확인한다. 이 두 페이지는 로컬 로딩 시 기존 광고 스크립트가 실행되므로 광고 요청을 동반하는 반복 브라우저 검증은 하지 않았다.
- API 키 점검은 별도 저장소의 23개 테스트 통과, 합성 UI를 360px로 열어 버튼 표시·상단 이동을 확인했다. 실제 키를 입력하지 않았다.
- 여행 서비스는 별도 체크아웃의 광고 3건·검색 페이지 4건 테스트 통과, 390px 로컬 정적 홈·여러 날 화면에서 버튼 표시·맨 위 복귀를 확인했다. 운영 DB·API·광고 호출은 하지 않았다.
- PDF 편집기는 `src/js/back-to-top.js` 구문과 문서 스크롤 컨테이너 `#cs` 연결을 확인했다. 실제 스크립트를 합성 DOM에서 실행해 긴 문서 스크롤 후 표시, 버튼 클릭 후 `#cs` 상단 복귀·버튼 숨김을 검증했다. 기존 AdSense가 로컬 페이지에서도 로드되므로 광고 요청을 만드는 브라우저 재현 검증은 하지 않았다. 실제 PDF를 연 운영 화면 검증은 배포 후 남는다.
