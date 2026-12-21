param(
    [string]$CommitMessage = "feat(study-app): update app assets",
    [switch]$ForceBump
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Study App 독립 GitHub Pages 배포 시작" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

$srcDir = "C:\antigravity\study-app"
Set-Location $srcDir

# Git Lock 해제 및 정리
if (Test-Path ".git\index.lock") {
    Remove-Item ".git\index.lock" -Force -ErrorAction SilentlyContinue
}

$studyPath = Join-Path $srcDir "study.html"
$indexPath = Join-Path $srcDir "index.html"

$pendingStatus = git status --porcelain
if ($pendingStatus -or $ForceBump) {
    # 캐시 버스팅 버전 자동 갱신 (로컬 CSS/JS 에셋 대상)
    $versionTag = Get-Date -Format "yyyyMMdd_HHmmss"
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    $html = [System.IO.File]::ReadAllText($studyPath, [System.Text.Encoding]::UTF8)
    $updatedHtml = [regex]::Replace(
        $html,
        '((?:href|src)="(?:style\.css|quiz-data\.js|workbook-data\.js|review-engine\.js|js/[a-zA-Z0-9_\-]+\.js)\?v=)[^"]+(")',
        ('${1}' + $versionTag + '${2}')
    )
    if ($updatedHtml -ne $html) {
        [System.IO.File]::WriteAllText($studyPath, $updatedHtml, $utf8NoBom)
        Write-Host "🔖 캐시 버전 자동 갱신: v=$versionTag" -ForegroundColor Yellow
    }
}

# index.html 동기화 (루트 URL 및 study.html 모두 지원)
Copy-Item -Path $studyPath -Destination $indexPath -Force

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
