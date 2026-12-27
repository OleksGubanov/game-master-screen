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
import { zoom, panViewport } from './chrome.mjs'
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
  function update() {
    head.textContent = title + ' · ' + selected.size
    list.replaceChildren()
    for (const x of items
      .filter((x) => normalize(x.name).includes(normalize(search.value)))
      .sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
      .slice(0, 100)) {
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
  }
  search.oninput = update
  update()
  return () => [...selected]
}
function editTag(s, a, source) {
  const t = source ? structuredClone(source) : tagNode(''),
    b = identity(t)
  form(
    a,
    source ? 'Изменить тег' : 'Создать тег',
    (p) => {
      const fields = b.fields.map((f) => input(p, f.value, f.label))
      const icon = input(p, b.appearance?.icon, 'Значок'),
        color = input(p, t.color, 'Цвет')
      color.type = 'color'
      const image = imageControl(p, b.appearance)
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
        s.transact('tag.save', (tx) => tx.put('tags', t))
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
  const row = div(p, 'line wrap')
  btn(row, 'Новый набор', () => packDialog(s, a))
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
  if (!x) return
  id = x.id
  a.lastPack = id
  if (a.collection) {
    a.collection.selected = id
    a.collection.remember()
  }
  select(
    row,
    all.map((x) => [x.id, x.name]),
    id,
    (next) => tagEditor(s, a, 'Наборы', next),
    'Набор',
  )
  div(
    p,
    'muted',
    'Группы упорядочивают теги. Перенос меняет группу, Ctrl создаёт вторую ссылку. Файл gms-tags-1 содержит наборы, теги, определения и словари.',
  )
  div(
    p,
    'muted',
    'Зависимости · ' +
      (x.dependencies?.map((id) => s.get('packs', id)?.name ?? id).join(', ') || 'нет'),
  )
  const tools = div(p, 'line wrap')
  div(tools, 'muted', 'Версия ' + x.version)
  btn(tools, 'Изменить', () => packDialog(s, a, x))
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

  for (const group of [{ name: 'Состав', tags: x.tags }, ...x.groups]) {
    const target = div(p, 'card')
    div(target, 'eyebrow', group.name)
    const line = div(target, 'line wrap')
    for (const key of group.tags) {
      const title = nameOf(s.get('tags', key))
      const chip = el(line, 'span', 'tag', title)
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
      target.ondragover = (e) => e.preventDefault()
      target.ondrop = (e) =>
        attempt(() => {
          e.preventDefault()
          const [key, from] = JSON.parse(e.dataTransfer.getData('application/x-tag'))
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
}
export function tagEditor(s, a, mode = 'Граф', id) {
  const existing = a.closest('.dock')?.querySelector(':scope > .catalogue')
  if (existing) {
    const form = existing.parentElement.querySelector(':scope > .embedded.form')
    if (form) dismiss(form)
    dismiss(existing)
  }
  const dock = a.collection
  a.tagMode = mode
  if (mode !== 'Наборы') id ??= a.lastTag
  const state = embedded(a, 'catalogue')
  state.permanent = !!dock
  if (dock) {
    dock.mode = mode
    dock.selected = id
    dock.remember()
  }
  const { panel: p, close } = state
  p.dataset.mode = mode
  const head = div(p, 'line wrap tag-nav')
  el(head, 'h3', 'grow', 'Теги')
  for (const m of ['Граф', 'Дерево', 'Список', 'Наборы'])
    btn(
      head,
      m,
      () => tagEditor(s, a, m, m === 'Наборы' ? a.lastPack : a.lastTag),
      mode === m ? 'active' : '',
    )
  if (!dock) btn(head, '‹ Назад', close, 'small', 'Закрыть')
  const off = s.subscribe(null, (event) => {
    if (!event.changes.some((c) => ['tags', 'packs'].includes(c.table))) return
    queueMicrotask(() => {
      if (p.isConnected && !p.hidden) tagEditor(s, a, mode, id)
    })
  })
  let clearGraph
  state.cleanup = () => {
    off()
    clearGraph?.()
  }
  if (mode === 'Наборы') return packs(s, a, p, id)
  a.tagCache ??= {}
  const cache = (a.tagCache[mode] ??= {})
  const row = div(p, 'line'),
    q = input(row, cache.query, 'Поиск тегов')
  q.className = 'grow'
  btn(row, 'Создать тег', () => editTag(s, a), 'primary')
  const panel = div(p, 'split-catalog'),
    list = div(panel, 'tag-list'),
    detail = div(panel)
  const all = s.values('tags'),
    children = new Map()
  for (const t of all)
    for (const key of t.parents) {
      if (!children.has(key)) children.set(key, [])
      children.get(key).push(t)
    }
  const associated = new Set(all.flatMap((t) => t.related))
  const isolated = all.filter(
    (t) => !t.parents.length && !t.related.length && !children.has(t.id) && !associated.has(t.id),
  )
  if (mode === 'Граф') {
    panel.classList.add('graph-mode')
    if (isolated.length)
      btn(
        row,
        'Без связей · ' + isolated.length,
        (_, anchor) =>
          pickItem(
            s,
            anchor,
            'tag',
            isolated.map((t) => ({ id: t.id, name: nameOf(t) })),
            {
              title: 'Теги без связей',
              pick: (key) => show(s.get('tags', key)),
            },
          ),
        'small',
      )
  }
  function show(t) {
    clearGraph?.()
    for (const link of list.children) link.classList.toggle('active', link.dataset.id === t.id)
    id = t.id
    a.lastTag = t.id
    if (dock) {
      dock.selected = id
      dock.remember()
    }
    detail.replaceChildren()
    const b = identity(t)
    const bar = div(detail, 'line wrap')
    el(bar, 'strong', 'grow', nameOf(t)).style.borderBottom = '3px solid ' + t.color
    btn(bar, 'Изменить', () => editTag(s, a, t))
    div(detail, 'muted', byKey(b, 'aliases').value)
    div(detail, 'prose', byKey(b, 'summary').value)
    if (b.appearance?.image) el(detail, 'img', 'tagpic').src = b.appearance.image
    const parents = t.parents.map((k) => s.get('tags', k)),
      kids = children.get(id) ?? []
    if (mode === 'Граф') {
      const linkTo = (anchor, kind, old, source = t) => {
        const choices = tagItems(s).filter(
          (x) => x.id !== source.id && !source[kind].includes(x.id),
        )
        pickItem(s, anchor, 'relation', choices, {
          title: kind === 'parents' ? 'Выберите родителя' : 'Выберите ассоциацию',
          pick: (key) => {
            s.transact('tag.save', (tx) => {
              const tag = tx.edit('tags', source.id)
              if (old) tag[kind] = tag[kind].filter((x) => x !== old)
              tag[kind].push(key)
            })
          },
        })
      }
      const relation = (anchor) =>
        menu(anchor, [
          ['Родитель', () => linkTo(anchor, 'parents')],
          ['Ассоциация', () => linkTo(anchor, 'related')],
        ])
      btn(bar, '＋ Связь', (_, a) => relation(a), 'small')
      const box = div(detail, 'graph-wrap')
      const viewport = div(box, 'graph')
      const graph = div(viewport, 'network')
      const lines = []
      function branch(items, cls) {
        if (!items.length) return
        const group = div(graph, cls)
        for (const node of items) {
          const b = btn(group, nameOf(node), () => show(node), node === t ? 'active' : 'small')
          b.title = nameOf(node)
          b.dataset.tag = node.id
          context(b, () =>
            menu(b, [
              node !== t && ['Выбрать', () => show(node)],
              ['Изменить тег', () => editTag(s, a, node)],
              ['Добавить родителя', () => linkTo(b, 'parents', null, node)],
              ['Добавить ассоциацию', () => linkTo(b, 'related', null, node)],
            ]),
          )
          if (node !== t) lines.push([b, node, cls])
        }
      }
      branch(parents, 'ancestors')
      branch([t], 'selected-tag')
      branch(kids, 'descendants')
      branch(
        t.related.map((k) => s.get('tags', k)),
        'related',
      )
      if (!lines.length) {
        const group = div(graph, 'neighbors')
        if (isolated.includes(t)) div(group, 'muted', 'У тега пока нет связей')
        for (const incoming of all.filter((x) => x.related.includes(t.id))) {
          const link = btn(group, nameOf(incoming), () => show(incoming), 'small')
          link.title = 'Ассоциация с этим тегом'
        }
        btn(group, 'Связать с тегом', (_, anchor) => relation(anchor), 'small')
      }
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      graph.prepend(svg)
      const main = graph.querySelector('.selected-tag button')
      function connections() {
        svg.replaceChildren()
        const center = (b) => [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2]
        for (const [button, node, cls] of lines) {
          const isChild = cls === 'descendants',
            assoc = cls === 'related'
          const from = isChild ? button : main,
            to = isChild ? main : button
          const src = isChild ? node : t,
            dest = isChild ? t : node
          const kind = assoc ? 'related' : 'parents'
          const [x1, y1] = center(from),
            [x2, y2] = center(to)
          const start = y1 - from.offsetHeight / 2,
            end = y2 + to.offsetHeight / 2
          const middle = (start + end) / 2
          const path = document.createElementNS(svg.namespaceURI, 'path')
          path.setAttribute(
            'd',
            assoc
              ? 'M' +
                  x1 +
                  ' ' +
                  y1 +
                  ' H10 V' +
                  (y2 - to.offsetHeight / 2 - 13) +
                  ' H' +
                  x2 +
                  ' V' +
                  y2
              : 'M' +
                  x1 +
                  ' ' +
                  start +
                  ' C' +
                  x1 +
                  ' ' +
                  middle +
                  ' ' +
                  x2 +
                  ' ' +
                  middle +
                  ' ' +
                  x2 +
                  ' ' +
                  end +
                  ' m-5 7 l5 -7 5 7',
          )
          path.setAttribute('class', assoc ? 'edge assoc' : 'edge')
          const label = nameOf(src) + (assoc ? ' ↔ ' : ' → ') + nameOf(dest)
          const hit = path.cloneNode()
          hit.setAttribute('class', 'edge-hit')
          hit.setAttribute('tabindex', '0')
          hit.setAttribute('role', 'button')
          hit.setAttribute('aria-label', label)
          const actions = (e) => {
            for (const x of svg.children) x.classList.remove('highlight')
            path.classList.add('highlight')
            menu(
              main,
              [
                [label],
                ['Изменить связь…', () => linkTo(main, kind, dest.id, src)],
                [
                  'Убрать связь',
                  () => {
                    s.transact('tag.save', (tx) => {
                      const tag = tx.edit('tags', src.id)
                      tag[kind] = tag[kind].filter((k) => k !== dest.id)
                    })
                  },
                  'danger',
                ],
              ],
              e,
            )
          }
          hit.onclick = actions
          hit.oncontextmenu = (e) => {
            e.preventDefault()
            actions(e)
          }
          hit.onkeydown = (e) => {
            if (['Enter', ' '].includes(e.key)) {
              e.preventDefault()
              actions()
            }
          }
          svg.append(hit, path)
        }
      }
      const observer = new ResizeObserver(connections)
      observer.observe(graph)
      clearGraph = () => observer.disconnect()
      panViewport(viewport, (x, y) => viewport.scrollBy(-x, -y))
      zoom(
        box,
        graph,
        a.graphScale ?? 1,
        (x) => {
          a.graphScale = x
          dock?.remember()
        },
        {
          viewport,
          fit: () =>
            Math.min(
              1,
              viewport.clientWidth / graph.offsetWidth,
              viewport.clientHeight / graph.offsetHeight,
            ),
        },
      )
      requestAnimationFrame(() => {
        if (!p.hidden && viewport.isConnected) {
          const previous = cache.camera?.id === t.id ? cache.camera : null
          viewport.onscroll = () => {
            cache.camera = { id: t.id, x: viewport.scrollLeft, y: viewport.scrollTop }
            dock?.remember()
          }
          viewport.scrollLeft = previous?.x ?? (viewport.scrollWidth - viewport.clientWidth) / 2
          viewport.scrollTop =
            previous?.y ??
            Math.max(0, main.offsetTop * (a.graphScale ?? 1) - viewport.clientHeight / 2)
        }
      })
      div(
        detail,
        'muted legend',
        '↑ к родителю · пунктир — ассоциация · нажмите на линию для правки',
      )
    } else
      div(detail, 'muted', 'Разновидность · ' + (parents.map(nameOf).join(', ') || 'корневой тег'))
    if (t.related.length)
      div(detail, 'muted', 'Связи · ' + t.related.map((k) => nameOf(s.get('tags', k))).join(', '))
    const users = tagUsers(s, id)
    div(detail, 'eyebrow', 'Зависимости · ' + users.length)
    div(detail, 'tag-list', users.join(' · ') || 'Тег свободен')
    btn(
      detail,
      'Удалить тег',
      () => {
        ensure(!users.length, 'Сначала снимите назначения и ссылки в зависимостях')
        if (confirm('Удалить тег «' + nameOf(t) + '» из проекта?')) {
          s.transact('tag.remove', (tx) => tx.remove('tags', t.id))
          tagEditor(s, a, mode)
        }
      },
      'danger',
    )
  }
  function draw() {
    list.replaceChildren()
    if (mode === 'Граф' && !q.value) return
    const seen = new Set(),
      pending = all
        .filter((t) => mode !== 'Дерево' || q.value || !t.parents.length)
        .reverse()
        .map((t) => [t, 0])
    while (pending.length) {
      const [t, depth] = pending.pop(),
        b = identity(t)
      if (!normalize(nameOf(t) + ' ' + byKey(b, 'aliases').value).includes(normalize(q.value)))
        continue
      const link = btn(
        list,
        (b.appearance?.icon ?? '') + ' ' + nameOf(t) + (seen.has(t.id) ? ' ↗' : ''),
        () => {
          if (mode === 'Граф') {
            q.value = cache.query = ''
            draw()
          }
          show(t)
        },
        'small',
      )
      link.dataset.id = t.id
      link.classList.toggle('active', t.id === id)
      context(link, () => editTag(s, a, t))
      link.style.marginLeft = Math.min(depth, 8) * 12 + 'px'
      link.style.borderLeft = '3px solid ' + t.color
      if (seen.has(t.id)) continue
      seen.add(t.id)
      if (mode === 'Дерево' && !q.value)
        for (const child of children.get(t.id) ?? []) pending.push([child, depth + 1])
    }
  }
  draw()
  if (!all.length) div(detail, 'empty', 'Пока нет тегов. Создайте первый тег.')
  q.oninput = () => {
    cache.query = q.value
    dock?.remember()
    draw()
    const found = s.get(
      'tags',
      mode === 'Граф' && !q.value ? id : list.firstElementChild?.dataset.id,
    )
    if (found) show(found)
    else {
      clearGraph?.()
      detail.replaceChildren()
      div(detail, 'empty', 'Теги не найдены')
    }
  }
  if (all.length) show(s.get('tags', id) ?? all.find((t) => t.parents.length > 1) ?? all[0])
}
