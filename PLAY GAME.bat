@echo off
title THE LAST AUTO
cd /d "%~dp0"
echo Starting THE LAST AUTO...
start "" "http://127.0.0.1:5173/"
call npm.cmd run dev -- --port 5173 --host 127.0.0.1
pause
