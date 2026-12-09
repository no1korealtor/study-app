param(
    [string]$CommitMessage = "feat(study-app): update app assets"
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Study App 독립 GitHub Pages 배포 시작" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

$srcDir = "C:\antigravity\study-app"
Set-Location $srcDir

# index.html 동기화 (루트 URL 및 study.html 모두 지원)
Copy-Item -Path (Join-Path $srcDir "study.html") -Destination (Join-Path $srcDir "index.html") -Force

# Git Lock 해제 및 정리
if (Test-Path ".git\index.lock") {
    Remove-Item ".git\index.lock" -Force -ErrorAction SilentlyContinue
}

# 변경사항 커밋 및 푸시
git add -A
$status = git status --porcelain
if ($status) {
    git commit -m $CommitMessage
    git push origin main
    Write-Host "✅ study-app (GitHub Pages) 푸시 성공!" -ForegroundColor Green
} else {
    Write-Host "ℹ️ study-app 변경사항 없음 (최신 상태)" -ForegroundColor Gray
}

Write-Host "`n========================================" -ForegroundColor Green
Write-Host " 🎉 독립 배포 완료! (https://no1korealtor.github.io/study-app/)" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
