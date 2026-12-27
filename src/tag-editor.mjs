import {
  tagNode,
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
import { zoom } from './chrome.mjs'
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
        s.transact('tag.save', (tx) => tx.put('tags', t))
        tagEditor(s, a, 'Список', t.id)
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
        p.querySelector('.review')?.remove()
        const review = div(p, 'review card')
        row.after(review)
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
        for (const policy of conflicts.length ? ['local', 'replace'] : ['local'])
          btn(
            review,
            conflicts.length
              ? policy === 'local'
                ? 'Оставить местные'
                : 'Применить входящие'
              : 'Импортировать',
            () => {
              importCartridge(s, data, policy)
              reload()
            },
          )
        btn(review, 'Отмена', () => review.remove())
      })
    file.click()
  })
  const all = s.values('packs')
  const x = s.get('packs', id) ?? all[0]
  if (!x) return
  id = x.id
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
  const state = embedded(a, 'catalogue')
  const { panel: p, close } = state
  const head = div(p, 'line wrap')
  el(head, 'h3', 'grow', 'Теги')
  for (const m of ['Граф', 'Дерево', 'Список', 'Наборы'])
    btn(head, m, () => tagEditor(s, a, m, id), mode === m ? 'active' : '')
  btn(head, '×', () => close(), 'square', 'Закрыть')
  if (mode === 'Наборы') return packs(s, a, p, id)
  const row = div(p, 'line'),
    q = input(row, '', 'Поиск тегов')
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
  let graphScale = 1
  function show(t) {
    state.cleanup?.()
    for (const link of list.children) link.classList.toggle('active', link.dataset.id === t.id)
    id = t.id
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
      const viewport = div(detail, 'graph')
      const graph = div(viewport, 'network')
      function branch(items, cls, label) {
        if (!items.length) return
        const group = div(graph, cls)
        div(group, 'muted', label)
        for (const node of items) {
          const b = btn(group, nameOf(node), () => show(node), node === t ? 'active' : 'small')
          context(b, () => editTag(s, a, node))
        }
      }
      branch(parents, 'ancestors', 'Родители')
      branch([t], 'selected-tag', 'Выбранный тег')
      branch(kids, 'descendants', 'Потомки')
      branch(
        t.related.map((k) => s.get('tags', k)),
        'related',
        'Ассоциации',
      )
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      svg.setAttribute('aria-hidden', 'true')
      graph.prepend(svg)
      const connections = () => {
        svg.replaceChildren()
        const main = graph.querySelector('.selected-tag button')
        const center = (item) => [
          item.offsetLeft + item.offsetWidth / 2,
          item.offsetTop + item.offsetHeight / 2,
        ]
        const [cx, cy] = center(main)
        for (const target of graph.querySelectorAll(
          '.ancestors button,.descendants button,.related button',
        )) {
          const [x, y] = center(target)
          const related = target.closest('.related')
          const from = target.closest('.descendants') ? target : main
          const to = from === main ? target : main
          const [x1, y1] = center(from),
            [x2, y2] = center(to)
          const top = y2 < y1
          const start = y1 + ((top ? -1 : 1) * from.offsetHeight) / 2,
            end = y2 + ((top ? 1 : -1) * to.offsetHeight) / 2
          const mid = (start + end) / 2
          const line = document.createElementNS(svg.namespaceURI, 'path')
          line.setAttribute(
            'd',
            related
              ? 'M' + cx + ' ' + cy + ' H8 V' + y + ' H' + x
              : 'M' +
                  x1 +
                  ' ' +
                  start +
                  ' C' +
                  x1 +
                  ' ' +
                  mid +
                  ' ' +
                  x2 +
                  ' ' +
                  mid +
                  ' ' +
                  x2 +
                  ' ' +
                  end +
                  ' m-4 6 l4 -6 4 6',
          )
          line.setAttribute('stroke', related ? 'var(--muted)' : 'var(--accent)')
          line.setAttribute('fill', 'none')
          if (related) line.setAttribute('stroke-dasharray', '4 4')
          svg.append(line)
        }
      }
      const observer = new ResizeObserver(connections)
      observer.observe(graph)
      state.cleanup = () => observer.disconnect()
      zoom(viewport, graph, graphScale, (x) => (graphScale = x))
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
        () => show(t),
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
  q.oninput = () => {
    draw()
    const found = s.get('tags', list.firstElementChild?.dataset.id)
    if (found) show(found)
    else {
      state.cleanup?.()
      detail.replaceChildren()
      div(detail, 'empty', 'Теги не найдены')
    }
  }
  if (all.length) show(s.get('tags', id) ?? all.find((t) => t.parents.length > 1) ?? all[0])
}
