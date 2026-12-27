import { mkdir, writeFile } from 'node:fs/promises'
export const button = (s, name) => s.getByRole('button', { name, exact: true }).first()
export const choose = (p, label) =>
  p.locator('.popup:visible').getByText(label, { exact: true }).first().click()
export async function scenario(p, label) {
  await button(p, 'Сценарий').click()
  await choose(p, label)
}
export const scenes = [
  'Игровая сессия',
  'Подготовка объектов',
  'Конструирование визуализаций',
  'Экспорт',
  'Классификация',
  'Работа с изображениями',
  'Контракты интеграции',
  'Свободная песочница',
  'Один встроенный док',
]
export const ready = async (p) =>
  p.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
export function recorder(p, suite) {
  let frames = []
  return async (group, label, target, scenario) => {
    if (!process.env.ATLAS) return
    const dir = process.env.ATLAS + '/' + suite
    await mkdir(dir, { recursive: true })
    await ready(p)
    const vp = p.viewportSize()
    const rect = target ? await target.boundingBox() : { x: 0, y: 0, ...vp }
    const filename = suite + '/' + String(frames.length + 1).padStart(3, '0') + '.png'
    await p.screenshot({
      clip: rect,
      path: process.env.ATLAS + '/' + filename,
      animations: 'disabled',
    })
    frames.push({
      group,
      label,
      scenario: scenario ?? (await p.locator('.scenario').innerText()),
      viewport: [vp.width, vp.height],
      size: [Math.round(rect.width), Math.round(rect.height)],
      file: filename,
    })
    await writeFile(dir + '/index.json', JSON.stringify(frames, null, 2))
  }
}
