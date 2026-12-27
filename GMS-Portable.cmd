@echo off
setlocal EnableExtensions DisableDelayedExpansion
title GMS Unified 26.2.0 - Windows x64 Portable
set "GMS_OUT=%~dp0GMS-Unified-26.2.0-Windows-x64.zip"
set "GMS_SHA=e95ea81a2c866a103f965ef316cefa6147117428fdb79069e069ebdf4f627cd4"
set "GMS_SRC=38b7475bb69255f1f2305c78006725669105c5c0"
set "GMS_NODE=node-v22.22.0-win-x64"
set "GMS_BASE=https://nodejs.org/dist/v22.22.0"
set "GMS_TEST="
set "GMS_ELECTRON_ZIP="
set "ELECTRON_SKIP_BINARY_DOWNLOAD=1"
set "NODE_ENV=development"

echo GMS Unified 26.2.0 - Windows x64 Portable
echo This will download the pinned GMS sources and a temporary Node.js toolchain.
echo No installation is required. The ZIP will be saved next to this file.
echo.
if exist "%GMS_OUT%" goto :verify
where.exe curl.exe >nul 2>&1 || goto :requirements
where.exe tar.exe >nul 2>&1 || goto :requirements
set "GMS_TMP=%TEMP%\GMS-build-%RANDOM%-%RANDOM%-%RANDOM%"
mkdir "%GMS_TMP%" || goto :failed
pushd "%GMS_TMP%" || goto :failed

echo [1/4] Downloading GMS sources from GitHub...
curl.exe -fLsS --retry 3 --proto "=https" -o source.zip "https://github.com/OleksGubanov/game-master-screen/archive/%GMS_SRC%.zip" || goto :stop
mkdir source || goto :stop
tar.exe -xf source.zip -C source --strip-components 1 || goto :stop
if not exist source\package-lock.json goto :stop
>source\REVISION echo %GMS_SRC%

echo [2/4] Downloading and verifying Node.js 22.22.0...
curl.exe -fLsS --retry 3 --proto "=https" -o SHASUMS256.txt "%GMS_BASE%/SHASUMS256.txt" || goto :stop
curl.exe -fLsS --retry 3 --proto "=https" -o "%GMS_NODE%.zip" "%GMS_BASE%/%GMS_NODE%.zip" || goto :stop
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $n=$env:GMS_NODE+'.zip'; $h=(Get-FileHash -Algorithm SHA256 -LiteralPath $n).Hash; if ((Get-Content SHASUMS256.txt) -notcontains ($h+'  '+$n)) { throw 'Node.js checksum mismatch' }; Write-Output $h" || goto :stop
tar.exe -xf "%GMS_NODE%.zip" || goto :stop
set "PATH=%GMS_TMP%\%GMS_NODE%;%PATH%"
cd source || goto :stop
echo [3/4] Building GMS from the verified source revision...
call npm.cmd ci --no-audit --no-fund --ignore-scripts || goto :stop
call npm.cmd run build || goto :stop
echo [4/4] Packaging Electron for Windows x64. This can take a few minutes...
call npm.cmd run portable || goto :stop
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $z=(Resolve-Path 'artifacts/GMS-Unified-26.2.0-Windows-x64.zip').Path; if ((Get-FileHash -LiteralPath $z -Algorithm SHA256).Hash -ne $env:GMS_SHA) { throw 'Portable checksum mismatch' }; [IO.File]::Copy($z,$env:GMS_OUT,$false)" || goto :stop
popd
call :cleanup
:verify
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $h=(Get-FileHash -LiteralPath $env:GMS_OUT -Algorithm SHA256).Hash; if ($h -ne $env:GMS_SHA) { throw 'The existing ZIP differs. Use a new folder.' }; Write-Output $h" || goto :failed
echo.
echo Verified. Extract the complete ZIP and open GMS-Unified.exe.
echo "%GMS_OUT%"
if /i "%~1"=="--ci" exit /b 0
start "" explorer.exe /select,"%GMS_OUT%"
pause
exit /b 0

:stop
popd
call :cleanup
goto :failed
:cleanup
powershell.exe -NoProfile -Command "$p=[IO.Path]::GetFullPath($env:GMS_TMP); if ((Split-Path -Parent $p) -eq [IO.Path]::GetFullPath($env:TEMP).TrimEnd([char]92) -and (Split-Path -Leaf $p) -match '^GMS-build-[0-9]+-[0-9]+-[0-9]+$') { Remove-Item -LiteralPath $p -Recurse -Force }"
exit /b 0
:requirements
echo Windows 10 version 1803 or newer with curl.exe and tar.exe is required.
:failed
echo Could not prepare the Portable ZIP. Check the messages above.
if /i not "%~1"=="--ci" pause
exit /b 1
