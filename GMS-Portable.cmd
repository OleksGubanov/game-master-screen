@echo off
setlocal EnableExtensions DisableDelayedExpansion
title GMS Unified - build Windows x64 Portable
set "GMS_ROOT=%~dp0"
set "GMS_TMP=%TEMP%\GMS-build-%RANDOM%-%RANDOM%-%RANDOM%"
set "GMS_NODE=node-v22.22.0-win-x64"
set "GMS_HASH=c97fa376d2becdc8863fcd3ca2dd9a83a9f3468ee7ccf7a6d076ec66a645c77a"
set "GMS_TEST="
set "GMS_ELECTRON_ZIP="
set "ELECTRON_SKIP_BINARY_DOWNLOAD=1"
set "NODE_ENV=development"
echo GMS Unified - build from THIS source folder. No installation or Git required.
echo Internet is needed for this build only. Keep this window open.
if not exist "%GMS_ROOT%package-lock.json" goto :missing
if not exist "%GMS_ROOT%scripts\windows.mjs" goto :missing
where.exe curl.exe >nul 2>&1 || goto :requirements
where.exe tar.exe >nul 2>&1 || goto :requirements
mkdir "%GMS_TMP%" || goto :failed
pushd "%GMS_ROOT%" || goto :failed
echo [1/4] Copying local sources without your profile or project files...
tar.exe -cf "%GMS_TMP%\source.tar" desktop modules scripts vendor/spatial-dock/src vendor/spatial-dock/tsconfig.json vendor/spatial-dock/package.json package.json package-lock.json contracts docs LICENSE || goto :stop
if exist .git git.exe rev-parse HEAD > "%GMS_TMP%\revision.txt" 2>nul
if exist REVISION copy /y REVISION "%GMS_TMP%\revision.txt" >nul
popd
pushd "%GMS_TMP%" || goto :failed
mkdir source || goto :stop
tar.exe -xf source.tar -C source || goto :stop
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $id=''; foreach($f in 'revision.txt','source/scripts/source-revision.txt'){if(Test-Path -LiteralPath $f){$s=([string](Get-Content -LiteralPath $f -Raw)).Trim(); if($s -match '^[a-f0-9]{40}$'){$id=$s;break}}};if(!$id){$id='local-'+(Get-FileHash -LiteralPath source.tar).Hash.ToLowerInvariant()};Set-Content -LiteralPath source/REVISION -Encoding ASCII -Value $id" || goto :stop
echo [2/4] Downloading and verifying temporary Node.js 22.22.0...
curl.exe -fLsS --retry 3 --proto "=https" -o node.zip "https://nodejs.org/dist/v22.22.0/%GMS_NODE%.zip" || goto :stop
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; if((Get-FileHash -LiteralPath node.zip).Hash -ne $env:GMS_HASH){throw 'Node.js checksum mismatch'}" || goto :stop
tar.exe -xf node.zip || goto :stop
set "PATH=%GMS_TMP%\%GMS_NODE%;%PATH%"
cd source || goto :stop
echo [3/4] Installing locked dependencies and building the desktop app...
call npm.cmd ci --no-audit --no-fund --ignore-scripts || goto :stop
call npm.cmd run build || goto :stop
echo [4/4] Verifying and preparing Windows x64 Electron...
call npm.cmd run portable || goto :stop
set "GMS_BUILD_MODE=%~1"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop';$b=Get-Content artifacts/build.json -Raw | ConvertFrom-Json;$zip=Join-Path 'artifacts' $b.filename; if((Get-FileHash -LiteralPath $zip).Hash -ne $b.zipSHA256){throw 'Portable checksum mismatch'};$out=Join-Path $env:GMS_ROOT ('Portable-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff'));New-Item -ItemType Directory -Path $out | Out-Null;if($env:GMS_BUILD_MODE -eq '--ci'){Copy-Item -LiteralPath $zip,'artifacts/build.json','artifacts/SHA256SUMS' -Destination $out}else{Expand-Archive -LiteralPath $zip -DestinationPath $out; if(!(Test-Path -LiteralPath (Join-Path $out 'GMS-Unified.exe') -PathType Leaf)){throw 'Portable executable missing'}; Copy-Item -LiteralPath 'artifacts/build.json' -Destination $out};Write-Host $out;Write-Host $b.zipSHA256" || goto :stop
popd
call :cleanup
if /i "%~1"=="--ci" exit /b 0
echo Done. Open the new Portable-... folder and run GMS-Unified.exe. No extraction needed.
start "" explorer.exe "%GMS_ROOT%."
pause
exit /b 0
:stop
popd
call :cleanup
goto :failed
:cleanup
powershell.exe -NoProfile -Command "$p=[IO.Path]::GetFullPath($env:GMS_TMP); if ((Split-Path -Parent $p) -eq [IO.Path]::GetFullPath($env:TEMP).TrimEnd([char]92) -and (Split-Path -Leaf $p) -match '^GMS-build-[0-9]+-[0-9]+-[0-9]+$') { Remove-Item -LiteralPath $p -Recurse -Force }"
exit /b 0
:missing
echo Extract the complete source ZIP first. Keep this CMD next to package.json.
goto :failed
:requirements
echo Windows 10 version 1803 or newer with curl.exe and tar.exe is required.
:failed
echo Build failed. Check the messages above.
if /i not "%~1"=="--ci" pause
exit /b 1
