Write-Host "Git 최신 정상 커밋에서 study-app 핵심 파일(js/, study.html, style.css)을 복원합니다..." -ForegroundColor Cyan
Set-Location "C:\antigravity\study-app"
git checkout HEAD -- js study.html index.html style.css
Write-Host "복원이 완료되었습니다!" -ForegroundColor Green
