# Exercise precisely the GitHub source ZIP path, without a .git directory.
$ErrorActionPreference = 'Stop'
$inputDir = Join-Path $env:RUNNER_TEMP 'GMS local build'
$archive = Join-Path $env:RUNNER_TEMP 'gms-sources.zip'
git archive --format=zip --output=$archive HEAD
if ($LASTEXITCODE) { throw 'Source archive failed' }
Expand-Archive -LiteralPath $archive -DestinationPath $inputDir
Push-Location $inputDir
try {
  & '.\GMS-Portable.cmd' --ci
  if ($LASTEXITCODE) { throw 'Portable CMD failed' }
  $output = @(Get-ChildItem -Directory -Filter 'Portable-*')
  if ($output.Count -ne 1) { throw 'Expected one new output folder' }
  $meta = Get-Content -Raw -LiteralPath (Join-Path $output[0].FullName 'build.json') | ConvertFrom-Json
  if ($meta.sha -ne $env:GITHUB_SHA) { throw 'Wrong build revision' }
  $zip = Join-Path $output[0].FullName $meta.filename
  $digest = (Get-FileHash -LiteralPath $zip).Hash
  if ($digest -ne $meta.zipSHA256) { throw 'ZIP hash mismatch' }
} finally { Pop-Location }
if ($digest -ne (Get-FileHash -LiteralPath (Join-Path 'artifacts' $meta.filename)).Hash) { throw 'Different ZIP from the tested EXE' }
Write-Output "Same Windows ZIP with the standalone source builder: $digest"
