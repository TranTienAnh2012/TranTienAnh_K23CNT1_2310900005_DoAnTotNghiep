@echo off
setlocal
title SmartEdu - Khoi dong toan bo he thong
set "ROOT_DIR=%~dp0"

echo ===================================================
echo [SmartEdu] Dang kiem tra va don dep tien trinh cu...
echo ===================================================

:: Giai phong cac cong cu neu dang bi chiem dung de tranh loi trung cong
for %%P in (8000 8001 5000 5173) do (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%%P " ^| findstr "LISTENING"') do (
        taskkill /f /pid %%a >nul 2>&1
    )
)

echo ===================================================
echo [SmartEdu] Dang khoi dong 4 dich vu SmartEdu...
echo ===================================================

:: 1. Khoi dong Python Face AI Service (Port 8000) - chi watch thu muc app/
echo [1/4] Khoi dong Python Face AI Microservice (Port 8000)...
start "SmartEdu - Face AI (Port 8000)" cmd /k "cd /d "%ROOT_DIR%Face_ai" && python -u -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app"

:: 2. Khoi dong Python RAG Chat AI Service (Port 8001) - chi watch thu muc app/ (tranh restart khi ghi chroma_db)
echo [2/4] Khoi dong Python RAG Chat AI Microservice (Port 8001)...
start "SmartEdu - RAG Chat AI (Port 8001)" cmd /k "cd /d "%ROOT_DIR%Rag_Chat_AI" && python -u -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload --reload-dir app"

:: 3. Khoi dong Node.js Backend Server (Port 5000)
echo [3/4] Khoi dong Node.js Backend API Server (Port 5000)...
start "SmartEdu - Backend Node (Port 5000)" cmd /k "cd /d "%ROOT_DIR%Backend_nodejs" && npm run dev"

:: 4. Khoi dong React Frontend (Port 5173)
echo [4/4] Khoi dong React Frontend (Port 5173)...
start "SmartEdu - Frontend Vite (Port 5173)" cmd /k "cd /d "%ROOT_DIR%Frontend_react" && npm run dev"

echo.
echo [SmartEdu] Dang cho cac dich vu san sang (toi da ~30 giay)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$targets = @(@{Name='Backend Node (5000)';Url='http://127.0.0.1:5000/api/health'},@{Name='Frontend Vite (5173)';Url='http://127.0.0.1:5173/'},@{Name='RAG Chat AI (8001)';Url='http://127.0.0.1:8001/health'},@{Name='Face AI (8000)';Url='http://127.0.0.1:8000/health'}); $ready = @{}; for ($i=0; $i -lt 30; $i++) { foreach ($t in $targets) { if ($ready[$t.Name]) { continue }; try { $r = Invoke-WebRequest -Uri $t.Url -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { $ready[$t.Name] = $true; Write-Host ('  [SAN SANG] ' + $t.Name + ' -> ' + $t.Url) -ForegroundColor Green } } catch {} }; if ($ready.Count -eq $targets.Count) { break }; Start-Sleep -Seconds 1 }; foreach ($t in $targets) { if (-not $ready[$t.Name]) { Write-Host ('  [CHUA PHAN HOI] ' + $t.Name + ' - Kiem tra cua so terminal cua dich vu nay.') -ForegroundColor Yellow } }"

echo.
echo ===================================================
echo [SmartEdu] Dia chi truy cap he thong:
echo - Frontend React:        http://localhost:5173
echo - Backend API:           http://localhost:5000/api/health
echo - RAG Chat AI Service:   http://127.0.0.1:8001/health
echo - Face AI Microservice:  http://127.0.0.1:8000/health
echo ===================================================
pause
