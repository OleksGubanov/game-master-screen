# Только временная Windows-машина. Проверяем штатные профили без подмены userData.
$ErrorActionPreference = 'Stop'
if ($env:GMS_RUNNER -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'Тест установки предназначен для временного Windows runner GitHub'
}
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$portable = Get-Item "dist/Ширма_мастера_${version}_Portable.zip"
$setup = Get-Item "dist/Ширма_мастера_${version}_Setup.exe"
$expected = (Get-FileHash 'dist/win-unpacked/resources/app.asar').Hash
$system = Join-Path $env:APPDATA 'ShirmaConfluence'
function Test-StudioPackage($folder, $profile) {
  if ((Get-FileHash "$folder/resources/app.asar").Hash -ne $expected) {
    throw "Содержимое $folder отличается от сборки"
  }
  $env:GMS_PACKAGED = '1'
  $env:GMS_PROFILE = $profile
  $env:ELECTRON_BIN = (Get-Item "$folder/Ширма мастера.exe").FullName
  node tests/studio-electron.cjs
  if ($LASTEXITCODE -ne 0) { throw "Ошибка запуска $folder" }
  if (!(Test-Path "$profile/IndexedDB") -or !(Test-Path "$profile/copy.gmsdesk")) {
    throw "Ошибка сохранения в $profile"
  }
  Remove-Item "$profile/copy.gmsdesk"
}

$folder = Join-Path $env:RUNNER_TEMP 'Portable'
[IO.Compression.ZipFile]::ExtractToDirectory($portable.FullName, $folder)
if ((Get-Content "$folder/portable.ini" -Raw) -ne 'portable') { throw 'Проверьте portable.ini' }
Test-StudioPackage $folder "$folder/Профиль"
Set-Content "$folder/portable.ini" -Value 'system' -Encoding ascii
Test-StudioPackage $folder $system

$folder = Join-Path $env:RUNNER_TEMP 'Installed'
$install = Start-Process -FilePath $setup.FullName -ArgumentList "/S /D=$folder" -PassThru -Wait
if ($install.ExitCode) { throw 'Ошибка установки' }
try {
  if (Test-Path "$folder/portable.ini") { throw 'Переносимый режим в установщике' }
  Test-StudioPackage $folder $system
} finally {
  $remove = Get-ChildItem "$folder/Uninstall*.exe" -ErrorAction Stop
  $uninstall = Start-Process $remove.FullName -ArgumentList '/S' -Wait -PassThru
  if ($uninstall.ExitCode -or (Test-Path "$folder/Ширма мастера.exe")) { throw 'Ошибка удаления' }
}
