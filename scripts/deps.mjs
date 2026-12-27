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


// Both providers must resolve the host copy of World Core.
const sharedCore = resolve('.deps/cards')
for (const key of ['map', 'scenario']) {
  const nested = resolve('.deps', key, '.deps')
  mkdirSync(nested, { recursive: true })
  const link = resolve(nested,'cards')
  if (!existsSync(link)) symlinkSync(sharedCore, link, 'junction')
  if (realpathSync(link) !== realpathSync(sharedCore)) throw Error('Duplicate World Core')
}
