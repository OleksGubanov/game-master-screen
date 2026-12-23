'use strict'
const { execFileSync } = require('node:child_process')
const { appendFileSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { isDeepStrictEqual } = require('node:util')

const root = join(__dirname, '..')
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trimEnd()

function onlyToolchainChanged(path, base) {
  if (!base) return false
  function withoutToolchain(text) {
    const data = JSON.parse(text)
    delete data.engines
    delete data.packageManager
    // Never strip metadata from installed dependencies.
    if (path === 'package-lock.json') {
      delete data.packages[''].engines
      delete data.packages[''].packageManager
    }
    return data
  }
  try {
    const before = withoutToolchain(git('show', `${base}:${path}`))
    const after = withoutToolchain(readFileSync(join(root, path), 'utf8'))
    return isDeepStrictEqual(before, after)
  } catch {
    // New, deleted or unreadable manifests cannot qualify for the exception.
    return false
  }
}

function classify(paths, base) {
  let kind = 'docs'
  for (const path of paths) {
    if (path.startsWith('docs/') || /^[^/]+\.md$/i.test(path) ||
        path.startsWith('.github/ISSUE_TEMPLATE/') || path === '.github/pull_request_template.md') continue
    if (path.startsWith('tests/') || path.startsWith('.github/') || path === '.gitignore' ||
        path.startsWith('.vscode/') || path === '.node-version' || path === '.python-version' ||
        ((path === 'package.json' || path === 'package-lock.json') && onlyToolchainChanged(path, base))) {
      kind = 'internal'
    } else {
      return 'product'
    }
  }
  return kind
}

function changesSince(base) {
  // A move out of the shipped tree must also count as a deletion.
  return git('diff', '--no-renames', '--name-only', '-z', base, '--').split('\0').filter(Boolean)
}

if (require.main === module) {
  const { BASE, GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_OUTPUT } = process.env
  const manual = GITHUB_EVENT_NAME === 'workflow_dispatch'
  let base = BASE
  if (!manual && (!base || /^0+$/.test(base))) {
    if (GITHUB_REF === 'refs/heads/main') throw Error('Не найдено предыдущее состояние main')
    base = git('merge-base', 'origin/main', 'HEAD')
  }
  const paths = manual ? [] : changesSince(base)
  const kind = manual ? 'manual' : classify(paths, base)
  const ui = manual || kind === 'product' || paths.some(p => p.startsWith('tests/') || p.startsWith('.github/workflows/'))
  console.log('Проверка', kind, '· изменено файлов', paths.length)
  appendFileSync(GITHUB_OUTPUT, `kind=${kind}\nui=${ui}\n`)
}

module.exports = { classify, changesSince }
