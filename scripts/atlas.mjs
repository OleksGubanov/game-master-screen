// Assemble interaction sheets from the actual, unmodified browser captures.
// The PNG originals can be kept outside Git for the owner's manual review.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const src = process.env.ATLAS ?? 'test-results/frames'
const target = process.env.REPORT ?? 'docs/audit/26.8.0'
const sha = process.env.REVISION
assert.match(sha ?? '', /^[a-f0-9]{40}$/)
const build = (await readFile('dist/nexus/index.html', 'utf8')).match(
  /name="nexus-build" content="(\w+)"/,
)[1]
const frames = (
  await Promise.all(
    ['matrix', 'actions', 'tools', 'embedded', 'spatial', 'refinement'].map(async (folder) =>
      JSON.parse(await readFile(src + '/' + folder + '/index.json', 'utf8')),
    ),
  )
).flat()
const groups = new Map()
for (const frame of frames) {
  const { group } = frame
  if (!groups.has(group)) groups.set(group, [])
  groups.get(group).push(frame)
}
const titles = {
  sdk: 'SpatialDock 26.8.4',
  card: 'Карточка',
  pick: 'Объект и вид',
  inline: 'Правка в карточке',
  journal: 'Журнал объекта',
  extend: 'Расширение • Рассудок',
  definitions: 'Работа с определением',
  design: 'Конструктор',
  templates: 'Шаблоны',
  views: 'Потребители и копии',
  pictures: 'Изображения хоста',
  export: 'Полотно и размеры',
  mask: 'Положение и диаметр маски',
  presets: 'Быстрый PNG и пресеты',
  graph: 'Граф',
  relations: 'Связи и выбор тега',
  packs: 'Наборы и конфликты',
  'host-actions': 'Управление доками и конфликт',
  source: 'Категории',
  draft: 'Черновики в двух доках',
  drag: 'Перестановка и группы',
  'definition-edit': 'Совместимое изменение схемы',
  rich: 'Ссылки и текст',
  text: 'Ссылки в обычном тексте',
  organize: 'Библиотека и классификация',
  external: 'Изолированное подключение',
  'data-tools': 'Команды редактора данных',
}
await mkdir(target + '/sheets', { recursive: true })
const url = 'https://github.com/OleksGubanov/game-master-screen/commit/' + sha
let md =
  '# Object Cards 26.8.0 · Визуальная приёмка\n\n[' +
  sha.slice(0, 12) +
  '](' +
  url +
  ') · Сборка `' +
  build +
  '` · ' +
  frames.length +
  ' кадров Chromium. Размеры в CSS-пикселях. Для полноэкранных сценариев указано всё окно, для остальных указан обрезанный до рабочей области кадр. Размеры исходного окна и точные координаты на листе находятся в [индексе](index.json).\n\n'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--no-sandbox'],
})
const page = await browser.newPage()
const index = []
try {
  for (const [key, items] of groups) {
    const title = titles[key] ?? items[0].label.split(' · ')[0]
    const renders = await Promise.all(
      items.map(async (x) => ({
        ...x,
        uri: 'data:image/png;base64,' + (await readFile(src + '/' + x.file)).toString('base64'),
      })),
    )
    const sheet = await page.evaluate(
      async ({ renders, title, sha, build }) => {
        await document.fonts.ready
        const maxWidth = 3150
        let x = 20,
          y = 78,
          row = 0,
          width = 0
        const coords = []
        for (const {
          size: [w, h],
        } of renders) {
          const cell = Math.max(w, 308)
          if (x + cell > maxWidth && x > 20) {
            y += row + 72
            row = 0
            x = 20
          }
          coords.push([x, y, cell])
          width = Math.max(width, x + cell + 20)
          x += cell + 16
          row = Math.max(row, h)
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = y + row + 70
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#0c131c'
        ctx.fillRect(0, 0, width, canvas.height)
        ctx.font = '600 22px system-ui'
        ctx.fillStyle = '#86e5cc'
        ctx.fillText(title, 20, 31, width - 40)
        ctx.fillStyle = '#b9c6d5'
        ctx.font = '14px system-ui'
        ctx.fillText('26.8.0   /   ' + sha.slice(0, 12) + '   /   ' + build, 20, 56)
        for (const [i, r] of renders.entries()) {
          const [x, y, cell] = coords[i]
          const img = new Image()
          img.src = r.uri
          await img.decode()
          ctx.drawImage(img, x, y)
          ctx.font = '600 14px system-ui'
          ctx.fillStyle = '#f1f6ff'
          ctx.fillText(i + 1 + '   ' + r.label, x, y + img.height + 23, cell)
          ctx.font = '13px system-ui'
          ctx.fillStyle = '#98bac2'
          ctx.fillText(
            r.size.join(' × ') + '   /   ' + r.scenario.replace(' ▾', ''),
            x,
            y + img.height + 44,
            cell,
          )
        }
        return { bytes: canvas.toDataURL('image/webp', 0.9).split(',')[1], coords }
      },
      { renders, title, sha, build },
    )
    const path = 'sheets/' + key + '.webp'
    await writeFile(target + '/' + path, Buffer.from(sheet.bytes, 'base64'))
    md += '## [' + title + '](' + path + ')\n\n'
    for (const [i, r] of items.entries()) {
      const { file, ...info } = r
      index.push({
        ...info,
        index: i + 1,
        sheet: path,
        origin: sheet.coords[i].slice(0, 2),
        revision: sha,
        build,
        original: file,
      })
      md += i + 1 + '. ' + r.label + ' · ' + r.size.join(' × ') + '\n'
    }
    md += '\n'
  }
} finally {
  await browser.close()
}
await writeFile(target + '/index.json', JSON.stringify(index, null, 2) + '\n')
await writeFile(target + '/ATLAS.md', md)
console.log(build, sha, frames.length, 'screenshots,', groups.size, 'sheets')
