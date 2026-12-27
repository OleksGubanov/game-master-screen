# The Windows CI workspace contains only test data. Start the portable
# launcher normally, then move the whole folder and start it again.
$ErrorActionPreference = 'Stop'
$version = (Get-Content -Raw evidence/build.json | ConvertFrom-Json).version
$folder = Join-Path $env:RUNNER_TEMP 'GMS test'
New-Item -ItemType Directory -Path $folder | Out-Null
Copy-Item -LiteralPath 'artifacts/GMS-Portable.exe' -Destination $folder
foreach ($pass in 1, 2) {
  if ($pass -eq 2) {
    $moved = Join-Path $env:RUNNER_TEMP 'Папка с игрой'
    Move-Item -LiteralPath $folder -Destination $moved
    $folder = $moved
  }
  $root = Join-Path $folder "GMS-$version"
  $native = Join-Path $root 'GMS-Unified.exe'
  $launcher = Start-Process -FilePath (Join-Path $folder 'GMS-Portable.exe') -PassThru
  if (!$launcher.WaitForExit(90000)) { throw "Launch $pass timed out" }
  if ($launcher.ExitCode -ne 0) { throw "Launch $pass failed with exit code $($launcher.ExitCode)" }
  $deadline = (Get-Date).AddSeconds(25)
  do {
    Start-Sleep -Milliseconds 300
    $window = Get-Process -Name GMS-Unified -ErrorAction SilentlyContinue |
      Where-Object { $_.Path -eq $native -and $_.MainWindowTitle -like 'GMS*' } |
      Select-Object -First 1
  } until ($window -or (Get-Date) -gt $deadline)
  if (!$window) { throw 'No GMS master window from the portable folder' }
  $marker = Join-Path $root 'GMSData/portable-check.txt'
  if ($pass -eq 1) {
    Set-Content -LiteralPath $marker -Value 'portable'
  } elseif ((Get-Content -LiteralPath $marker) -ne 'portable') {
    throw 'Profile did not travel with GMS'
  }
  $expected = (Get-FileHash -LiteralPath 'dist/portable/SHA256SUMS').Hash
  if ((Get-FileHash -LiteralPath "$root/SHA256SUMS").Hash -ne $expected) { throw 'Wrong payload' }
  foreach ($line in Get-Content -LiteralPath "$root/SHA256SUMS") {
    $digest, $file = $line -split '  ', 2
    if ((Get-FileHash -LiteralPath (Join-Path $root $file)).Hash -ne $digest) { throw "Changed $file" }
  }
  Write-Output "Portable launch $pass OK. $($window.MainWindowTitle) in $folder"
  if (!$window.CloseMainWindow() -or !$window.WaitForExit(20000)) { throw 'GMS did not exit' }
}
