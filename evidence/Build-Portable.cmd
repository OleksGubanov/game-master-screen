@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
title GMS Unified 26.1.0 - local portable build
if not exist "package-lock.json" goto :source
if exist ".git" goto :source
if exist "node_modules" goto :source
if exist "REVISION" goto :source
if exist "artifacts" goto :source
where.exe node.exe >nul 2>&1 || goto :needsnode
where.exe npm.cmd >nul 2>&1 || goto :needsnode
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||m===22&&n>=13?0:1)" || goto :needsnode
set "GMS_TEST="
set "GMS_ELECTRON_ZIP="
set "ELECTRON_SKIP_BINARY_DOWNLOAD=1"
>REVISION echo fcb0452de03f12e05bf0d5d3c35ac6b758b3607a
call npm.cmd ci --no-audit --no-fund || goto :failed
call npm.cmd run build || goto :failed
call npm.cmd run portable || goto :failed
powershell.exe -NoProfile -Command "$h = (Get-FileHash -Algorithm SHA256 -LiteralPath 'artifacts/GMS-Unified-26.1.0-Windows-x64.zip').Hash; if ($h -ne '8c6370b6b75a25c35b60bcf110aee0cc25f3c45f8b0b0c212ee5b113d9f8830a') { Write-Error 'Archive does not match acceptance build'; exit 1 }" || goto :failed
echo Verified GMS Unified 26.1.0 Windows x64 ZIP.
echo Extract the ZIP from the artifacts folder before opening GMS-Unified.exe.
start "" explorer.exe "%CD%\artifacts"
pause
exit /b 0

:needsnode
echo Install Node.js 22.22.0 with npm and run this file again.
pause
exit /b 1

:source
echo Use a fresh extraction of the full source ZIP, outside a Git checkout.
pause
exit /b 1

:failed
echo Build or verification failed. Check the output above. Use a fresh folder to retry.
pause
exit /b 1
