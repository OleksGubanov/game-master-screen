import { execFileSync } from 'node:child_process'
import {
  readFileSync,
  mkdirSync,
  existsSync,
  copyFileSync,
  symlinkSync,
  realpathSync,
} from 'node:fs'
import { resolve } from 'node:path'
import pins from '../contracts/pins.json' with { type: 'json' }
// Separate detached checkouts. Never reset or overwrite another working tree.
for (const [key, { repo, sha, version }] of Object.entries(pins)) {
  const cwd = resolve('.deps', key)
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  if (!existsSync(cwd + '/.git')) {
    mkdirSync(cwd, { recursive: true })
    git('init', '-q')
    git(
      'fetch',
      '--depth=1',
      process.env['GMS_' + key.toUpperCase()] || 'https://github.com/OleksGubanov/' + repo + '.git',
      sha,
    )
    git('checkout', '-q', '--detach', sha)
  }
  if (
    git('rev-parse', 'HEAD') !== sha ||
    git('status', '--porcelain', '--untracked-files=no') ||
    JSON.parse(readFileSync(cwd + '/package.json')).version !== version
  )
    throw Error('Проверьте ревизию в ' + cwd)
  console.log(repo, sha, version)
  if (key === 'dock') {
    execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc')], {
      cwd,
      stdio: 'inherit',
    })
    for (const name of ['base', 'light', 'dark'])
      copyFileSync(cwd + '/src/themes/' + name + '.css', cwd + '/dist/themes/' + name + '.css')
  }
}

// Map's public entry expects a sibling checkout of Cards. Link the exact
// same physical module in the test fixture, including on Windows.
const sharedCore = resolve('.deps/cards')
const mapCore = resolve('.deps/map/.deps/cards')
mkdirSync(resolve('.deps/map/.deps'), { recursive: true })
if (!existsSync(mapCore)) symlinkSync(sharedCore, mapCore, 'junction')
if (realpathSync(mapCore) !== realpathSync(sharedCore))
  throw Error('Map must use the same Cards checkout')
