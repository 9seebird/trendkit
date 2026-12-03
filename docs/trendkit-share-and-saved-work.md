# 결과 이미지·작업 저장·서식 확대

## 구현 범위

- 더치페이 정산표, 랜덤 추첨/발표 순서/팀, 여행 짐 목록을 흰색 바탕의 PNG로 저장한다. 긴 내용은 1080px 너비·최대 1920px 높이로 나누고 전체 장을 ZIP으로 저장할 수 있다.
- 더치페이·상품 단가 비교·안내문은 이름을 붙여 저장, 업데이트, 새 작업으로 저장, 선택해 불러오기, 저장본 삭제를 제공한다. 계산 전의 미완성 입력도 저장한다. 저장 결과가 현재 입력과 별도 객체여야 한다.
- 안내문은 휴무·부재중·와이파이·주차·택배 보관·분리배출·행사·점검/공사·영업시간·화장실·정숙·직접 만들기 12종이다. 서식의 날짜·장소·연락처는 사용자가 교정한다.
- 라벨 크기는 기본 62×31, 이름표 90×54, 작은 물건 40×20mm를 바로 선택한다. 모두 바깥 여백 10mm·간격 2mm의 일반 A4 배치이며 특정 시판 라벨지 규격과의 호환을 주장하지 않는다.

## 코드와 유지 규칙

- `_components/ResultImage.tsx`는 native dialog, 현재 장 미리보기/PNG/기기 공유, 전체 ZIP을 제공한다. `lib/everyday/result-image.ts`의 순수 페이지 계산에 Canvas 글자 측정을 주입한다. 첫 장만 만들어 미리보기하고 ZIP 생성 시 순차 렌더링해 거대한 단일 Canvas를 만들지 않는다.
- 짐 필터·목록 검색·화면 페이지를 이미지 입력에 사용하지 않는다. 추첨 그룹과 정산 행도 전체 원본을 전달한다. 줄바꿈과 연속 문자열을 자르지 않고 다음 이미지로 이어 그린다.
- 글꼴 준비 후 렌더링한다. 작업/미리보기 토큰으로 닫힌 창이나 이전 페이지의 비동기 결과를 무시하며 Blob URL은 교체·닫기·unmount 시 해제한다. ZIP 라이브러리는 기존 JSZip CDN을 재사용한다. CDN 연결이 실패해도 장별 PNG 저장은 유지된다.
- [Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)는 지원 기기와 HTTPS 등 환경에 따라 달라진다. 실제 PNG File로 [canShare](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare)를 확인하고 지원할 때만 버튼을 표시한다. 이미지를 미리 준비해 공유 버튼 클릭에서 바로 share를 호출하며, 사용자 취소는 오류로 표시하지 않는다. 전송 대상과 최종 전송은 사용자가 선택한다.
- `_components/SavedWork.tsx`와 `lib/everyday/saved-work.ts`가 버전 1 스냅샷을 처리한다. 키는 `trendkit:saved-work:v1:<tool>`, 도구별 최대 20개·직렬화한 JSON 40만 UTF-16 코드 단위다. 저장 직전 최신 내용을 다시 읽어 다른 탭의 저장본을 보존한다.
- 읽기/쓰기 모두 버전·필드 길이·중복 ID·지출의 참여자 참조·단위 등을 검증한다. 손상된 저장 내용은 자동 삭제/부분 복구/덮어쓰기를 하지 않는다. 저장 공간 차단/초과는 화면에서 알린다. 현재 미저장 입력을 자동 복구한다고 설명하지 않는다.
- 가격 비교 복원 시 진행 중인 상품 링크 요청을 abort하고 상태를 비운다. 복원 버전으로 상품 카드의 사진 판독기를 remount해 예전 OCR 결과도 저장본을 덮어쓰지 못하게 한다. 저장한 가격은 자동 갱신하지 않으며 현재 가격을 확인하라는 문구를 유지한다.
- 안내문 서식은 `notice-presets.ts`, 메타데이터/설명은 기존 `new-tools-catalog.ts`·`catalog.ts`에 있다. QR 생성과 A4 인쇄는 기존 기능을 재사용한다.
- 입력·이름·QR·결과 이미지·저장본을 서버·URL·통계로 보내지 않는다. 기기 내 수동 저장이며 동기화/영구 백업이 아니다. 기존 짐의 현재 상태/여행 저장 키, ToolPage 광고 단위, 관리 DB, API 키는 바꾸지 않았다.

## 검증

```sh
node --experimental-strip-types --test apps/home/tests/quick-tools.mjs apps/home/tests/saved-work-and-images.mjs
npm run build --workspace=apps/home
git diff --check
```

- 순수 함수 11개: 기존 계산과 함께 스냅샷 round-trip/깊은 분리, 미완성 입력, 손상/중복/참여자 참조/용량, 배송비·증정·OCR, 12종 서식, 1000항목/37팀 전체 보존, 긴 한글·emoji 문자열의 페이지 경계와 푸터 겹침을 확인했다.
- 실제 Chrome 로컬 UI: 더치페이 예시 44,000원을 저장·새로고침·선택 복원·재계산했다. PNG 파일은 1080×984, 87,301바이트이며 내려받은 파일을 열어 금액과 디자인을 확인했다.
- 추첨 1000항목은 42장 ZIP(8,870,784바이트), 가족 12명의 짐 148개는 12장 ZIP(1,674,258바이트)으로 저장됐다. 실제 ZIP의 전체 엔트리 수·PNG 치수·CRC를 확인했다. 짐은 화면에서 챙긴 짐 필터로 0개를 보고 있을 때도 전체 148개가 이미지 대상이었다.
- 상품 비교 예시의 3개 상품, 배송비 포함, 1+1 옵션과 100mL당 120/60/100원 결과가 새로고침 후 복원됐다. 안내문은 12종 모두 1240×1754로 렌더링했고 행사 QR 포함 저장본도 복원했다. 라벨 크기 3종 모두 렌더링됐다.
- 360px 입력/저장 화면, 320px 이미지 대화상자와 버튼 배치를 확인했다. 가로 넘침과 콘솔 오류가 없었고 Escape 닫기를 확인했다. 기기 공유 버튼은 실제 canShare 결과로 표시됐으며 다른 사람에게 전송하는 OS 공유창의 최종 단계는 실행하지 않았다.

운영 배포나 실광고 노출 검증은 이번 작업에서 실행하지 않는다. 이 변경에는 추가 서버 설정/키/DB 작업이 필요 없다.

## 사용자 배포

현재 `main`에서 로컬 수정했다. 기존 Vercel Git 연동을 사용하므로 다음 push가 배포를 시작한다. 별도 Ubuntu 배포 명령은 필요 없다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
git add apps/home/app/tools/_components/ResultImage.tsx apps/home/app/tools/_components/SavedWork.tsx apps/home/app/tools/_everyday/QuickGroupTools.tsx apps/home/app/tools/_everyday/ListsAndStudy.tsx apps/home/app/tools/_everyday/NoticeAndLabels.tsx apps/home/app/tools/_everyday/UnitPriceTool.tsx apps/home/app/tools/tools.css apps/home/lib/everyday/result-image.ts apps/home/lib/everyday/saved-work.ts apps/home/lib/everyday/notice-presets.ts apps/home/lib/everyday/new-tools-catalog.ts apps/home/lib/everyday/catalog.ts apps/home/tests/saved-work-and-images.mjs .agents/skills/trendkit-site-tool/SKILL.md docs/trendkit-share-and-saved-work.md
git diff --cached --stat
git commit -m "Add result images, saved work and practical templates"
git push origin main
```

중앙 스킬 모음은 별도 저장소다. 다른 작업의 변경이 있어 이 파일만 올린다.

```sh
cd /Users/axteam/Documents/Codex/my-ai-skills
git add skills/trendkit/trendkit-site-tool/SKILL.md
git commit -m "Document TrendKit result images and saved work"
git push origin main
```
