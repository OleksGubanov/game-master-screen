# Проверяет свежие пакеты только на одноразовой машине GitHub Actions.
$ErrorActionPreference = 'Stop'
if ($env:GMS_RUNNER -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'Тест установки предназначен для временного Windows runner GitHub'
}
Add-Type -AssemblyName System.Drawing
$doc = Get-Content docs/ADVENTURE_API.md -Raw -Encoding utf8
$sample = Join-Path $env:RUNNER_TEMP 'example'
$file = Join-Path $env:RUNNER_TEMP 'Переправа.gmadv'
New-Item -ItemType Directory -Path $sample | Out-Null
$manifest = ($doc -split '### Приключение.json')[1].Split('#')[0].Trim()
$manifest | Set-Content "$sample/Приключение.json" -Encoding utf8
foreach ($row in [regex]::Matches($doc, '(?m)^\| (.+?\.json) \| `(.+?)`')) {
  $path = Join-Path $sample $row.Groups[1].Value
  New-Item -ItemType File -Path $path -Force | Out-Null
  $row.Groups[2].Value | Set-Content $path -Encoding utf8
}
$image = [System.Drawing.Bitmap]::new(64,64)
$image.Save("$sample/Карты/Берег.jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg)
$image.Save("$sample/Герои/Следопыт.png", [System.Drawing.Imaging.ImageFormat]::Png)
$image.Save("$sample/Карточки/След.png", [System.Drawing.Imaging.ImageFormat]::Png)
$image.Dispose()
[IO.Compression.ZipFile]::CreateFromDirectory($sample, $file)
$title = ($manifest | ConvertFrom-Json).title
function Test-AdventureWindow($exe, $expectedIndex = $null, [switch]$ViaShell) {
  if ($ViaShell) {
    $app = Start-Process -FilePath $file -Verb Open -PassThru
    if (!$app -or $app.Path -ne $exe) { throw 'Windows открыла другой обработчик .gmadv' }
  } else {
    $app = Start-Process -FilePath $exe -ArgumentList ('"' + $file + '"') -PassThru
  }
  try {
    foreach ($i in 1..60) {
      Start-Sleep -Milliseconds 500
      $app.Refresh()
      if ($app.HasExited) { throw 'Приложение закрылось' }
      if ($app.MainWindowTitle -like "$title · *") {
        if ($expectedIndex -and !(Test-Path $expectedIndex)) { continue }
        Write-Host $app.MainWindowTitle
        return
      }
    }
    throw "Пример не открылся. Заголовок окна — $($app.MainWindowTitle)"
  } finally {
    if (!$app.HasExited) {
      if (!$app.CloseMainWindow() -or !$app.WaitForExit(10000)) { $app.Kill($true) }
    }
  }
}
Add-Type -AssemblyName System.Windows.Forms
Write-Host "Подключено мониторов Windows — $([Windows.Forms.Screen]::AllScreens.Count)"
$portable = Get-ChildItem dist/*_Portable.zip
if ($portable) {
  $folder = Join-Path $env:RUNNER_TEMP 'Portable'
  [IO.Compression.ZipFile]::ExtractToDirectory($portable.FullName, $folder)
  if ((Get-Content "$folder/portable.ini" -Raw) -ne 'portable') { throw 'Проверьте portable.ini' }
  Test-AdventureWindow "$folder/Ширма мастера.exe" "$folder/Профиль/Документы.json"
  if (!(Test-Path "$folder/Профиль/Документы.json")) { throw 'Проверьте переносимый профиль' }
  Set-Content "$folder/portable.ini" -Value 'system' -Encoding ascii
  Test-AdventureWindow "$folder/Ширма мастера.exe"
  Write-Host 'Оба режима переносимой версии проверены'
}
$setup = Get-ChildItem dist/*_Setup.exe
if ($setup) {
  $folder = Join-Path $env:RUNNER_TEMP 'Installed'
  $install = Start-Process -FilePath $setup.FullName -ArgumentList "/S /D=$folder" -PassThru -Wait
  if ($install.ExitCode) { throw 'Ошибка установки' }
  $exe = Join-Path $folder 'Ширма мастера.exe'
  if (Test-Path "$folder/portable.ini") { throw 'Переносимый режим в установщике' }
  $classes = 'Registry::HKEY_CURRENT_USER\Software\Classes'
  $type = (Get-Item "$classes\.gmadv").GetValue('')
  $command = (Get-Item "$classes\$type\shell\open\command").GetValue('')
  if (!$command.Contains($exe, [StringComparison]::OrdinalIgnoreCase) -or !$command.Contains('"%1"')) {
    throw "Обработчик .gmadv — $command"
  }
  Test-AdventureWindow $exe -ViaShell
  $remove = Get-ChildItem "$folder/Uninstall*.exe" -ErrorAction Stop
  $uninstall = Start-Process $remove.FullName -ArgumentList '/S' -Wait -PassThru
  if ($uninstall.ExitCode -or (Test-Path $exe) -or !(Test-Path $file)) { throw 'Ошибка удаления' }
  if (Test-Path "$classes\.gmadv") {
    if ((Get-Item "$classes\.gmadv").GetValue('') -eq $type) { throw 'Остался обработчик .gmadv' }
  }
  Write-Host 'Установка, регистрация .gmadv, запуск и удаление проверены'
}
