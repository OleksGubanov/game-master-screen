'use strict'
const { execFileSync } = require('node:child_process')
const { appendFileSync } = require('node:fs')
const { join } = require('node:path')

const git = (...args) => execFileSync('git', args, { cwd: join(__dirname, '..'), encoding: 'utf8' }).trimEnd()

function classify(paths) {
  let kind = 'docs'
  for (const path of paths) {
    if (path.startsWith('docs/') || /^[^/]+\.md$/i.test(path) ||
        path.startsWith('.github/ISSUE_TEMPLATE/') || path === '.github/pull_request_template.md') continue
    if (path.startsWith('tests/') || path.startsWith('.github/') || path === '.gitignore') {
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
  const kind = manual ? 'manual' : classify(paths)
  const ui = manual || kind === 'product' || paths.some(p => ['tests/smoke.py', 'tests/requirements.txt'].includes(p))
  console.log('Проверка', kind, '· изменено файлов', paths.length)
  appendFileSync(GITHUB_OUTPUT, `kind=${kind}\nui=${ui}\n`)
}

module.exports = { classify, changesSince }
