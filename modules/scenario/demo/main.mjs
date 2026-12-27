import { database, load, save } from './storage.mjs'
import { snapshot, restore, writer } from './project.mjs'
import { startHost } from './host.mjs'
import { fixtures } from './fixtures.mjs'
import { button, icon, el } from '../shared/dom.mjs'
import '../../../.deps/dock/dist/themes/base.css'
import '../../../.deps/dock/dist/themes/light.css'
import '../src/style.css'
import './style.css'

const $ = (id) => document.getElementById(id)
const notice = $('notice')
function notify(message) {
  notice.hidden = false
  notice.replaceChildren(
    el('span', '', message),
    button('Понятно', 'X', () => (notice.hidden = true)),
  )
}
function download(data) {
  const a = el('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  a.download = 'gms-scenario-' + data.world.projectId.slice(0, 8) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

async function start() {
  let db, saved, offline
  try {
    db = await database()
    saved = await load(db)
  } catch {
    offline = true
  }
  let project
  try {
    project = saved ? restore(saved.data) : fixtures()
  } catch {
    notify('Сохранённый проект повреждён. Исходная запись оставлена без изменений.')
    const backup = await load(db, 'backup')
    if (backup)
      $('actions').append(
        button(
          'Скачать резервную копию',
          'Download',
          () => download(backup.data),
          'Резервная копия',
        ),
      )
    if (saved)
      $('actions').append(
        button('Скачать исходный файл', 'Download', () => download(saved.data), 'Исходный файл'),
      )
    return
  }
  const status = button('Сохранить · Ctrl+S', null, () => flush(), '', 'save-state')
  function state(key, message) {
    const labels = {
      ok: 'Сохранено',
      dirty: 'Есть изменения',
      busy: 'Сохранение…',
      error: 'Повторить запись',
    }
    status.dataset.state = key
    status.replaceChildren(
      icon(key === 'error' ? 'TriangleAlert' : key === 'ok' ? 'CloudCheck' : 'Save'),
      el('span', '', labels[key]),
    )
    if (key === 'error') notify(message || 'Ошибка записи. Скачайте копию проекта.')
  }
  state('ok')
  const persist = writer(
    async (data, expected, backup) => {
      if (!db) db = await database()
      return save(db, data, expected, backup)
    },
    () => snapshot(project),
    saved?.revision ?? 0,
    state,
  )
  const flush = () =>
    persist.flush().then(
      () => {
        notice.hidden = true
      },
      () => {},
    )
  let locked = false
  const host = startHost(
    project,
    () => {
      if (!locked) persist.change()
    },
    notify,
  )
  const menu = el('div', 'project-menu')
  menu.hidden = true
  const file = $('file')
  function option(text, symbol, action) {
    menu.append(
      button(
        text,
        symbol,
        () => {
          menu.hidden = true
          action()
        },
        text,
      ),
    )
  }
  async function replace(data) {
    if (locked) return
    try {
      restore(data)
      if (
        !confirm('Открыть проект вместо текущего? Перед заменой будет сохранена резервная копия.')
      )
        return
      locked = true
      document.body.inert = true
      await persist.replace(data)
      location.reload()
    } catch {
      locked = false
      document.body.inert = false
      notify(
        'Проект не открыт. Проверьте формат файла, версию и доступ к записи. Текущий проект сохранён в окне.',
      )
    }
  }
  let token = 0
  file.onchange = async () => {
    const input = file.files[0]
    if (!input) return
    file.value = ''
    const request = ++token
    try {
      const data = JSON.parse(await input.text())
      if (request === token) await replace(data)
    } catch {
      if (request === token) notify('Ошибка чтения JSON. Текущий проект не изменён.')
    }
  }
  const projectButton = button(
    'Проект',
    'Folder',
    () => (menu.hidden = !menu.hidden),
    'Проект',
    'open-menu',
  )
  projectButton.append(icon('ChevronDown', 14))
  option('Сохранить сейчас', 'Save', flush)
  option('Скачать проект', 'Download', () => download(snapshot(project)))
  option('Открыть файл', 'Upload', () => file.click())
  option('Вернуть резервную копию', 'RotateCcw', async () => {
    const request = ++token
    try {
      const backup = await load(db, 'backup')
      if (request !== token) return
      if (!backup) return notify('Копия появится после первой замены проекта.')
      await replace(backup.data)
    } catch {
      notify('Не удалось прочитать копию')
    }
  })
  menu.append(el('hr'))
  option('Текст для игроков', 'Eye', host.text)
  option('Вернуть закрытый док', 'RefreshCw', host.reopen)
  option('Вложить док', 'Layers', host.nest)
  option('Повторить раскладку', 'Redo2', () => host.history(true))
  menu.append(el('small', '', 'Scenario ' + __VERSION__ + '  ·  ' + __COMMIT__))
  const actions = $('actions')
  actions.append(
    status,
    button('Второй док', 'Columns2', host.add, 'Второй док', 'split'),
    button('Отменить раскладку · Ctrl+Alt+Z', 'Undo2', () => host.history(false)),
    projectButton,
    menu,
  )
  document.addEventListener('pointerdown', (e) => {
    if (!projectButton.contains(e.target) && !menu.contains(e.target)) menu.hidden = true
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') menu.hidden = true
    if (!(e.ctrlKey || e.metaKey) || e.isComposing || document.querySelector('dialog[open]')) return
    if (e.code === 'KeyS') {
      e.preventDefault()
      flush()
    }
    if (e.altKey && ['KeyY', 'KeyZ'].includes(e.code)) {
      e.preventDefault()
      host.history(e.code === 'KeyY' || e.shiftKey)
    }
  })
  addEventListener('beforeunload', (e) => {
    if (persist.dirty || document.querySelector('.card-surface')) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && persist.dirty) flush()
  })
  addEventListener('pagehide', (e) => {
    if (!e.persisted) host.destroy()
  })
  if (!saved) persist.change()
  if (offline) notify('Локальное хранилище недоступно. Скачайте проект перед выходом.')
}
start().catch(() => notify('Ошибка открытия рабочего пространства. Сохранённый проект не заменён.'))
