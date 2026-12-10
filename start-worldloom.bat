@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Worldloom · 织世沙盘 (http://127.0.0.1:4321)
echo.
echo ============================================================
echo   Worldloom · 织世沙盘 正在启动...
echo   启动后浏览器会自动打开 http://127.0.0.1:4321
echo   (保持此窗口打开即可持续游玩，关闭此窗口即停止服务)
echo ============================================================
echo.
if not exist "server\dist\index.js" (
  echo [1/2] 首次启动正在构建项目...
  call npm.cmd run build
)
start /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4321"
node server\dist\index.js
pause
