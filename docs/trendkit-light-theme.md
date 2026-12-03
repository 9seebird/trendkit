# 밝은 공통 테마

## 디자인과 적용 범위

따뜻한 회색 전체 배경과 검은 푸터를 흰색 중심으로 바꾸고, 짙은 남색 글자와 기존 파란 브랜드 색으로 강조한다. 배경·테두리·선택 상태의 역할을 나누는 데 [Geist 색상 가이드](https://vercel.com/geist/colors)를 참고했다. 특정 유행을 보편적 기준으로 주장하거나 새 UI 라이브러리를 추가하지 않았다.

- `apps/home/styles/globals.css`는 흰 페이지/카드, 아주 옅은 보조 배경, 파란 선택 상태와 CTA의 공통 토큰을 관리한다. 한글은 기존 DM Sans 뒤 시스템 한글 글꼴을 사용하며 중복 폰트 로딩을 추가하지 않는다.
- 홈은 짧은 문구·도구 목록 링크와 실제 카탈로그의 첫 네 도구를 보여주는 시작 영역이다. 카탈로그 순서·새 도구 목록·광고 단위는 그대로다.
- `BrandMark.tsx`의 작은 SVG를 머리말과 푸터에서 공유한다. 머리말은 76px, 768px 이하 68px이며 콘텐츠는 기존 `--nav-height`를 기준으로 시작한다. 모바일 메뉴는 Escape·메뉴 링크 선택 시 닫힌다.
- `ToolCard`는 PC에서 아이콘-제목/설명-분류 순서로 넓게 배치하고, 작은 화면에서는 아이콘 옆에 글을 둔다. 설명의 화면 표시는 두 줄로 제한하되 전체 설명은 DOM에 남긴다. 별표는 링크 밖의 독립된 버튼이다.
- 검색과 개인 모음은 연한 패널 안에, 분류는 별도 버튼 줄에 둔다. 검색어 지우기 버튼을 추가했다. 검색 별칭·카테고리·즐겨찾기·최근 사용·URL 검색어 동작은 기존 코드를 사용한다.
- 상세 도구는 흰 패널과 옅은 그림자를 사용한다. 확대 편집·페이지 구분·저장 키·계산·전체 내보내기 규칙은 앞선 UI 작업과 같다.
- 별도 도메인의 PDF·엑셀·여행·키 점검 등 앱 자체 화면은 적용 범위에 포함하지 않는다.

## 확인

- 로컬 Chrome에서 홈·목록·내부 도구 30개·소개·문의·공지·개인정보·약관 총 37개 화면을 320px와 1440px에서 열어 기본 배치와 제목을 확인했다. 페이지 배경은 흰색이다. 연봉 안내 표의 기존 `overflow:auto` 영역 외에 화면 밖으로 밀리는 본문 요소는 없었다.
- 360px에서 홈·목록·모바일 메뉴를 시각적으로 확인했고, 768px에서 홈·목록·짐·글 정리와 2열 카드 배치를 확인했다. 메뉴를 열고 Escape 및 링크 이동으로 닫을 수 있었다.
- `엔빵` 검색으로 더치페이 하나가 나타나고 검색어 지우기로 전체 목록으로 복귀했다. 문서·파일 10개와 계산기 7개 분류를 확인했다.
- 테스트용 서명을 즐겨찾기에 넣어 기존 이미지 변환 즐겨찾기와 함께 표시된 뒤 서명만 다시 해제했다. 기존 즐겨찾기는 보존했다.
- 개발 의존성이나 잠금 파일을 바꾸지 않았다. `node --experimental-strip-types --test apps/home/tests/quick-tools.mjs` 5/5 통과. 배포용 빌드(54개 정적 페이지 생성)와 `git diff --check`도 통과했다.
- 배포용 빌드에서 홈의 새 도구 7개·기본 목록 8개, 전체 목록 36개를 확인했다. 배경은 흰색이고 기존 DM Sans와 시스템 한글 글꼴이 적용됐으며 마지막 홈 확인에서 콘솔 오류는 없었다.
- 이번 검증은 UI와 탐색 중심이다. 로컬 CMS 환경변수가 없어 문의·공지 API는 정상 데이터 연결을 검사하지 않았다. 별도 DB 운영 흐름, 파일 변환, 실제 인쇄와 광고 소재를 새로 검증한 것은 아니다. 광고 SDK의 운영 도메인 제한과 좁은 화면 배너 여백은 보존한다.

## 사용자 배포

이번 변경은 메인 브랜치의 로컬 수정이다. 사용자가 확인한 뒤 커밋·푸시하면 기존 Vercel Git 연결이 배포를 시작한다.

```sh
cd /Users/axteam/Documents/Codex/trendkit
git add apps/home/app apps/home/styles/globals.css .agents/skills/trendkit-site-tool/SKILL.md docs/trendkit-light-theme.md
git commit -m "Refresh TrendKit with a clean light theme"
git push origin main
```

중앙 스킬은 별도 저장소에서 해당 파일만 올린다.

```sh
cd /Users/axteam/Documents/Codex/my-ai-skills
git add skills/trendkit/trendkit-site-tool/SKILL.md
git commit -m "Document TrendKit light theme conventions"
git push origin main
```
