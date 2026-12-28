import { editTemplate, newView, copyResource, templateUsers } from './template-editor.mjs'
import {
  nodes,
  nameOf,
  ensure,
  normalize,
  definitionUsers,
  copyDefinition,
  instantiate,
  add,
  node,
} from '../core.mjs'
import {
  glyph,
  toolButton,
  el,
  div,
  btn,
  input,
  select,
  embedded,
  context,
  menu,
  ask,
  notice,
} from './ui.mjs'
import { editDefinition, consumers, assignView, showUsers } from './catalog.mjs'
import { renderSample, designSheet } from './composer.mjs'
import { popup, close as dismissPreview } from './ui.mjs'
import { avatar } from './identity.mjs'
import { zoom } from './chrome.mjs'
import { tagEditor } from './tag-editor.mjs'

export const catalogs = {
  materials: 'Материалы проекта',
  views: 'Виды карточек',
  nodes: 'Объекты проекта',
  templates: 'Шаблоны объектов и блоков',
  definitions: 'Определения блоков и полей',
  presets: 'Пресеты экспорта',
}
export function resourceLibrary(d, kind = 'views') {
  if (d.player || d.store.readOnly) return
  const permanent = d.type === 'library'
  const store = d.store
  const target = () => (permanent ? d.peers.find((x) => x.id === d.recipient) : d)
  const external = kind === 'images'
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
  panel.dataset.catalog = kind
  const head = div(panel, 'collection-nav')
  const prefs = (d.catalogs ??= {})
  const local = (prefs[kind] ??= { scale: 1 })
  local.grid ??= kind === 'views'
  if (!Array.isArray(local.favorites)) local.favorites = []
  const selected = new Set(local.favorites)
  const tools = div(panel, 'collection-tools')
  const foot = div(panel, 'collection-foot')
  const count = el(foot, 'span', 'catalog-count')
  count.role = 'status'
  const switchTo = (k) => {
    state.close()
    resourceLibrary(d, k)
  }
  if (external) el(head, 'strong', 'grow', 'Изображения хоста')
  else {
    const titles = {
      materials: 'Материалы',
      views: 'Виды',
      nodes: 'Объекты',
      templates: 'Шаблоны',
      definitions: 'Блоки',
      presets: 'Пресеты',
    }
    const sections = div(head, 'library-sections')
    for (const [id, title] of Object.entries(titles)) {
      const tab = btn(sections, title, () => switchTo(id), id === kind ? 'active' : '')
      tab.title = catalogs[id]
      tab.setAttribute('aria-pressed', id === kind)
    }
    const compact = select(head, Object.entries(catalogs), kind, switchTo, 'Каталог')
    compact.className = 'section-picker'
    compact.title = catalogs[kind]
  }
  if (!permanent) toolButton(head, 'close', 'Закрыть каталог', close)
  if (kind === 'materials') {
    const api = d.app.materials
    const search = input(tools, local.query, 'Поиск материалов')
    search.type = 'search'
    const category = select(tools, [], '', () => render(), 'Категория материалов')
    btn(tools, 'Создать', api.menu, 'primary', 'Создать в библиотеке')
    const labels = { node: 'Карточка', scene: 'Полотно', map: 'Карта', media: 'Медиа' }
    const list = div(panel, 'material-list')
    const render = () => {
      const all = api.list()
      const value = category.value
      category.replaceChildren(new Option('Все категории', ''))
      for (const [key, title] of Object.entries({
        ...labels,
        image: 'Изображения',
        video: 'Видео',
        audio: 'Звуки',
        text: 'Документы',
      }))
        category.add(new Option(title, key))
      for (const k of new Set(all.map((i) => i.category).filter(Boolean)))
        category.add(new Option(k, 'tag-' + k))
      category.value = value
      if (category.selectedIndex < 0) category.selectedIndex = 0
      const items = all
        .filter(
          (item) =>
            !category.value ||
            [item.kind, item.type, 'tag-' + item.category].includes(category.value),
        )
        .filter((item) =>
          normalize(item.name + ' ' + (item.category || '')).includes(normalize(search.value)),
        )
      list.replaceChildren()
      for (const item of items) {
        const row = div(list, 'material-row')
        const open = btn(
          row,
          '',
          () => api.run(item, 'open'),
          'material-open',
          'Открыть · ' + item.name,
        )
        if (item.thumbnail) el(open, 'img').src = item.thumbnail
        const title = div(open, 'material-name')
        el(title, 'small', 'muted', item.kind === 'media' ? item.summary : labels[item.kind])
        el(title, 'strong', '', item.name)
        const actions = div(row, 'material-buttons')
        const add = (label, key) =>
          btn(actions, label, () => api.run(item, key), '', label + ' · ' + item.name)
        add(item.kind === 'node' ? 'Изменить' : 'Переименовать', 'edit')
        add('Копия', 'copy')
        if (item.kind === 'node') add('На карту', 'place')
        if (item.kind === 'media' && item.thumbnail) add('Создать карту', 'map')
        if (item.kind === 'media') {
          add('Категория', 'category')
          add('Заменить файл', 'replace')
        }
        if (item.type === 'audio') {
          add('Фон', 'play')
          add('Эффект', 'effect')
        } else {
          add('К показу', 'prepare')
          if (api.quick) add('Показать сейчас', 'show')
        }
        add('Удалить', 'delete')
      }
      count.textContent = 'Материалов · ' + items.length
      if (!items.length) div(list, 'muted', 'Нет совпадений')
    }
    search.oninput = () => {
      local.query = search.value
      d.remember()
      render()
    }
    d.refreshRecipients = null
    state.cleanup = api.subscribe(render)
    render()
    return
  }
  let listReady = false
  if (permanent && kind !== 'definitions') {
    const recipient = select(
      foot,
      [],
      '',
      (id) => {
        d.recipient = id
        d.remember()
        recipient.title = 'Куда применить · ' + (recipient.selectedOptions[0]?.textContent ?? '')
        draw()
      },
      'Куда применить',
    )
    d.refreshRecipients = () => {
      recipient.replaceChildren()
      el(recipient, 'option', '', 'Применить в доке…').value = ''
      for (const x of d.peers) el(recipient, 'option', '', x.caption ?? x.id).value = x.id
      if (!d.peers.some((x) => x.id === d.recipient))
        d.recipient = d.peers.length === 1 ? d.peers[0].id : ''
      recipient.value = d.recipient
      recipient.title = 'Куда применить · ' + (recipient.selectedOptions[0]?.textContent ?? '')
      recipient.hidden = !d.peers.length
      if (listReady) draw()
    }
    d.refreshRecipients()
  } else d.refreshRecipients = null
  const search = input(tools, local.query, 'Поиск в каталоге')
  search.type = 'search'

  const standaloneCreate = (a, t) =>
    ask(a, 'Имя нового объекта', '', (name) => {
      const created = t ? instantiate(t, name) : node(name)
      store.dispatch('node.create', { node: created })
      notice('Объект создан · ' + name)
    })
  const commands = div(panel, 'catalog-filter')
  commands.hidden = true
  const create = {
    nodes: (a) => {
      const dock = target()
      if (!dock && d.app.materials) return d.app.materials.create('node')
      if (!dock) return standaloneCreate(a)
      close()
      dock.create(dock.header)
    },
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
  const grid = toolButton(tools, 'grid', 'Список / сетка', () => {
    local.grid = !local.grid
    draw()
  })
  const filters = toolButton(tools, 'filter', 'Фильтры и сортировка', () => {
    commands.hidden = !commands.hidden
    filters.setAttribute('aria-expanded', !commands.hidden)
  })
  const stars = toolButton(tools, 'star', 'Только избранное', () => {
    local.onlyFavorites = !local.onlyFavorites
    draw()
  })
  if (create) {
    const add = toolButton(
      tools,
      kind === 'presets' ? 'arrow' : 'add',
      kind === 'presets' ? 'К экспортёру' : '＋ Создать',
      (_, a) => create(a),
      'primary',
    )
    add.title = kind === 'presets' ? 'Создать пресет в экспортёре' : 'Создать · ' + catalogs[kind]
  }
  const sort = btn(
    commands,
    local.reverse ? 'Я → А' : 'А → Я',
    () => {
      local.reverse = !local.reverse
      sort.textContent = local.reverse ? 'Я → А' : 'А → Я'
      draw()
    },
    'small',
    'Изменить порядок',
  )
  const type =
    kind === 'templates'
      ? select(
          commands,
          [
            ['', 'Все типы'],
            ['node', 'Объекты'],
            ['block', 'Блоки'],
          ],
          local.type ?? '',
          (value) => {
            local.type = value
            draw()
          },
          'Тип шаблона',
        )
      : null
  const filter = select(
    commands,
    [
      ['', 'Все'],
      ...({
        nodes: store.values('tags').map((x) => ['@' + x.id, nameOf(x)]),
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
      local.top = 0
      local.filter = x
      draw()
    },
    'Фильтр каталога',
  )
  filter.hidden = filter.options.length === 1
  if (filter.selectedIndex === -1) {
    local.filter = ''
    filter.value = ''
  }
  function reset() {
    search.value = local.query = ''
    filter.value = local.filter = ''
    if (type) type.value = local.type = ''
    local.onlyFavorites = false
    draw()
  }
  toolButton(commands, 'close', 'Сбросить фильтры', reset)
  const scrollArea = div(panel, 'library-body')
  const viewport = div(scrollArea, 'resource-scroll')
  viewport.onscroll = () => {
    local.top = viewport.scrollTop
    d.remember?.()
  }
  const list = div(viewport, 'resource-list')
  panel.append(foot)
  listReady = true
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
            (t.schema.fields.length
              ? t.schema.fields
                  .map(
                    (f) =>
                      f.label + ' (' + (store.registry.types.get(f.type)?.label ?? f.type) + ')',
                  )
                  .join(', ')
              : t.schema.kind === 'images'
                ? 'Изображения'
                : 'Теги'),
        })),
      templates: () =>
        store
          .values('templates')
          .filter((t) => t.kind === 'node' || t.kind === 'block')
          .map((t) => ({
            ...t,
            detail: (t.schema.blocks ?? t.schema.fields).map((b) => b.label).join(' · '),
          })),
      images: () => d.assets?.list?.() ?? [],
      presets: () =>
        d.output.presets().map((t) => ({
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
        target() && ['Выбрать источник', open(() => target().open(x.id))],
        target() && ['Открыть данные', open(() => target().open(x.id, undefined, 'editor'))],
        [
          'Об объекте',
          () => {
            const n = store.resolve(x.id, d.allowed)
            ensure(n, 'Объект недоступен')
            const { panel } = popup(a, 'usage')
            el(panel, 'h3', '', x.name)
            div(panel, 'muted', x.detail)
            const list = div(panel, 'usage-list')
            for (const b of n.blocks) div(list, 'prose', b.label)
          },
        ],
        ['Копировать ID', () => navigator.clipboard.writeText(x.id)],
      ]
    const dock = target()
    function remove(users) {
      return [
        'Удалить…',
        () => {
          const names = users()
          if (names.length) return showUsers(a, names)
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
      function openSample(object, trail = []) {
        const current = trail.at(-1)
        const linked = current && store.resolve(current.id, d.allowed)
        ensure(!current || linked, 'Узел недоступен')
        const { panel } = popup(a, 'view-preview')
        const bar = div(panel, 'line')
        if (current)
          btn(
            bar,
            '←',
            () => openSample(object, trail.slice(0, -1)),
            'small',
            'Вернуться к образцу',
          )
        el(bar, 'strong', 'grow', current ? nameOf(linked) : x.name)
        btn(bar, 'Закрыть', () => dismissPreview())
        const enabled = d.allowed ?? (() => true)
        const toolbar = div(panel, 'preview-controls')
        const preview = div(panel, 'content')
        const show = (id) => {
          preview.replaceChildren()
          renderSample(store, preview, x, current?.id ?? id, enabled, {
            app: d.app,
            current,
            visit: (id, view) => openSample(object, [...trail.slice(-31), { id, view }]),
          })
        }
        if (current) {
          toolbar.hidden = true
          show()
          return
        }
        if (x.level === 'node') {
          const objects = nodes(store, enabled).rows
          if (objects.length)
            select(
              toolbar,
              [['', 'Образец по схеме'], ...objects.map((o) => [o.id, o.name])],
              object ?? '',
              (id) => {
                object = id
                show(id)
              },
              'Пример объекта',
            )
        }
        if (dock && x.level === 'node')
          btn(
            toolbar,
            'Выбрать вид',
            () => {
              dismissPreview()
              apply(false)
            },
            'small primary',
          )
        btn(
          toolbar,
          'Конструктор',
          () => {
            dismissPreview()
            designSheet(d, a, x.id, users)
          },
          'small',
        )
        show(object)
      }
      const users = () => consumers(d, x.id)
      return [
        dock && !block && ['Выбрать вид', () => apply(false)],
        dock?.model && ['Открыть в конструкторе', () => apply(true)],
        ['Конструктор по схеме', () => designSheet(d, a, x.id, users)],
        ['Образец по схеме', () => openSample()],
        ['Потребители', () => showUsers(a, consumers(d, x.id, block ? undefined : openSample))],
        ['Создать независимую копию…', () => copyResource(d, a, x)],
        !x.native && remove(users),
      ]
    }
    if (kind === 'templates') {
      const users = () => templateUsers(store, x.id)
      return [
        x.kind === 'block' &&
          dock && [
            'Добавить блок объекту',
            () => {
              ensure(dock.model && !dock.inline, 'Выберите объект и завершите ввод')
              close()
              dock.setMode('editor')
              dock.edit(() => add(dock.model, instantiate(store.get('templates', x.id))))
            },
          ],
        x.kind === 'node' && [
          'Создать по шаблону',
          () => {
            if (!dock) return standaloneCreate(a, store.get('templates', x.id))
            close()
            dock.create(dock.header, '', '', store.get('templates', x.id))
          },
        ],
        x.kind === 'node' &&
          !x.native && [
            'Изменить структуру',
            () => editTemplate(d, a, store.get('templates', x.id)),
          ],
        ['Создать независимую копию…', () => copyResource(d, a, x)],
        ['Созданные объекты', () => showUsers(a, users())],
        !x.native && remove(users),
      ]
    }
    if (kind === 'definitions')
      return [
        ['Изменить общее определение…', () => editDefinition(d, a, x.id)],
        ['Потребители', () => showUsers(a, definitionUsers(store, x.id))],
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
  const thumbnails = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const preview = target.firstElementChild
      if (preview && contentRect.width && contentRect.height) {
        const fit = Math.min(
          contentRect.width / preview.offsetWidth,
          contentRect.height / preview.offsetHeight,
        )
        preview.style.transform = 'translate(-50%, -50%) scale(' + fit + ')'
      }
    }
  })
  function decorate(item, x) {
    if (kind === 'views') {
      const sample = div(item, 'view-sample')
      sample.inert = true
      sample.setAttribute('aria-hidden', 'true')
      renderSample(store, div(sample, 'content'), x)
      thumbnails.observe(sample)
    } else if (kind === 'nodes') avatar(item, x.appearance)
    else if (kind === 'images' && x.thumbnail) el(item, 'img').src = x.thumbnail
    else if (kind === 'presets') {
      const page = div(item, 'format-paper')
      const { width, height, automatic } = x.value
      page.style.aspectRatio = automatic
        ? '0.78'
        : String(Math.max(0.34, Math.min(2, width / height)))
      page.textContent = automatic ? '↕' : ''
    } else if (kind === 'templates' || kind === 'definitions') {
      const miniature = div(item, 'schema-sample')
      const items = x.schema.blocks ?? x.schema.fields
      for (const line of items.slice(0, 4)) {
        const row = div(miniature, 'schema-part')
        glyph(row, line.fields ? 'open' : 'list')
        el(row, 'span', '', line.label)
      }
      if (items.length > 4) el(miniature, 'small', '', '+ ' + (items.length - 4))
    }
  }
  let revision = 0
  async function draw() {
    d.remember?.()
    const ticket = ++revision
    const rows = await get()
    if (ticket !== revision || !list.isConnected) return
    const filtered = rows
      .filter(
        (x) =>
          (!local.onlyFavorites || selected.has(x.id)) &&
          (!type || !local.type || x.kind === local.type),
      )
      .filter(
        (x) =>
          !local.filter ||
          local.filter ===
            {
              nodes: x.tagIds?.includes(local.filter) ? local.filter : undefined,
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
    thumbnails.disconnect()
    list.replaceChildren()
    grid.replaceChildren()
    glyph(grid, local.grid ? 'list' : 'grid')
    grid.title = local.grid ? 'Показать списком' : 'Показать сеткой'
    grid.setAttribute('aria-pressed', !!local.grid)
    stars.setAttribute('aria-pressed', !!local.onlyFavorites)
    filters.classList.toggle('active', !!(local.filter || local.type || local.reverse))
    list.classList.toggle('tiles', !!local.grid)
    count.textContent = filtered.length + ' / ' + rows.length
    count.title = 'Показано / всего'
    if (!filtered.length) {
      const empty = div(list, 'empty')
      if (rows.length) {
        div(empty, '', 'Ничего не найдено')
        btn(empty, 'Сбросить поиск и фильтры', reset, 'small')
      } else
        div(
          empty,
          '',
          kind === 'images' && !d.assets?.list
            ? 'Хост не предоставил каталог изображений. Добавляйте файлы в блок объекта.'
            : kind === 'presets'
              ? 'Пресеты появятся после сохранения в экспортёре.'
              : 'В этом разделе пока пусто',
        )
    }
    for (const x of filtered) {
      const item = div(list, 'resource-item')
      item.dataset.id = x.id
      const a = btn(
        item,
        '',
        () => {
          if (kind === 'definitions') return editDefinition(d, a, x.id)
          if (kind === 'nodes' && target()) return options(x, a)[0][1]()
          if (kind === 'images') return options(x, a)[0][1]()
          show()
        },
        'resource-row',
      )
      a.setAttribute('aria-label', x.name)
      const show = (point) => menu(a, options(x, a), point)
      context(a, show)
      a.title = x.name + ' · ' + (x.detail ?? '')
      if (local.grid || kind === 'views' || kind === 'nodes') decorate(a, x)
      const info = div(a, 'resource-info')
      el(info, 'strong', '', x.name)
      const descriptor =
        kind === 'templates'
          ? (x.kind === 'node' ? 'Объект' : 'Блок') + ' · ' + (x.native ? 'встроенный' : 'свой')
          : x.detail
      div(info, 'muted', descriptor || (kind === 'nodes' ? 'Без тегов' : 'v' + (x.version ?? 1)))
      const quick = div(item, 'resource-quick')
      const fav = toolButton(
        quick,
        'star',
        (selected.has(x.id) ? 'Из избранного · ' : 'В избранное · ') + x.name,
        () => {
          if (selected.has(x.id)) selected.delete(x.id)
          else selected.add(x.id)
          local.favorites = [...selected]
          draw()
        },
      )
      fav.setAttribute('aria-pressed', selected.has(x.id))
      const primary = {
        views:
          target() && x.level === 'node'
            ? ['Выбрать вид', 'arrow']
            : ['Конструктор по схеме', 'edit'],
        templates:
          x.kind === 'node' ? ['Создать по шаблону', 'add'] : ['Добавить блок объекту', 'add'],
        nodes: ['Открыть данные', 'edit'],
        definitions: ['Потребители', 'eye'],
        presets: ['Применить в экспортёре', 'arrow'],
      }[kind]
      function shortcut([label, icon]) {
        if (options(x, a).some((action) => action?.[0] === label))
          toolButton(quick, icon, label + ' · ' + x.name, () =>
            options(x, a).find((action) => action?.[0] === label)?.[1](),
          )
      }
      if (kind === 'views') shortcut(['Образец по схеме', 'eye'])
      if (primary) shortcut(primary)
      toolButton(quick, 'more', 'Действия · ' + x.name, () => show())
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
    viewport.scrollTop = local.top ?? 0
    d.remember?.()
  }
  search.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      list.querySelector('.resource-row')?.click()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      list.querySelector('.resource-row')?.focus()
    } else if (e.key === 'Escape' && search.value) {
      e.stopPropagation()
      search.value = ''
      search.oninput()
    }
  }
  list.onkeydown = (e) => {
    if (
      !e.target.matches('.resource-row') ||
      !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
    )
      return
    const entries = [...list.querySelectorAll('.resource-row')]
    const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length
    const next =
      entries.indexOf(e.target) +
      { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key]
    e.preventDefault()
    if (next < 0) search.focus()
    else entries[next]?.focus()
  }
  search.oninput = () => {
    local.top = 0
    local.query = search.value
    draw()
  }
  zoom(
    foot,
    list,
    local.scale,
    (x) => {
      local.scale = x
      d.remember?.()
    },
    { fit: () => 1 },
  )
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
      thumbnails.disconnect()
      off()
    } else if (!panel.hidden) draw()
  })
  state.cleanup = () => {
    thumbnails.disconnect()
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
