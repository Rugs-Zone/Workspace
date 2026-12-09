@echo off
rem Rugs Mail server runner: starts the mail server and restarts it if it ever stops.
cd /d "%~dp0"
:loop
rem 9 Dec 2026 (audit P2-15): keep the log under 10 MB, last 5 kept
for %%A in (server-log.txt) do if %%~zA GTR 10485760 (
  if exist server-log.5.txt del server-log.5.txt
  if exist server-log.4.txt ren server-log.4.txt server-log.5.txt
  if exist server-log.3.txt ren server-log.3.txt server-log.4.txt
  if exist server-log.2.txt ren server-log.2.txt server-log.3.txt
  if exist server-log.1.txt ren server-log.1.txt server-log.2.txt
  ren server-log.txt server-log.1.txt
)
echo %date% %time% starting >> server-log.txt
node server.mjs >> server-log.txt 2>&1
echo %date% %time% stopped, restarting in 10 s >> server-log.txt
ping -n 11 127.0.0.1 >nul
goto loop
