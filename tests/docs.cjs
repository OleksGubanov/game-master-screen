'use strict'
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { posix } = require('node:path')
const assert = require('node:assert/strict')

// Check the Git tree, including screenshots and relative paths with case-sensitive names.
const files = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean))
let pages = 0, links = 0
for (const file of files) {
  if (!file.endsWith('.md')) continue
  const body = readFileSync(file, 'utf8').replace(/^\x60{3}.*?^\x60{3}/gms, '')
  assert.match(body, /^#{1,6}\s+\S/m, `${file} — нет заголовка`)
  pages++
  for (const [, url] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(url)) continue
    const target = posix.join(posix.dirname(file), decodeURIComponent(url.split(/[?#]/)[0]))
    assert.ok(files.has(target) || files.has(posix.join(target, 'README.md')), `${file} → ${url}`)
    links++
  }
}
console.log('Markdown · документов', pages, '· локальных ссылок на файлы', links)
