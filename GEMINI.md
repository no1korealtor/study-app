# Study App (오늘 공부)

## 📌 개요
수학/영어/상식 퀴즈 등 학습 플래시카드, 출결 및 습관 코칭, 보상 플랜, 타이머, KaTeX 수식 렌더링, Supabase 연동 학습 기록 웹 앱입니다.

## 📁 주요 파일
- `study.html` / `index.html`: 오늘 공부 웹 애플리케이션 메인 HTML (`deploy.ps1` 실행 시 자동 동기화)
- `app.js`: 핵심 로직 및 퀴즈/저금통/보상/Supabase 연동 JS
- `quiz-data.js`, `workbook-data.js`, `review-engine.js`: 퀴즈 및 복습 엔진
- `english_workbook.html`, `math_workbook.html`, `hanmun_final_workbook.html`: 과목별 워크북
- `style.css`: UI 스타일시트
- `study_icon.png`, `study_manifest.json`: PWA 웹 앱 아이콘/매니페스트

## ⚠️ 작업 및 단독 배포 수칙 (C드라이브 전용)
- **작업 공간 및 독립 Git 저장소**: `C:\antigravity\study-app` (`https://github.com/no1korealtor/study-app.git`)
- **서비스 URL (GitHub Pages)**: `https://no1korealtor.github.io/study-app/` (또는 `.../study.html`)
- ⚠️ `consult_diary` (`real_consult_diary`) 및 `rosary-app`과는 완전히 분리되었습니다. 절대 다른 저장소에 복사하거나 배포하지 마세요.
- **D 드라이브(exFAT, 한글 폴더명)는 절대 접근하지 않으며, 모든 작업과 배포는 `C:\antigravity\study-app` 내에서 진행합니다.**
- **배포 실행 방식**:
  - `deploy_now.bat` (또는 `deploy.ps1`)을 실행하면 `study.html` → `index.html` 동기화 후 `no1korealtor/study-app` 저장소에 즉시 푸시되어 GitHub Pages에 반영됩니다.
- 파일 수정 시 UTF-8 인코딩을 준수합니다.
