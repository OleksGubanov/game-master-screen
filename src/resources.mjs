import { nodes, normalize, definitionUsers, copyDefinition, definition, block } from '../core.mjs'
import { el, div, btn, input, select, embedded, context, menu, ask, notice } from './ui.mjs'
import { editDefinition, consumers, assignView } from './catalog.mjs'
import { avatar } from './identity.mjs'
import { zoom } from './chrome.mjs'
import { tagEditor } from './tag-editor.mjs'

export const catalogs = {
  nodes: 'Объекты',
  views: 'Виды карточек',
  definitions: 'Блоки',
  templates: 'Шаблоны объектов',
  images: 'Изображения',
  presets: 'Пресеты',
}
export function resourceLibrary(d, kind = 'nodes') {
  if (d.player || d.store.readOnly) return
  const store = d.store
  const state = embedded(d.header, 'resources')
  const { panel, close } = state
  const head = div(panel, 'line')
  const prefs = (d.catalogs ??= {})
  const local = (prefs[kind] ??= { scale: 1 })
  const switchTo = (k) => {
    close()
    resourceLibrary(d, k)
  }
  select(head, Object.entries(catalogs), kind, switchTo, 'Каталог')
  const search = input(head, local.query, 'Поиск в каталоге')
  btn(head, '×', close, 'bare', 'Закрыть каталог')
  const commands = div(panel, 'line wrap')
  const create =
    kind === 'nodes'
      ? (a) => d.create(a)
      : kind === 'definitions'
        ? (a) =>
            ask(a, 'Название блока', '', (name) => {
              const def = definition(block(name))
              store.transact('definition.create', (tx) => tx.put('definitions', def))
              editDefinition(d, a, def.id)
            })
        : null
  if (create) btn(commands, '＋ Создать', (_, a) => create(a), 'small primary')
  btn(
    commands,
    'Список / сетка',
    () => {
      local.grid = !local.grid
      draw()
    },
    'small',
  )
  const sort = btn(
    commands,
    local.reverse ? 'Я → А' : 'А → Я',
    () => {
      local.reverse = !local.reverse
      sort.textContent = local.reverse ? 'Я → А' : 'А → Я'
      draw()
    },
    'small',
  )
  const filter = select(
    commands,
    [
      ['', 'Все'],
      ...({
        nodes: store.values('categories').map((x) => [x.id, x.name]),
        views: [
          ['node', 'Для объектов'],
          ['block', 'Для блоков'],
        ],
        presets: [
          ['format', 'Форматы'],
          ['full', 'Все настройки'],
        ],
        templates: [
          ['native', 'Встроенные'],
          ['local', 'Свои'],
        ],
        definitions: [...new Set(store.values('definitions').map((d) => d.schema.kind))].map(
          (x) => [
            x,
            {
              identification: 'Идентификация',
              tags: 'Теги',
              collection: 'Коллекции',
              images: 'Изображения',
              resource: 'Счётчики',
              block: 'Блоки',
            }[x] ?? x,
          ],
        ),
      }[kind] ?? []),
    ],
    local.filter ?? '',
    (x) => {
      local.filter = x
      draw()
    },
    'Фильтр каталога',
  )
  filter.hidden = filter.options.length === 1
  const viewport = div(panel, 'resource-scroll')
  const list = div(viewport, 'resource-list')
  const get = () =>
    ({
      nodes: () => nodes(store, d.allowed).rows,
      views: () =>
        store
          .values('templates')
          .filter((t) => t.kind === 'visualization')
          .map((t) => ({ ...t, detail: t.level === 'block' ? 'Вид блока' : 'Вид объекта' })),
      definitions: () =>
        store
          .values(kind)
          .map((t) => ({
            ...t,
            detail: 'v' + t.version + ' · ' + t.schema.fields.map((f) => f.label).join(', '),
          })),
      templates: () => store.values('templates').filter((t) => t.kind === 'node'),
      images: () => d.assets?.list?.() ?? [],
      presets: () =>
        d.output
          .presets()
          .map((t) => ({ ...t, detail: t.kind === 'format' ? 'Формат' : 'Все настройки' })),
    })[kind]()
  function options(x, a) {
    const open = (fn) => () => {
      close()
      fn()
    }
    if (kind === 'nodes')
      return [
        ['Выбрать источник', open(() => d.open(x.id))],
        ['Копировать ID', () => navigator.clipboard.writeText(x.id)],
      ]
    if (kind === 'views') {
      const block = x.level === 'block'
      const owner = block ? d.model?.blocks.find((b) => b.defId === x.role) : d.model
      return [
        owner &&
          (!block || d.design) && [
            'Выбрать вид',
            open(() => {
              if (block) d.blockId = owner.id
              assignView(d, owner, x)
            }),
          ],
        ['Потребители', () => showUsers(consumers(d, x.id))],
      ]
    }
    if (kind === 'templates') return [['Создать по шаблону', () => d.create(a, '', '', x)]]
    if (kind === 'definitions')
      return [
        ['Изменить общее определение…', () => editDefinition(d, a, x.id)],
        ['Потребители', () => showUsers(definitionUsers(store, x.id))],
        [
          'Создать независимую копию…',
          () =>
            ask(a, 'Название копии', x.name + ' · копия', (name) => {
              const copy = copyDefinition(store.get(kind, x.id), name)
              store.transact('definition.copy', (tx) => tx.put(kind, copy))
              draw()
              editDefinition(d, a, copy.id)
            }),
        ],
      ]
    if (kind === 'presets')
      return [
        [
          'Переименовать…',
          () =>
            ask(a, 'Название пресета', x.name, (name) => {
              d.output.savePreset(name, x.kind, x.value, x.id)
              draw()
            }),
        ],
        [
          'Дублировать',
          () => {
            d.output.savePreset(x.name + ' · копия', x.kind, x.value)
            draw()
          },
        ],
        [
          'Удалить',
          () => {
            if (confirm('Удалить пресет «' + x.name + '»?')) {
              d.output.remove(x.id)
              draw()
            }
          },
          'danger',
        ],
      ]
    return d.assets?.select
      ? [['Выбрать изображение', () => d.assets.select(x.id)]]
      : [['Копировать ID', () => navigator.clipboard.writeText(x.id)]]
  }
  function showUsers(users) {
    const info = embedded(head, 'usage')
    el(info.panel, 'h3', '', 'Потребители · ' + users.length)
    btn(info.panel, 'Назад', info.close)
    for (const name of users) div(info.panel, 'prose', name)
  }
  let revision = 0
  async function draw() {
    const ticket = ++revision
    const rows = await get()
    if (ticket !== revision || !list.isConnected) return
    const filtered = rows
      .filter(
        (x) =>
          !local.filter ||
          local.filter ===
            {
              nodes: x.category,
              views: x.level,
              definitions: x.schema?.kind,
              presets: x.kind,
              templates: x.native ? 'native' : 'local',
            }[kind],
      )
      .filter((x) =>
        normalize([x.name, x.detail, x.search].join(' ')).includes(normalize(local.query ?? '')),
      )
      .sort((x, y) => x.name.localeCompare(y.name, 'ru') * (local.reverse ? -1 : 1))
    list.replaceChildren()
    list.classList.toggle('tiles', !!local.grid)
    if (!filtered.length)
      div(
        list,
        'empty',
        kind === 'images' && !d.assets?.list
          ? 'Хост не предоставил каталог изображений. Добавляйте файлы в блок объекта.'
          : 'Ресурсов нет',
      )
    for (const x of filtered) {
      const a = btn(
        list,
        '',
        () => {
          const item = options(x, a).filter(Boolean)[0]
          if (item) item[1]()
        },
        'resource-row',
      )
      const show = (point) => menu(a, options(x, a), point)
      context(a, show)
      if (kind === 'nodes') avatar(a, x.appearance, true)
      if (kind === 'images' && x.thumbnail) el(a, 'img').src = x.thumbnail
      el(a, 'strong', '', x.name)
      div(a, 'muted', x.detail ?? 'v' + (x.version ?? 1))
      if (['nodes', 'views'].includes(kind)) {
        a.draggable = true
        a.ondragstart = (e) => {
          e.dataTransfer.setData(
            kind === 'nodes' ? 'application/x-nexus-node' : 'application/x-gms-view',
            x.id,
          )
          e.dataTransfer.effectAllowed = 'copy'
        }
      }
    }
  }
  search.oninput = () => {
    local.query = search.value
    draw()
  }
  zoom(panel, list, local.scale, (x) => (local.scale = x))
  panel.addEventListener('focusin', () => {
    if (panel.dataset.refresh) {
      delete panel.dataset.refresh
      draw()
    }
  })
  const off = store.subscribe(null, () => {
    if (panel.hidden) panel.dataset.refresh = '1'
    else draw()
  })
  const observer = new MutationObserver(() => {
    if (!panel.isConnected) {
      observer.disconnect()
      off()
    } else if (!panel.hidden) draw()
  })
  state.cleanup = () => {
    observer.disconnect()
    off()
  }
  observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] })
  draw().catch((e) => notice(e.message))
}
export function libraryMenu(d, a) {
  menu(a, [
    ...Object.entries(catalogs).map(([id, title]) => [title, () => resourceLibrary(d, id)]),
    ['Теги', () => tagEditor(d.store, d.header)],
    ['Наборы тегов', () => tagEditor(d.store, d.header, 'Наборы')],
  ])
}
