import { editTemplate, newView, copyResource, templateUsers } from './template-editor.mjs'
import { nodes, ensure, normalize, definitionUsers, copyDefinition } from '../core.mjs'
import { el, div, btn, input, select, embedded, context, menu, ask, notice } from './ui.mjs'
import { editDefinition, consumers, assignView } from './catalog.mjs'
import { avatar } from './identity.mjs'
import { zoom } from './chrome.mjs'
import { tagEditor } from './tag-editor.mjs'

export const catalogs = {
  views: 'Виды карточек',
  templates: 'Шаблоны объектов',
  definitions: 'Определения блоков и полей',
  presets: 'Пресеты экспорта',
}
export function resourceLibrary(d, kind = 'views') {
  if (d.player || d.store.readOnly) return
  const permanent = d.type === 'library'
  const store = d.store
  const target = () => (permanent ? d.peers.find((x) => x.id === d.recipient) : d)
  const external = kind === 'nodes' || kind === 'images'
  if (permanent) {
    ensure(Object.hasOwn(catalogs, kind), 'Выберите ресурс карточек')
    d.mode = kind
    d.remember()
  }
  const state = embedded(d.header, 'resources')
  state.permanent = permanent
  const { panel } = state
  const close = () => {
    if (!permanent) state.close()
  }
  const head = div(panel, 'line')
  const prefs = (d.catalogs ??= {})
  const local = (prefs[kind] ??= { scale: 1 })
  const switchTo = (k) => {
    state.close()
    resourceLibrary(d, k)
  }
  if (external) el(head, 'strong', 'grow', kind === 'nodes' ? 'Объекты' : 'Изображения хоста')
  else select(head, Object.entries(catalogs), kind, switchTo, 'Каталог')
  if (!permanent) btn(head, '‹ Назад', close, 'bare', 'Закрыть каталог')
  if (permanent && kind !== 'definitions') {
    const recipient = select(
      panel,
      [],
      '',
      (id) => {
        d.recipient = id
        d.remember()
      },
      'Куда применить',
    )
    d.refreshRecipients = () => {
      recipient.replaceChildren()
      el(recipient, 'option', '', 'Применить в доке…').value = ''
      for (const x of d.peers) el(recipient, 'option', '', x.caption ?? x.id).value = x.id
      recipient.value = d.recipient ?? ''
      recipient.hidden = !d.peers.length
    }
    d.refreshRecipients()
  } else d.refreshRecipients = null
  const search = input(panel, local.query, 'Поиск в каталоге')
  search.type = 'search'

  const commands = div(panel, 'line wrap')
  const create = {
    nodes: (a) => d.create(a),
    definitions: (a) => editDefinition(d, a),
    templates: (a) => editTemplate(d, a),
    views: (a) => newView(d, a),
    presets: (a) => {
      const dock = target()
      ensure(dock?.shared || dock?.view, 'Выберите док с настроенным видом')
      close()
      dock.setMode('exporter')
      dock.root.querySelector('.export-row button')?.click()
    },
  }[kind]
  if (create)
    btn(
      commands,
      kind === 'presets' ? 'К экспортёру' : '＋ Создать',
      (_, a) => create(a),
      'small primary',
    )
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
  if (kind === 'presets')
    div(panel, 'muted', 'Сохраняйте форматы и полные настройки в экспортёре через «Пресеты».')
  const viewport = div(panel, 'resource-scroll')
  const list = div(viewport, 'resource-list')
  const get = () =>
    ({
      nodes: () => nodes(store, d.allowed).rows,
      views: () =>
        store
          .values('templates')
          .filter((t) => t.kind === 'visualization')
          .map((t) => ({
            ...t,
            detail:
              (t.level === 'block' ? 'Блок' : 'Объект') +
              ' · входов ' +
              t.schema.length +
              ' · v' +
              t.version,
          })),
      definitions: () =>
        store.values(kind).map((t) => ({
          ...t,
          detail:
            'v' +
            t.version +
            ' · ' +
            t.schema.fields
              .map(
                (f) => f.label + ' (' + (store.registry.types.get(f.type)?.label ?? f.type) + ')',
              )
              .join(', '),
        })),
      templates: () =>
        store
          .values('templates')
          .filter((t) => t.kind === 'node')
          .map((t) => ({ ...t, detail: t.schema.blocks.map((b) => b.label).join(' · ') })),
      images: () => d.assets?.list?.() ?? [],
      presets: () =>
        d.output
          .presets()
          .map((t) => ({
            ...t,
            detail:
              (t.kind === 'format' ? 'Формат' : 'Все настройки') +
              ' · ' +
              Number(t.value.width.toFixed(2)) +
              ' × ' +
              (t.value.automatic ? 'авто' : Number(t.value.height.toFixed(2))) +
              ' ' +
              t.value.unit,
          })),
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
    const dock = target()
    function remove(users) {
      return [
        'Удалить…',
        () => {
          const names = users()
          if (names.length) return showUsers(names)
          const table = kind === 'definitions' ? kind : 'templates'
          if (confirm('Удалить «' + x.name + '»?'))
            store.transact('resource.remove', (tx) => tx.remove(table, x.id), {
              lane: kind === 'views' ? 'layout' : 'data',
            })
        },
        'danger',
      ]
    }
    if (kind === 'views') {
      const block = x.level === 'block'
      function apply(edit) {
        ensure(dock?.model, 'Выберите док с объектом')
        ensure(!dock.inline, 'Завершите редактирование значения')
        if (block)
          ensure(
            dock.model.blocks.some((b) => b.defId === x.role),
            'Объект не содержит этот блок',
          )
        close()
        if (edit || block) dock.setMode('design')
        else if (!['viewer', 'exporter', 'design'].includes(dock.mode)) dock.setMode('viewer')
        const owner = block ? dock.model.blocks.find((b) => b.defId === x.role) : dock.model
        dock.blockId = block ? owner.id : null
        assignView(dock, owner, store.get('templates', x.id))
      }
      const users = () => consumers(d, x.id)
      return [
        dock && !block && ['Выбрать вид', () => apply(false)],
        dock && ['Открыть в конструкторе', () => apply(true)],
        ['Потребители', () => showUsers(users())],
        ['Создать независимую копию…', () => copyResource(d, a, x)],
        !x.native && remove(users),
      ]
    }
    if (kind === 'templates') {
      const users = () => templateUsers(store, x.id)
      return [
        dock && [
          'Создать по шаблону',
          () => {
            close()
            dock.create(dock.header, '', '', store.get('templates', x.id))
          },
        ],
        !x.native && ['Изменить структуру', () => editTemplate(d, a, store.get('templates', x.id))],
        ['Создать независимую копию…', () => copyResource(d, a, x)],
        ['Созданные объекты', () => showUsers(users())],
        !x.native && remove(users),
      ]
    }
    if (kind === 'definitions')
      return [
        ['Изменить общее определение…', () => editDefinition(d, a, x.id)],
        ['Потребители', () => showUsers(definitionUsers(store, x.id))],
        !['identification', 'tags'].includes(x.schema.kind) && [
          'Создать независимую копию…',
          () =>
            ask(a, 'Название копии', x.name + ' · копия', (name) => {
              const copy = copyDefinition(store.get(kind, x.id), name)
              store.transact('definition.copy', (tx) => tx.put(kind, copy))
              draw()
              editDefinition(d, head, copy.id)
            }),
        ],
        !['identification', 'tags'].includes(x.schema.kind) &&
          remove(() => definitionUsers(store, x.id)),
      ]
    if (kind === 'presets')
      return [
        dock &&
          (dock.shared || dock.view) && [
            'Применить в экспортёре',
            () => {
              if (dock.inline) throw Error('Завершите правку значения')
              close()
              dock.nextPreset = x
              dock.setMode('exporter')
            },
          ],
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
          if (kind !== 'definitions' && kind !== 'nodes' && kind !== 'images') return show()
          const item = options(x, a).filter(Boolean)[0]
          if (item) item[1]()
        },
        'resource-row',
      )
      const show = (point) => menu(a, options(x, a), point)
      context(a, show)
      a.title = x.name + ' · ' + (x.detail ?? '')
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
  zoom(panel, list, local.scale, (x) => (local.scale = x), { fit: () => 1 })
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
  panel.addEventListener('cards-presets', draw)
  draw().catch((e) => notice(e.message))
}
export function libraryMenu(d, a) {
  menu(a, [
    ...Object.entries(catalogs).map(([id, title]) => [title, () => resourceLibrary(d, id)]),
    ['Теги', () => tagEditor(d.store, d.header)],
    ['Наборы тегов', () => tagEditor(d.store, d.header, 'Наборы')],
  ])
}
