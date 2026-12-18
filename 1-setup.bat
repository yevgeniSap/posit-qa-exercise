@echo off
cd /d "%~dp0"
echo === npm install ===
call npm install
if errorlevel 1 (echo npm install failed & pause & exit /b 1)
echo === setup: sign in to BO and POS in the Chrome window, then close it ===
call npm run setup
echo.
echo Setup finished. Now run 2-run-tests.bat
pause
