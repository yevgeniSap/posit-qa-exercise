@echo off
cd /d "%~dp0"
echo === Close the POS tab in your regular Chrome first (single POS session) ===
call npx playwright test > test-run-output.txt 2>&1
type test-run-output.txt
echo.
echo Opening the HTML report...
call npx playwright show-report
pause
