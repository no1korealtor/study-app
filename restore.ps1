Write-Host "Git 최신 정상 커밋에서 app.js를 복원합니다..." -ForegroundColor Cyan
Set-Location "C:\antigravity\study-app"
git checkout HEAD -- app.js
Write-Host "복원 완료!" -ForegroundColor Green
