import { downloadArtifact } from '@electron/get'
import { execFileSync } from 'node:child_process'
import { readFile, mkdtemp, writeFile, mkdir, copyFile, rename } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
const { version } = JSON.parse(await readFile('package.json'))
const name = 'GMS-Map-' + version,
  runtime = '45.8.2'
const archive = await downloadArtifact({
  version: runtime,
  platform: 'win32',
  arch: 'x64',
  artifactName: 'electron',
  cacheRoot: resolve(process.env.ELECTRON_CACHE || '.deps/electron'),
})
const cwd = await mkdtemp('dist/win-')
execFileSync('unzip', ['-q', archive, '-x', 'resources/default_app.asar'], { cwd })
const app = join(cwd, 'resources', 'app')
await mkdir(app, { recursive: true })
await rename(join(cwd, 'electron.exe'), join(cwd, 'GMS-Map.exe'))
await copyFile('dist/' + name + '.html', join(app, 'index.html'))
await copyFile('modules/map/demo/main.cjs', join(app, 'main.cjs'))
await copyFile('LICENSE', join(app, 'LICENSE'))
await writeFile(
  join(app, 'package.json'),
  JSON.stringify({ name: 'gms-map', version, main: 'main.cjs' }),
)
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
await writeFile(
  join(cwd, 'README.txt'),
  'GMS Map ' +
    version +
    ' / ' +
    sha +
    ' / Electron ' +
    runtime +
    ' x64\r\nРаспакуйте целиком в доступную для записи папку. Запустите GMS-Map.exe. Локальные данные в папке Profile. Переносите проект через JSON. Сборка для проверки, без цифровой подписи.\r\n',
)
const dest = resolve('dist', name + '-Windows-x64.zip')
execFileSync('zip', ['-q', '-1', '-r', dest, '.'], { cwd })
execFileSync('unzip', ['-tq', dest])
for (const file of [dest, resolve('dist', name + '.html')])
  console.log(
    createHash('sha256')
      .update(await readFile(file))
      .digest('hex'),
    file,
  )
