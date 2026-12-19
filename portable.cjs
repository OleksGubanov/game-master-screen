'use strict'

// Только ZIP получает portable.ini. Установщик использует обычный профиль Windows.
const { execFileSync } = require('node:child_process')

module.exports = ({ artifactPaths }) => {
  for (const zip of artifactPaths.filter(name => name.endsWith('_Portable.zip'))) {
    if (process.platform === 'win32') {
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
        $ErrorActionPreference = 'Stop'
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $zip = [IO.Compression.ZipFile]::Open($env:GMS_ARCHIVE, 'Update')
        try {
          $entry = $zip.CreateEntry('portable.ini').Open()
          try { $entry.Write([Text.Encoding]::ASCII.GetBytes('portable'), 0, 8) }
          finally { $entry.Dispose() }
        } finally { $zip.Dispose() }
      `], { env: { ...process.env, GMS_ARCHIVE: zip } })
    } else {
      execFileSync('python3', ['-c',
        'import sys,zipfile\nwith zipfile.ZipFile(sys.argv[1],"a") as z: z.writestr("portable.ini","portable")', zip])
    }
  }
  return []
}
