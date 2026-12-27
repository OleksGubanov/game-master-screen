import '@fontsource-variable/golos-text'
import '../../../.deps/dock/dist/themes/base.css'
import '../../../.deps/dock/dist/themes/dark.css'
import '../src/style.css'
import './style.css'
import { DockCore, single } from '../../../.deps/dock/dist/core/index.js'
import { DockRenderer } from '../../../.deps/dock/dist/renderer/index.js'
import {
  mountPresentation,
  composition,
  layerOf,
  validateState,
  prepId,
  controlId,
  el,
  button,
  icon,
  select,
  dialog,
  statuses,
} from '../src/index.mjs'
import { browserHost } from '../../../desktop/browser.mjs'
import { makeProviders } from './providers.mjs'
const storageKey = 'gms.presentation.demo.v1'
const bar = document.querySelector('#bar'),
  info = document.querySelector('#info'),
  noticeBox = document.querySelector('#notice')
let timeout
function notice(text) {
  noticeBox.textContent = text
  noticeBox.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => (noticeBox.hidden = true), 4200)
}
const saved = el('span', 'saved', 'Открытие…')
info.append(saved, el('span', 'grow'), el('span', 'version', 'GMS Presentation · ' + __BUILD__))
function blank() {
  const a = composition('Горный перевал', 'peak')
  const b = composition('Весть из долины', 'forest')
  b.layers.push({ ...layerOf('fragment'), scale: 64, y: 28 })
  const c = composition('Разведка', 'map')
  return {
    state: { version: 1, scenes: [a, b, c], selected: a.key, contexts: {} },
    settings: { epochs: {}, denied: [] },
  }
}
function layout() {
  const model = single(1440, 850, 'desk')
  model.areas[0].content = prepId
  const core = new DockCore(model)
  core.execute({
    type: 'split',
    id: 'desk',
    side: 'right',
    at: 910,
    content: controlId,
    newId: 'screen',
  })
  return core
}
async function start() {
  const host = window.presentationHost || browserHost()
  let data, core
  const raw = localStorage.getItem(storageKey)
  if (raw) {
    try {
      data = JSON.parse(raw)
      validateState(data.state)
      core = new DockCore(data.layout)
      if (!Array.isArray(data.settings.denied) || !data.settings.epochs || !data.state.contexts)
        throw Error()
    } catch {
      localStorage.setItem(storageKey + '.backup', raw)
      data = null
      notice('Настройки повреждены. Исходная копия сохранена отдельно.')
    }
  }
  data ??= blank()
  core = data.layout ? core : layout()
  const { state, settings } = data
  function save() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ state, settings, layout: JSON.parse(core.serialize()) }),
      )
      saved.textContent = 'Сохранено локально'
    } catch {
      saved.textContent = 'Ошибка записи · черновик в памяти'
    }
  }
  const providers = await makeProviders(settings, save, notice)
  const brand = el(
    'div',
    'brand',
    el('i', 'mark', icon('radio', 23)),
    el('strong', '', 'Ширма'),
    el('span', '', '/'),
    el('b', '', 'Эфир'),
  )
  const output = el('div', 'row connection')
  const target = select('Монитор', [], null, () => {})
  const connect = button(
    'Подключить',
    'power',
    () => host.connect(target.value),
    'Подключить',
    'connect',
  )
  const close = button('Отключить', 'power', () => host.disconnect(), 'Отключить')
  const blackout = button(
    'Затемнить · Ctrl+Shift+B',
    'black',
    () => module.director.curtain(),
    'Затемнить',
    'blackout',
  )
  const key = el('kbd', '', 'Ctrl Shift B')
  blackout.append(key)
  const hint = el('span', 'hint')
  async function reloadDisplays() {
    const { displays, shortcut } = await host.list()
    target.replaceChildren(...displays.map((d) => new Option(d.name, d.id)))
    hint.textContent = shortcut ? 'Ctrl+Shift+B · глобально' : 'Ctrl+Shift+B · в окне'
  }
  await reloadDisplays()

  const bridge = {
    ...host,
    listen: (fn) =>
      host.listen((e) => {
        if (e.kind === 'displays') reloadDisplays()
        else fn(e)
      }),
  }
  const status = (d) => {
    const connected = !!d.session
    if (['hiding', 'offline', 'error'].includes(d.status))
      document.querySelectorAll('.private-trial').forEach((v) => {
        v.muted = true
        v.pause()
      })
    connect.hidden = connected
    close.hidden = !connected
    target.disabled = connected
    hint.title = statuses[d.status]
    if (d.status === 'error')
      notice('Экран отключён. Проверьте дисплей и разрешение всплывающих окон.')
  }
  const module = mountPresentation({ state, host: bridge, providers, save, notice, status })
  status(module.director)
  function run(cmd) {
    const result = core.execute(cmd)
    if (!result.ok) notice(result.reason || 'Команда раскладки недоступна')
  }
  function dock(id) {
    const { areas } = core.layout
    const found = areas.find((a) => a.content === id)
    if (found) {
      if (found.collapsed) run({ type: 'restore', id: found.id })
      else notice('Док уже открыт')
      return
    }
    const empty = areas.find((a) => !a.content)
    if (empty) run({ type: 'replaceContentReference', id: empty.id, content: id })
    else
      run({
        type: 'split',
        id: areas[0].id,
        side: id === prepId ? 'left' : 'right',
        newId: crypto.randomUUID(),
        content: id,
      })
  }
  function settingsDialog() {
    const d = dialog('Рабочее место')
    const option = (name, glyph, fn) =>
      button(
        name,
        glyph,
        () => {
          fn()
          d.close()
        },
        name,
      )
    d.append(
      option('Открыть подготовку', 'layers', () => dock(prepId)),
      option('Открыть контроль', 'monitor', () => dock(controlId)),
      option('Отменить раскладку', 'undo', () => run({ type: 'undo' })),
      option('Вернуть раскладку', 'redo', () => run({ type: 'redo' })),
      el(
        'p',
        'muted',
        'Источник заменяет выбранный слой. Кнопка «+» добавляет слой поверх него. «Обновить» отправляет новую композицию. Esc в окне игроков гасит экран.',
      ),
      el(
        'p',
        'muted',
        'Учебный мир. Звук видео включается явно при показе. Снимок сохраняет изображение выбранного слоя.',
      ),
    )
  }
  output.append(icon('monitor', 18), target, connect, close)
  bar.append(
    brand,
    el('div', 'grow'),
    button('Рабочее место', 'panel', settingsDialog, 'Доки', 'dock-menu'),
    output,
    blackout,
  )
  document.querySelector('#loading')?.remove()
  info.prepend(el('span', 'demo', 'Учебный мир'))
  info.insertBefore(hint, info.lastChild)
  const renderer = new DockRenderer(document.getElementById('workspace'), core, {
    contents: module.contents,
    theme: 'dark',
    openWindow: false,
    onError: notice,
    canCommand: (t) => !['attach', 'detach', 'newWindow', 'copy'].includes(t),
    onSplit: () => controlId,
    controllerPositions: { expanded: { align: 'center', side: 'top' } },
    appearance: { sizes: { radius: 8, notchRadius: 7, notchDepth: 26, gutter: 6 } },
  })
  core.subscribe(save)
  navigator.mediaDevices?.addEventListener('devicechange', () => {
    if (providers.sources.videoActive()) module.director.curtain()
  })
  save()
  addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyB') {
      e.preventDefault()
      if (!e.repeat) module.director.curtain()
      return
    }
    if (e.target.closest('input,select,textarea,dialog') || !e.ctrlKey) return
    if (e.code === 'KeyZ' || e.code === 'KeyY') {
      e.preventDefault()
      const redo = e.code === 'KeyY' || e.shiftKey
      if (e.altKey) run({ type: redo ? 'redo' : 'undo' })
      else module.history(redo)
    }
  })
  addEventListener(
    'pagehide',
    () => {
      save()
      module.dispose()
      providers.dispose()
      renderer.destroy()
    },
    { once: true },
  )
}
start().catch((e) => {
  saved.textContent = 'Не удалось открыть проект'
  notice('Проверьте доступ к локальному хранилищу')
  console.error(e.name)
})
