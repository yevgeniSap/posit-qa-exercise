@echo off
cd /d "%~dp0"
echo === BO test only (no POS needed) ===
call npx playwright test tests/01-bo-item-with-group.spec.ts > test-run-bo-output.txt 2>&1
type test-run-bo-output.txt
echo.
call npx playwright show-report
pause
