@echo off
echo ===================================================
echo Starting Personal Finance Tracker Development Environment
echo ===================================================

echo 1. Starting Backend Server (Port 3000)...
start "Finance Backend" cmd /k "node backend/server.js"

echo 2. Starting Frontend Server (Port 8080)...
start "Finance Frontend" cmd /k "npx http-server ./frontend -p 8080 -c-1"

echo ===================================================
echo Servers are starting...
echo Backend: http://localhost:3000
echo Frontend: http://localhost:8080
echo ===================================================
timeout /t 3
explorer "http://localhost:8080"
