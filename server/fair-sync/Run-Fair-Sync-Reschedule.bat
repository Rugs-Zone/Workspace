@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0fair-sync.ps1" -Reschedule
pause
