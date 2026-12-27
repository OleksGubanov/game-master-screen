import {
  tagNode,
  Store,
  inherited,
  nameOf,
  identity,
  byKey,
  uid,
  tagUsers,
  importCartridge,
  cartridge,
  ensure,
  fork,
  normalize,
} from '../core.mjs'
import {
  glyph,
  toolButton,
  popup,
  ask,
  embedded,
  dismiss,
  context,
  btn,
  div,
  input,
  el,
  select,
  form,
  menu,
  notice,
  attempt,
} from './ui.mjs'
import { tagGraph } from './tag-graph.mjs'
import { imageControl } from './identity.mjs'
import { pickItem } from './picker.mjs'
export const tagItems = (s) =>
  s.values('tags').map((t) => ({
    id: t.id,
    name: nameOf(t),
    aliases: byKey(identity(t), 'aliases').value,
    detail: t.parents.map((k) => nameOf(s.get('tags', k))).join(' · '),
  }))
export function pickTag(s, a, choose) {
  pickItem(s, a, 'tag', tagItems(s), { title: 'Выберите тег', pick: choose })
}
export function tagLine(d, p, b, editable) {
  const s = d.store,
    all = inherited(b.tags, (id) => s.get('tags', id))
  const line = div(p, 'line wrap')
  for (const id of all) {
    const tag = s.get('tags', id)
    if (!tag) continue
    const direct = b.tags.includes(id)
    const chip = el(
      line,
      'span',
      direct ? 'tag' : 'tag derived',
      (identity(tag).appearance?.icon ?? '') + ' ' + nameOf(tag),
    )
    chip.style.borderColor = tag.color
    chip.title = direct ? 'Назначен' : 'Унаследован'
    if (editable && direct)
      btn(
        chip,
        '×',
        () => d.edit(() => b.tags.splice(b.tags.indexOf(id), 1)),
        'small',
        'Снять тег ' + nameOf(tag),
      )
  }
  if (editable)
    btn(
      line,
      '＋ Тег',
      (_, a) =>
        pickTag(s, a, (id) => {
          if (!b.tags.includes(id)) d.edit(() => b.tags.push(id))
        }),
      'small',
    )
  if (!all.size && !editable) div(line, 'muted', 'Без тегов')
}
export function choices(p, title, items, ids) {
  const selected = new Set(ids),
    box = el(p, 'details', 'options')
  const head = el(box, 'summary'),
    search = input(box, '', 'Найти · ' + title),
    list = div(box, 'checklist')
  let limit = 100
  function update() {
    head.textContent = title + ' · ' + selected.size
    list.replaceChildren()
    const matches = items
      .filter((x) => normalize([x.name, x.aliases].join(' ')).includes(normalize(search.value)))
      .sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
    for (const x of matches.slice(0, limit)) {
      const row = el(list, 'label', 'line'),
        check = el(row, 'input')
      check.type = 'checkbox'
      check.checked = selected.has(x.id)
      el(row, 'span', '', x.name)
      check.onchange = () => {
        if (check.checked) selected.add(x.id)
        else selected.delete(x.id)
        head.textContent = title + ' · ' + selected.size
      }
    }
    if (matches.length > limit)
      btn(
        list,
        'Показать ещё · ' + (matches.length - limit),
        () => {
          limit += 100
          update()
        },
        'small',
      )
  }
  search.oninput = update
  update()
  return () => [...selected]
}
function editTag(s, a, source, pack) {
  const t = source ? structuredClone(source) : tagNode(''),
    b = identity(t)
  form(
    a,
    source ? 'Изменить тег' : 'Создать тег',
    (p) => {
      const fields = b.fields.map((f) => {
        const row = el(p, 'label', 'tag-label', f.label)
        return input(row, f.value, f.label, f.key === 'summary' ? 'textarea' : 'input')
      })
      const row = div(p, 'tag-style')
      const icon = input(el(row, 'label', 'tag-label', 'Значок'), b.appearance?.icon, 'Значок')
      const color = input(el(row, 'label', 'tag-label', 'Цвет'), t.color, 'Цвет')
      color.type = 'color'
      const asset = el(p, 'details', 'options')
      el(asset, 'summary', '', b.appearance?.image ? 'Изображение тега · 1' : 'Изображение тега')
      const image = imageControl(asset, b.appearance)
      const items = tagItems(s).filter((x) => x.id !== t.id)
      const parents = choices(p, 'Разновидность', items, t.parents)
      const related = choices(p, 'Связанные теги', items, t.related)
      const blocks = choices(
        p,
        'Дополнительные блоки',
        s.values('definitions').filter((x) => !['identification', 'tags'].includes(x.schema.kind)),
        t.blocks.slice(1).map((x) => x.defId),
      )
      for (const block of t.blocks.slice(1)) {
        div(p, 'eyebrow', block.label)
        for (const f of block.fields)
          if (['text', 'integer', 'number'].includes(f.type)) {
            const value = input(p, f.value, f.label)
            value.oninput = () => (f.value = f.type === 'text' ? value.value : Number(value.value))
          }
      }
      return () => {
        fields.forEach((x, i) => (b.fields[i].value = x.value.trim()))
        b.appearance = { icon: icon.value, image: image() }
        t.color = color.value
        t.parents = parents()
        t.related = related()
        if (
          t.blocks.slice(1).some((x) => !blocks().includes(x.defId)) &&
          !confirm('Удалить снятые блоки тега со значениями?')
        )
          return false
        t.blocks = [
          b,
          ...blocks().map(
            (id) => t.blocks.find((x) => x.defId === id) ?? fork(s.get('definitions', id).schema),
          ),
        ]
        if (source) ensure(s.get('tags', source.id) === source, 'Тег уже изменён')
        s.transact('tag.save', (tx) => {
          tx.put('tags', t)
          if (pack) {
            const current = tx.edit('packs', pack.id)
            current.tags.push(t.id)
            current.version++
          }
        })
        if (a.tagCache?.[a.tagMode]) a.tagCache[a.tagMode].query = ''
        tagEditor(s, a, a.tagMode ?? 'Список', t.id)
      }
    },
    (run) => run(),
    'Сохранить',
  )
}
function packDialog(s, a, source) {
  const pack = structuredClone(
    source ?? { id: uid(), tags: [], dependencies: [], enabled: true, groups: [], version: 0 },
  )
  form(
    a,
    'Набор тегов',
    (p) => {
      const name = input(p, pack.name, 'Название набора')
      const ids = choices(p, 'Состав', tagItems(s), pack.tags)
      const deps = choices(
        p,
        'Зависимости',
        s.values('packs').filter((x) => x.id !== pack.id),
        pack.dependencies,
      )
      const group = input(p, '', 'Добавить группу')
      return () => {
        pack.name = name.value.trim()
        pack.version++
        pack.tags = ids()
        pack.dependencies = deps()
        if (group.value.trim()) pack.groups.push({ id: uid(), name: group.value.trim(), tags: [] })
        for (const g of pack.groups) g.tags = g.tags.filter((k) => pack.tags.includes(k))
        if (source) ensure(s.get('packs', source.id) === source, 'Набор уже изменён')
        s.transact('pack.save', (tx) => tx.put('packs', pack))
        tagEditor(s, a, 'Наборы', pack.id)
      }
    },
    (run) => run(),
    'Сохранить',
  )
}
function packs(s, a, p, id) {
  const reload = () => tagEditor(s, a, 'Наборы', id)
  const row = div(p, 'collection-tools pack-select')
  const cache = a.tagCache['Наборы']
  btn(row, 'Новый набор', () => packDialog(s, a), 'small primary')
  btn(row, 'Импорт…', () => {
    const file = el(null, 'input')
    file.type = 'file'
    file.accept = '.json'
    file.onchange = () =>
      attempt(async () => {
        const data = JSON.parse(await file.files[0].text())
        const { conflicts } = importCartridge(s, data, 'preview')
        const validated = new Map()
        for (const policy of conflicts.length ? ['local', 'replace'] : ['local']) {
          try {
            const trial = new Store(s.snapshot(), { registry: s.registry })
            importCartridge(trial, data, policy)
            validated.set(policy, null)
          } catch (error) {
            validated.set(policy, error.message)
          }
        }
        const seen = s.journal.at(-1)?.eventId
        if (!p.isConnected) return
        const surface = embedded(a, 'import-review')
        const review = div(surface.panel, 'review card')
        surface.panel.dataset.unsaved = 'true'
        el(review, 'h3', '', 'Проверка импорта')
        div(review, 'prose', data.packs.map((x) => x.name + ' · v' + x.version).join(', '))
        div(
          review,
          'muted',
          'Теги · ' +
            data.tags.length +
            ' · Определения · ' +
            data.definitions.length +
            ' · Словари · ' +
            data.domains.length,
        )
        if (conflicts.length) div(review, 'wound', 'Конфликты · ' + conflicts.join(', '))
        for (const [policy, error] of validated) {
          if (error) {
            div(review, 'wound', (policy === 'local' ? 'Местные' : 'Входящие') + ' · ' + error)
            continue
          }
          btn(
            review,
            conflicts.length
              ? policy === 'local'
                ? 'Оставить местные'
                : 'Применить входящие'
              : 'Импортировать',
            () => {
              ensure(
                s.journal.at(-1)?.eventId === seen,
                'Данные изменились. Повторите проверку файла',
              )
              importCartridge(s, data, policy)
              surface.close()
              reload()
            },
          )
        }
        btn(review, 'Назад', surface.close)
      })
    file.click()
  })
  const all = s.values('packs')
  const x = s.get('packs', id) ?? all[0]
  if (!x) {
    div(p, 'empty', 'Создайте набор или импортируйте файл тегов.')
    return
  }
  id = x.id
  a.lastPack = id
  if (a.collection) {
    a.collection.selected = id
    a.collection.remember()
  }
  a.rememberTags?.()
  const picker = select(
    row,
    all.map((x) => [x.id, x.name]),
    id,
    (next) => tagEditor(s, a, 'Наборы', next),
    'Набор',
  )
  row.prepend(picker)
  const area = div(p, 'pack-body')
  const top = div(area, 'pack-heading')
  const title = div(top, 'pack-title')
  el(title, 'strong', '', x.name)
  el(title, 'span', x.enabled ? 'accent' : 'muted', x.enabled ? 'Подключён' : 'Отключён')
  el(title, 'span', 'muted', 'v' + x.version)
  if (x.dependencies?.length) {
    const links = div(top, 'pack-deps')
    el(links, 'span', 'muted', 'Зависит от')
    for (const dep of x.dependencies)
      btn(links, s.get('packs', dep)?.name, () => tagEditor(s, a, 'Наборы', dep), 'small')
  }
  const tools = div(top, 'pack-actions')
  btn(tools, 'Изменить', () => packDialog(s, a, x), 'small')
  btn(
    tools,
    'В графе',
    () => {
      const prefs = (a.tagCache['Граф'] ??= {})
      prefs.scope = 'pack/' + x.id
      prefs.query = ''
      prefs.camera = null
      tagEditor(s, a, 'Граф', x.tags.includes(a.lastTag) ? a.lastTag : x.tags[0])
    },
    'small',
  )
  function change(fn, bump = true) {
    s.transact('pack.edit', (tx) => {
      const y = tx.edit('packs', id)
      fn(y)
      if (bump) y.version++
    })
    reload()
  }
  btn(tools, x.enabled ? 'Отключить' : 'Подключить', () =>
    change((y) => (y.enabled = !x.enabled), false),
  )
  btn(tools, 'Экспорт набора', () => {
    const link = el(null, 'a')
    link.download = x.name + '.json'
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(cartridge(s, id))], { type: 'application/json' }),
    )
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  })

  const searchRow = div(area, 'pack-search')
  const search = input(searchRow, cache.query, 'Найти в наборе')
  search.type = 'search'
  const used = new Set(x.groups.flatMap((g) => g.tags))
  const ungrouped = btn(
    searchRow,
    'Без группы · ' + x.tags.filter((id) => !used.has(id)).length,
    () => {
      cache.ungrouped = !cache.ungrouped
      filter()
    },
    'small',
  )
  const sections = div(area, 'pack-sections')
  const contents = div(sections, 'pack-members')
  const groups = div(sections, 'pack-groups')
  const groupBar = div(groups, 'group-heading')
  el(groupBar, 'strong', 'grow', 'Группы · ' + x.groups.length)
  const addGroup = btn(
    groupBar,
    '＋ Группа',
    (_, anchor) =>
      ask(anchor, 'Название группы', '', (name) =>
        change((y) => y.groups.push({ id: uid(), name, tags: [] })),
      ),
    'small',
  )
  addGroup.title = 'Группы упорядочивают теги, не меняя наследование'
  const parts = []
  for (const group of [{ name: 'Состав', tags: x.tags }, ...x.groups]) {
    const target = div(group.id ? groups : contents, 'card pack-section')
    const header = div(target, 'group-heading')
    el(header, 'strong', 'grow', group.name + ' · ' + group.tags.length)
    if (group.id) {
      toolButton(header, 'edit', 'Переименовать · ' + group.name, (_, button) =>
        ask(button, 'Название группы', group.name, (name) =>
          change((y) => (y.groups.find((g) => g.id === group.id).name = name)),
        ),
      )
      toolButton(header, 'more', 'Действия группы · ' + group.name, (_, button) =>
        menu(button, [
          [
            'Удалить группу…',
            () => {
              if (confirm('Удалить группу «' + group.name + '»? Все её теги останутся в наборе.'))
                change((y) => (y.groups = y.groups.filter((g) => g.id !== group.id)))
            },
            'danger',
          ],
        ]),
      )
    } else
      toolButton(header, 'add', 'Добавить тег в набор', (_, button) =>
        pickItem(
          s,
          button,
          'tag',
          tagItems(s).filter((t) => !x.tags.includes(t.id)),
          {
            title: 'Добавить в набор',
            pick: (key) => change((y) => y.tags.push(key)),
          },
        ),
      )
    const line = div(target, 'pack-items')
    parts.push({ line, group, target })
    const empty = div(
      target,
      'muted pack-empty',
      group.id ? 'Перенесите сюда теги' : 'В наборе нет тегов',
    )
    empty.hidden = !!group.tags.length

    for (const key of group.tags) {
      const title = nameOf(s.get('tags', key))
      const chip = el(line, 'span', 'tag')
      chip.dataset.tag = key
      chip.title = title
      const link = btn(
        chip,
        title,
        (_, anchor) =>
          menu(anchor, [
            [title],
            [
              'Открыть в графе',
              () => {
                const prefs = (a.tagCache['Граф'] ??= {})
                prefs.scope = 'pack/' + x.id
                prefs.query = ''
                tagEditor(s, a, 'Граф', key)
              },
            ],
            ['Показать в дереве', () => tagEditor(s, a, 'Дерево', key)],
            ...x.groups
              .filter((g) => !g.tags.includes(key))
              .map((g) => [
                'Добавить в «' + g.name + '»',
                () => change((y) => y.groups.find((item) => item.id === g.id).tags.push(key)),
              ]),
            !group.id && [
              'Убрать из набора…',
              () => {
                if (
                  confirm(
                    'Убрать тег «' + title + '» из набора и его групп? Тег останется в проекте.',
                  )
                )
                  change((y) => {
                    y.tags = y.tags.filter((id) => id !== key)
                    for (const g of y.groups) g.tags = g.tags.filter((id) => id !== key)
                  })
              },
              'danger',
            ],
          ]),
        'pack-link',
      )
      link.style.setProperty('--tag-color', s.get('tags', key).color)
      context(link, () => link.click())
      chip.draggable = true
      chip.ondragstart = (e) =>
        e.dataTransfer.setData('application/x-tag', JSON.stringify([key, group.id]))
      if (group.id)
        btn(
          chip,
          '×',
          () =>
            change((y) => {
              const g = y.groups.find((g) => g.id === group.id)
              g.tags = g.tags.filter((k) => k !== key)
            }),
          'small',
          'Убрать из группы',
        )
    }
    if (group.id) {
      target.title = 'Перетаскивание переносит тег, Ctrl оставляет его в исходной группе'
      target.ondragover = (e) => {
        if (e.dataTransfer.types.includes('application/x-tag')) e.preventDefault()
      }
      target.ondrop = (e) =>
        attempt(() => {
          e.preventDefault()
          const data = e.dataTransfer.getData('application/x-tag')
          if (!data) return
          const [key, from] = JSON.parse(data)
          if (from === group.id) return
          ensure(x.tags.includes(key))
          change((y) => {
            if (from && !e.ctrlKey) {
              const g = y.groups.find((g) => g.id === from)
              g.tags = g.tags.filter((k) => k !== key)
            }
            const g = y.groups.find((g) => g.id === group.id)
            if (!g.tags.includes(key)) g.tags.push(key)
          })
        })
      btn(
        target,
        'Добавить ссылку',
        () =>
          pickItem(
            s,
            a,
            'tag',
            tagItems(s).filter((t) => x.tags.includes(t.id) && !group.tags.includes(t.id)),
            {
              title: 'Состав',
              pick: (key) => change((y) => y.groups.find((g) => g.id === group.id).tags.push(key)),
            },
          ),
        'small',
      )
    }
  }
  function filter() {
    const term = normalize(search.value)
    cache.query = search.value
    ungrouped.classList.toggle('active', !!cache.ungrouped)
    ungrouped.setAttribute('aria-pressed', !!cache.ungrouped)
    for (const { line, group, target } of parts) {
      let count = 0
      for (const el of line.children) {
        const tag = s.get('tags', el.dataset.tag)
        const name = normalize(nameOf(tag) + ' ' + byKey(identity(tag), 'aliases').value)
        el.hidden =
          (!group.id && cache.ungrouped && used.has(tag.id)) ||
          (!name.includes(term) && !normalize(group.name).includes(term))
        if (!el.hidden) count++
      }
      const empty = target.querySelector('.pack-empty')
      empty.hidden = count > 0
      if (!count && group.tags.length) empty.textContent = 'Нет совпадений'
    }
    a.rememberTags?.()
  }
  search.oninput = filter
  filter()
  area.scrollTop = cache.id === id ? (cache.top ?? 0) : 0
  area.onscroll = () => {
    cache.id = id
    cache.top = area.scrollTop
    a.rememberTags?.()
  }
}
export function tagEditor(s, a, mode = 'Граф', id) {
  const existing = a.closest('.dock')?.querySelector(':scope > .catalogue')
  if (existing) {
    const form = existing.parentElement.querySelector(':scope > .embedded.form')
    if (form) dismiss(form)
    dismiss(existing)
  }
  const dock = a.collection
  const owner = a.cardsOwner
  const prefs = owner && ((owner.catalogs ??= {}).tags ??= {})
  if (prefs) {
    a.lastTag ??= prefs.lastTag
    a.lastPack ??= prefs.lastPack
  }
  const remember = () => {
    if (prefs) {
      Object.assign(prefs, { lastTag: a.lastTag, lastPack: a.lastPack, cache: a.tagCache })
      owner.remember()
    }
    dock?.remember()
  }
  a.rememberTags = remember
  a.tagMode = mode
  a.tagCache ??= prefs?.cache ?? {}
  const cache = (a.tagCache[mode] ??= {})
  id ??= mode === 'Наборы' ? a.lastPack : a.lastTag
  const state = embedded(a, 'catalogue')
  state.permanent = !!dock
  if (dock) {
    dock.mode = mode
    dock.selected = id
    remember()
  }
  const { panel: p, close } = state
  p.dataset.mode = mode
  const head = div(p, 'tag-nav')
  for (const [m, icon] of [
    ['Граф', 'graph'],
    ['Дерево', 'tree'],
    ['Список', 'list'],
    ['Наборы', 'packs'],
  ]) {
    const tab = btn(head, '', () => tagEditor(s, a, m), mode === m ? 'active' : '', m)
    glyph(tab, icon)
    el(tab, 'span', '', m)
    tab.setAttribute('aria-pressed', mode === m)
  }
  if (!dock) toolButton(head, 'close', 'Закрыть', close)
  let clearGraph
  const off = s.subscribe(null, (event) => {
    if (!event.changes.some((c) => ['tags', 'packs', 'nodes', 'templates'].includes(c.table)))
      return
    queueMicrotask(() => {
      if (p.isConnected && !p.hidden) tagEditor(s, a, mode, id)
      else if (p.isConnected) p.dataset.refresh = 'true'
    })
  })
  const observer = new MutationObserver(() => {
    if (!p.hidden && p.dataset.refresh && p.isConnected) tagEditor(s, a, mode, id)
  })
  observer.observe(p, { attributes: true, attributeFilter: ['hidden'] })
  state.cleanup = () => {
    off()
    clearGraph?.()
    observer.disconnect()
  }
  if (mode === 'Наборы') return packs(s, a, p, id)
  const graph = mode === 'Граф',
    tree = mode === 'Дерево'
  const all = s.values('tags').sort((x, y) => nameOf(x).localeCompare(nameOf(y), 'ru'))
  const lookup = (key) => s.get('tags', key)
  const children = new Map(),
    incoming = new Map()
  for (const t of all)
    for (const [kind, index] of [
      ['parents', children],
      ['related', incoming],
    ]) {
      for (const key of t[kind]) {
        if (!index.has(key)) index.set(key, [])
        index.get(key).push(t)
      }
    }
  const related = (t) => [...new Set([...t.related.map(lookup), ...(incoming.get(t.id) ?? [])])]
  const isolated = all.filter((t) => !t.parents.length && !children.has(t.id) && !related(t).length)
  const row = div(p, 'collection-tools')
  const q = input(row, cache.query, 'Поиск тегов')
  q.type = 'search'
  const scopes = [
    ['local', 'Окружение'],
    ['project', 'Весь проект'],
    ...s.values('packs').map((x) => ['pack/' + x.id, 'Набор · ' + x.name]),
  ]
  if (!scopes.some(([key]) => key === cache.scope)) cache.scope = 'local'
  const pack = () => s.get('packs', cache.scope?.split('/')[1])
  if (graph) {
    const scope = select(
      row,
      scopes,
      cache.scope,
      (value) => {
        cache.scope = value
        cache.camera = null
        cache.scale = 1
        const tags = pack()?.tags
        q.value = cache.query = ''
        if (tags && !tags.includes(id)) id = tags[0]
        remember()
        tagEditor(s, a, mode, id)
      },
      'Область графа',
    )
    scope.title = scope.selectedOptions[0].text
  }
  const collapsed = new Set(cache.closed ?? [])
  if (tree) {
    const toggle = toolButton(row, 'tree', 'Свернуть ветви', () => {
      if (collapsed.size) collapsed.clear()
      else for (const k of children.keys()) collapsed.add(k)
      cache.closed = [...collapsed]
      remember()
      draw()
    })
    toggle.title = 'Свернуть или развернуть все ветви'
  }
  const create = btn(
    row,
    '',
    () => editTag(s, a, undefined, graph ? pack() : undefined),
    'primary new-tag',
    'Создать тег',
  )
  glyph(create, 'add')
  el(create, 'span', '', 'Создать тег')
  const panel = div(p, 'split-catalog ' + (graph ? 'graph-mode' : 'tag-browser'))
  const list = div(panel, 'tag-list')
  const detail = div(panel, 'tag-detail')
  const foot = div(p, 'collection-foot tag-foot')
  const change = (source, kind, old, next) => {
    ensure(lookup(source.id) === source, 'Тег уже изменён')
    s.transact('tag.save', (tx) => {
      const tag = tx.edit('tags', source.id)
      if (old) tag[kind] = tag[kind].filter((k) => k !== old)
      if (next && !tag[kind].includes(next)) tag[kind].push(next)
    })
  }
  function choose(anchor, kind, old, source) {
    pickItem(
      s,
      anchor,
      'relation',
      tagItems(s).filter((t) => t.id !== source.id && !source[kind].includes(t.id)),
      {
        title: kind === 'parents' ? 'Выберите родителя' : 'Выберите ассоциацию',
        pick: (key) => change(source, kind, old, key),
      },
    )
  }
  const edit = (t) => editTag(s, a, t)
  function relation(anchor, t) {
    menu(anchor, [
      ['Родитель', () => choose(anchor, 'parents', null, t)],
      ['Ассоциация', () => choose(anchor, 'related', null, t)],
    ])
  }
  function remove(t) {
    const users = tagUsers(s, t.id)
    ensure(!users.length, 'Сначала снимите назначения и ссылки в зависимостях')
    if (confirm('Удалить тег «' + nameOf(t) + '» из проекта?'))
      s.transact('tag.remove', (tx) => tx.remove('tags', t.id))
  }
  function graphFor(t) {
    const prefs = (a.tagCache['Граф'] ??= {})
    prefs.scope = 'local'
    prefs.query = ''
    tagEditor(s, a, 'Граф', t.id)
  }
  function commands(b, t, e) {
    menu(
      b,
      [
        [nameOf(t)],
        ['Изменить тег', () => edit(t)],
        !graph && ['Показать в графе', () => graphFor(t)],
        ['Добавить родителя', () => choose(b, 'parents', null, t)],
        ['Добавить ассоциацию', () => choose(b, 'related', null, t)],
        [
          'Добавить в набор…',
          () =>
            pickItem(
              s,
              b,
              'packs',
              s.values('packs').filter((x) => !x.tags.includes(t.id)),
              {
                title: 'Добавить в набор',
                pick: (key) =>
                  s.transact('pack.edit', (tx) => {
                    const x = tx.edit('packs', key)
                    x.tags.push(t.id)
                    x.version++
                  }),
              },
            ),
        ],
        ['Удалить тег', () => remove(t), 'danger'],
      ],
      e,
    )
  }
  function chooseResult(t) {
    if (graph) {
      q.value = cache.query = ''
      draw()
    }
    show(t)
  }
  function show(t) {
    clearGraph?.()
    detail.replaceChildren()
    foot.replaceChildren()
    if (!t) {
      div(detail, 'empty', all.length ? 'Теги не найдены' : 'Создайте первый тег')
      return
    }
    id = a.lastTag = t.id
    if (dock) dock.selected = id
    remember()
    for (const link of list.querySelectorAll('[data-id]'))
      link.classList.toggle('active', link.dataset.id === id)
    const b = identity(t)
    const bar = div(detail, 'tag-heading')
    const title = el(bar, 'strong', '', nameOf(t))
    title.style.setProperty('--tag-color', t.color)
    title.title = nameOf(t)
    context(title, (e) => commands(title, t, e))
    toolButton(bar, 'edit', 'Изменить', () => edit(t))
    btn(bar, '＋ Связь', (_, anchor) => relation(anchor, t), 'small tag-connect')
    toolButton(bar, 'more', 'Действия тега', (_, anchor) => commands(anchor, t))
    const parents = t.parents.map(lookup),
      kids = children.get(t.id) ?? [],
      associations = related(t)
    const metadata = (where) => {
      const aliases = byKey(b, 'aliases').value
      const description = byKey(b, 'summary').value
      if (b.appearance?.image) el(where, 'img', 'tagpic').src = b.appearance.image
      if (aliases) div(where, 'muted', aliases)
      if (description) div(where, 'prose', description)
    }
    if (graph) {
      const local = cache.scope === 'local'
      const items = local
        ? [...new Set([t, ...parents, ...kids, ...associations])]
        : (pack()?.tags.map(lookup) ?? all)
      const scope = div(foot, 'graph-info')
      if (isolated.length)
        btn(
          scope,
          'Без связей · ' + isolated.length,
          (_, anchor) => {
            pickItem(
              s,
              anchor,
              'tag',
              isolated.map((t) => ({ id: t.id, name: nameOf(t) })),
              {
                title: 'Теги без связей',
                pick: (key) => {
                  if (pack() && !pack().tags.includes(key)) graphFor(lookup(key))
                  else chooseResult(lookup(key))
                },
              },
            )
          },
          'small',
        )
      if (items.length) {
        cache.scale ??= a.graphScale
        clearGraph = tagGraph(detail, foot, {
          items,
          selected: t,
          local,
          change,
          edit,
          show,
          choose,
          cache,
          remember,
          relation: (anchor) => relation(anchor, t),
        })
      } else div(detail, 'empty', 'В этом наборе нет тегов')
    } else {
      const content = div(detail, 'tag-facts')
      metadata(content)
      btn(content, 'Показать в графе', () => graphFor(t), 'small')
      for (const [name, items] of [
        ['Родители', parents],
        ['Дочерние теги', kids],
        ['Ассоциации', associations],
      ]) {
        if (!items.length) continue
        el(content, 'h4', '', name)
        const links = div(content, 'line wrap')
        for (const linked of items) {
          const x = btn(
            links,
            nameOf(linked),
            () => {
              q.value = cache.query = ''
              draw()
              show(linked)
              list.querySelector('.active')?.scrollIntoView({ block: 'nearest' })
            },
            'small',
          )
          x.style.borderLeft = '3px solid ' + linked.color
          context(x, (e) => commands(x, linked, e))
        }
      }
      const memberships = s.values('packs').filter((x) => x.tags.includes(t.id))
      if (memberships.length) el(content, 'h4', '', 'Наборы')
      for (const pack of memberships)
        btn(content, pack.name, () => tagEditor(s, a, 'Наборы', pack.id), 'small')
      el(
        foot,
        'span',
        'catalog-count',
        new Set(Array.from(list.querySelectorAll('[data-id]'), (el) => el.dataset.id)).size +
          ' / ' +
          all.length,
      )
    }
    const users = tagUsers(s, t.id)
    const usage = btn(
      foot,
      'Связано · ' + users.length,
      (_, anchor) => {
        const { panel } = popup(anchor, 'usage')
        el(panel, 'h3', '', nameOf(t))
        metadata(panel)
        el(panel, 'div', 'eyebrow', 'Где используется · ' + users.length)
        const search = input(panel, '', 'Поиск зависимостей')
        const results = div(panel, 'usage-list')
        function filter() {
          results.replaceChildren()
          for (const name of users)
            if (normalize(name).includes(normalize(search.value))) div(results, 'prose', name)
          if (!results.childElementCount)
            div(results, 'muted', users.length ? 'Нет совпадений' : 'Нет зависимостей')
        }
        search.oninput = filter
        filter()
      },
      'small tag-usage',
      'Где используется',
    )
    usage.title = 'Описание и места использования'
    if (graph) foot.insertBefore(usage, foot.children[1] ?? null)
  }
  function draw() {
    list.replaceChildren()
    const query = normalize(q.value)
    if (graph && !query) return
    const seen = new Set()
    const matches = graph && pack() ? pack().tags.map(lookup) : all
    const pending = matches
      .filter((t) => !tree || query || !t.parents.length)
      .map((t) => [t, 0])
      .reverse()
    while (pending.length) {
      const [t, depth] = pending.pop(),
        b = identity(t)
      if (!normalize(nameOf(t) + ' ' + byKey(b, 'aliases').value).includes(query)) continue
      const line = div(list, 'tag-row')
      line.style.paddingLeft = Math.min(depth, 6) * 12 + 'px'
      const hasChildren = tree && !query && children.has(t.id) && !seen.has(t.id)
      const branch = btn(line, '', () => chooseResult(t), 'small tag-entry')
      branch.dataset.id = t.id
      branch.style.setProperty('--tag-color', t.color)
      branch.classList.toggle('active', t.id === id)
      el(
        branch,
        'span',
        'tag-entry-name',
        (b.appearance?.icon ?? '') + ' ' + nameOf(t) + (seen.has(t.id) ? ' ↗' : ''),
      )
      if (!tree && !graph && t.parents.length)
        el(branch, 'small', '', t.parents.map((key) => nameOf(lookup(key))).join(' · '))
      context(branch, (e) => commands(branch, t, e))
      if (hasChildren) {
        const toggle = btn(
          line,
          collapsed.has(t.id) ? '▸' : '▾',
          () => {
            if (collapsed.has(t.id)) collapsed.delete(t.id)
            else collapsed.add(t.id)
            cache.closed = [...collapsed]
            remember()
            draw()
          },
          'small branch-toggle',
          'Ветвь · ' + nameOf(t),
        )
        toggle.setAttribute('aria-expanded', !collapsed.has(t.id))
      }
      if (seen.has(t.id)) continue
      seen.add(t.id)
      if (hasChildren && !collapsed.has(t.id))
        for (const child of children.get(t.id).slice().reverse()) pending.push([child, depth + 1])
    }
    if (!list.childElementCount) div(list, 'muted', 'Нет совпадений')
  }
  draw()
  const initial = graph && pack() ? pack().tags.map(lookup) : all
  if (graph && pack() && !initial.length) {
    div(detail, 'empty', 'Набор пуст. Создайте тег или добавьте существующий в «Наборах».')
  } else
    show(
      initial.find((t) => t.id === id) ?? initial.find((t) => t.parents.length > 1) ?? initial[0],
    )
  list.scrollTop = cache.top ?? 0
  list.onscroll = () => {
    cache.top = list.scrollTop
    remember()
  }
  q.oninput = () => {
    cache.query = q.value
    remember()
    draw()
    if (!graph) show(lookup(list.querySelector('[data-id]')?.dataset.id))
  }
  q.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      const row = list.querySelector('[data-id]')
      if (e.key === 'Enter') row?.click()
      else row?.focus()
    }
    if (e.key === 'Escape' && q.value) {
      e.preventDefault()
      e.stopPropagation()
      q.value = cache.query = ''
      draw()
      show(lookup(id))
      remember()
    }
  }
  list.onkeydown = (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
    const links = [...list.querySelectorAll('[data-id]')]
    const index = links.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)
    e.preventDefault()
    e.stopPropagation()
    if (index < 0) q.focus()
    else links[index]?.focus()
  }
}
