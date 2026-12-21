# Study App (오늘 공부)

## 📌 개요
수학/영어/상식 퀴즈 등 학습 플래시카드, 출결 및 습관 코칭, 보상 플랜, 타이머, KaTeX 수식 렌더링, Supabase 연동 학습 기록 웹 앱입니다.

## 📁 주요 파일
- `study.html` / `index.html`: 오늘 공부 웹 애플리케이션 메인 HTML (`deploy.ps1` 실행 시 자동 캐시 버전 갱신 및 동기화)
- `js/`: 기능별 모듈 JS (`study.html`에서 `defer`로 순서 로드)
  - `js/core.js`: Supabase 연동, 로그인/인증, 전역 상태, 메인 탭 및 카드 렌더러
  - `js/review.js`: 오늘의 복습 (Universal Review Module)
  - `js/exam.js`: 기말고사 대비 퀴즈, 실전 모의고사, D-1 필승 모드
  - `js/workbook-report.js`: AI 2+1 맞춤 워크북 및 전과목 A4 리포트
  - `js/quiz-common.js`: 중학생 맞춤 상식 퀴즈 및 50원 저금통 UI
  - `js/habit-state.js`: 출결·일정·보상·저금통 상태 및 날짜/DB 헬퍼
  - `js/parent-report.js`: 학부모 전용 퀴즈 풀이 & 오답노트 리포트
  - `js/coaching.js`: 출결·생활·과제·약속·달력·보상 코칭 UI 및 CRUD
  - `js/init.js`: 앱 부트스트랩 진입점 (`initStats()`, `loadWords()`)
- `quiz-data.js`, `workbook-data.js`, `review-engine.js`: 퀴즈 데이터 및 복습 엔진
- `english_workbook.html`, `math_workbook.html`, `hanmun_final_workbook.html`: 과목별 워크북
- `style.css`: UI 스타일시트 (하단에 모바일 반응형 `@media` 규칙 통합)
- `study_icon.png`, `study_manifest.json`: PWA 웹 앱 아이콘/매니페스트

## ⚠️ 작업 및 단독 배포 수칙 (C드라이브 전용)
- **작업 공간 및 독립 Git 저장소**: `C:\antigravity\study-app` (`https://github.com/no1korealtor/study-app.git`)
- **서비스 URL (GitHub Pages)**: `https://no1korealtor.github.io/study-app/` (또는 `.../study.html`)
- ⚠️ `consult_diary` (`real_consult_diary`) 및 `rosary-app`과는 완전히 분리되었습니다. 절대 다른 저장소에 복사하거나 배포하지 마세요.
- **D 드라이브(exFAT, 한글 폴더명)는 절대 접근하지 않으며, 모든 작업과 배포는 `C:\antigravity\study-app` 내에서 진행합니다.**
- **배포 실행 방식**:
  - `deploy_now.bat` (또는 `deploy.ps1`)을 실행하면 `study.html` → `index.html` 동기화 후 `no1korealtor/study-app` 저장소에 즉시 푸시되어 GitHub Pages에 반영됩니다.
- 파일 수정 시 UTF-8 인코딩을 준수합니다.
