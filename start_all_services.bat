@echo off
title SmartEdu - Khoi dong toan bo he thong
echo ===================================================
echo [SmartEdu] Dang khoi dong toan bo he thong SmartEdu...
echo ===================================================

:: 1. Khoi dong Python Face AI Service (Port 8000)
echo [1/4] Khoi dong Python Face AI Microservice (Port 8000)...
start "SmartEdu - Face AI (Port 8000)" cmd /k "cd /d %~dp0Face_ai && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

:: 2. Khoi dong Python RAG Chat AI Service (Port 8001)
echo [2/4] Khoi dong Python RAG Chat AI Microservice (Port 8001)...
start "SmartEdu - RAG Chat AI (Port 8001)" cmd /k "cd /d %~dp0Rag_Chat_AI && python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload"

:: 3. Khoi dong Node.js Backend Server (Port 5000)
echo [3/4] Khoi dong Node.js Backend API Server (Port 5000)...
start "SmartEdu - Backend Node (Port 5000)" cmd /k "cd /d %~dp0Backend_nodejs && npm run dev"

:: 4. Khoi dong React Frontend (Port 5173)
echo [4/4] Khoi dong React Frontend (Port 5173)...
start "SmartEdu - Frontend Vite (Port 5173)" cmd /k "cd /d %~dp0Frontend_react && npm run dev"

echo ===================================================
echo [SmartEdu] Tat ca cac dich vu da duoc khoi chay!
echo - Face AI Microservice:  http://127.0.0.1:8000
echo - RAG Chat AI Service:   http://127.0.0.1:8001
echo - Backend API:           http://localhost:5000
echo - Frontend React:        http://localhost:5173
echo ===================================================
pause

