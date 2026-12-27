import { avatar } from './identity.mjs'
import { query, windowRange, normalize, nodes, library, tagNode, nameOf } from '../core.mjs'
import { div, el, input, btn, popup, close, context, notice, attempt } from './ui.mjs'
export function picker(
  anchor,
  source,
  {
    title,
    selected,
    alternate,
    pick,
    categories = [],
    create,
    addCategory,
    filter = '',
    empty = 'Ничего не найдено',
  },
) {
  const state = popup(anchor, 'library'),
    p = state.panel
  p.setAttribute('aria-label', title)
  const key = 'nx-picker-' + source.projectId + '-' + source.kind
  const storage = source.preferences ?? localStorage
  const prefs = JSON.parse(storage.getItem(key) ?? 'null') ?? {
    grid: true,
    pins: [],
    filters: [],
  }
  prefs.stars ??= []
  const asTag = (id) => source.legacyFilters?.get(id) ?? id
  prefs.pins = prefs.pins.map(asTag)
  for (const f of prefs.filters) f.category = asTag(f.category)
  let starred = false
  const save = () => storage.setItem(key, JSON.stringify(prefs))
  let category = filter,
    results = [],
    index = 0,
    cols = 1,
    height = 0
  const top = div(p, 'line')
  el(top, 'h3', 'grow', title)
  if (alternate) btn(top, alternate[0], alternate[1], 'small')
  const toggle = btn(
    top,
    '',
    () => {
      prefs.grid = !prefs.grid
      save()
      refresh()
    },
    'small',
    'Список или плитки',
  )
  if (source.kind === 'node')
    btn(
      top,
      '★',
      (_, b) => {
        starred = !starred
        b.classList.toggle('active', starred)
        refresh()
      },
      'square',
      'Избранные узлы',
    )
  const search = input(p, '', 'Поиск по названию и псевдониму')
  search.type = 'search'
  search.role = 'combobox'
  search.setAttribute('aria-expanded', 'true')
  search.setAttribute('aria-controls', 'results')
  const nav = div(p, 'line shortcuts')
  const catalog = div(p, 'catalog')
  catalog.hidden = true
  const list = div(p, 'results')
  list.id = 'results'
  list.role = 'listbox'
  list.setAttribute('aria-label', title)
  const spacer = div(list, 'spacer')
  const footer = div(p, 'line')
  const count = div(footer, 'muted grow')
  if (create)
    btn(
      footer,
      '＋ Создать',
      () => {
        close()
        create(search.value, category.startsWith('@') ? category.slice(1) : '')
      },
      'primary',
    )
  function shortcuts() {
    nav.replaceChildren()
    if (!categories.length) {
      nav.hidden = true
      return
    }
    const strip = div(nav, 'strip grow')
    const choose = (id) => {
      category = id
      catalog.hidden = true
      list.hidden = false
      shortcuts()
      refresh()
      search.focus()
    }
    btn(strip, 'Все', () => choose(''), category ? '' : 'active')
    for (const id of prefs.pins) {
      const c = categories.find((x) => x.id === id)
      if (c) btn(strip, c.name, () => choose(id), category === id ? 'active' : '')
    }
    for (const f of prefs.filters) {
      const b = btn(
        strip,
        '⌕ ' + f.name,
        () => {
          search.value = f.text
          choose(f.category)
        },
        '',
        'Фильтр · ПКМ для удаления',
      )
      context(b, () => {
        prefs.filters = prefs.filters.filter((x) => x !== f)
        save()
        shortcuts()
      })
    }
    btn(
      nav,
      '☆',
      () => {
        if (!search.value && !category) return notice('Введите запрос или выберите тег')
        const name = prompt(
          'Название фильтра',
          search.value || categories.find((c) => c.id === category)?.name,
        )
        if (name?.trim()) {
          prefs.filters.push({ name, text: search.value, category })
          save()
          shortcuts()
        }
      },
      'square',
      'Закрепить фильтр',
    )
    btn(
      nav,
      '▦',
      () => {
        catalog.hidden = !catalog.hidden
        list.hidden = !catalog.hidden
        if (catalog.hidden) {
          search.focus()
          return
        }
        catalog.replaceChildren()
        const bar = div(catalog, 'line'),
          q = input(bar, '', 'Поиск тегов')
        q.className = 'grow'
        if (addCategory)
          btn(
            bar,
            '＋',
            () => {
              const name = prompt('Новый тег')?.trim()
              if (!name) return
              const cat = addCategory(name)
              categories.push(cat)
              prefs.pins.push(cat.id)
              save()
              choose(cat.id)
            },
            'square',
            'Создать тег',
          )
        const items = div(catalog, 'category-list')
        function render() {
          items.replaceChildren()
          let last
          for (const c of categories
            .filter((c) => normalize(c.name + ' ' + c.group).includes(normalize(q.value)))
            .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name))) {
            if (last !== c.group) {
              last = c.group
              div(items, 'eyebrow', last)
            }
            const row = div(items, 'line')
            btn(row, c.name, () => choose(c.id), 'grow' + (category === c.id ? ' active' : ''))
            const pinned = prefs.pins.includes(c.id)
            btn(
              row,
              pinned ? '★' : '☆',
              () => {
                prefs.pins = pinned ? prefs.pins.filter((id) => id !== c.id) : [...prefs.pins, c.id]
                save()
                shortcuts()
                render()
              },
              'square',
              pinned ? 'Открепить' : 'Закрепить',
            )
          }
          if (!items.children.length) div(items, 'muted', 'Теги не найдены')
        }
        q.oninput = render
        q.onkeydown = (e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            catalog.hidden = true
            list.hidden = false
            search.focus()
          }
        }
        render()
        q.focus()
      },
      'square',
      'Все теги',
    )
  }
  function accept(i) {
    const x = results[i]
    if (!x) return
    close()
    attempt(() => pick(x.id))
  }
  function paint() {
    if (!list.clientWidth) return
    cols = prefs.grid ? Math.max(1, Math.floor(list.clientWidth / 156)) : 1
    height = prefs.grid ? 84 : 54
    spacer.style.height = Math.ceil(results.length / cols) * height + 'px'
    spacer.replaceChildren()
    if (!results.length) div(spacer, 'empty', empty)
    const [start, end] = windowRange(
      results.length,
      cols,
      height,
      list.scrollTop,
      list.clientHeight,
    )
    for (let i = start; i < end; i++) {
      const x = results[i],
        row = btn(spacer, '', () => accept(i), 'result' + (i === index ? ' highlight' : ''))
      row.tabIndex = -1
      row.role = 'option'
      row.id = 'option-' + i
      row.setAttribute('aria-selected', String(x.id === selected))
      row.style.cssText =
        'top:' +
        Math.floor(i / cols) * height +
        'px;left:' +
        ((i % cols) * 100) / cols +
        '%;width:calc(' +
        100 / cols +
        '% - 5px);height:' +
        (height - 5) +
        'px'
      row.title = x.name
      if (source.kind === 'views') {
        row.draggable = true
        row.ondragstart = (e) => {
          e.dataTransfer.setData('application/x-gms-view', x.id)
          p.classList.add('dragging')
        }
        row.ondragend = () => close(false)
      }
      if (source.kind === 'node') {
        row.classList.add('node-result')
        row.draggable = true
        row.ondragstart = (e) => {
          e.dataTransfer.setData('application/x-nexus-node', x.id)
          e.dataTransfer.setData('text/plain', x.name)
          e.dataTransfer.effectAllowed = 'copy'
          requestAnimationFrame(() => p.classList.add('dragging'))
        }
        row.ondragend = () => close(false)
        avatar(row, x.appearance, true)
        const fav = prefs.stars.includes(x.id)
        const toggle = () => {
          prefs.stars = fav ? prefs.stars.filter((key) => key !== x.id) : [...prefs.stars, x.id]
          save()
          refresh()
        }
        const star = el(row, 'span', 'favorite', fav ? '★' : '☆')
        star.title = fav ? 'Из избранного' : 'В избранное'
        star.onclick = (e) => {
          e.stopPropagation()
          toggle()
        }
        context(row, toggle)
      }
      el(row, 'strong', '', (x.id === selected ? '✓ ' : '') + x.name)
      div(row, 'muted', x.detail)
    }
    if (results.length) search.setAttribute('aria-activedescendant', 'option-' + index)
    else search.removeAttribute('aria-activedescendant')
  }
  function refresh() {
    results = query(source, search.value, category).filter(
      (x) => !starred || prefs.stars.includes(x.id),
    )
    count.textContent =
      results.length +
      ' из ' +
      source.rows.length +
      (category ? ' · ' + categories.find((x) => x.id === category)?.name : '')
    toggle.textContent = prefs.grid ? '☷ Список' : '▦ Плитки'
    index = 0
    list.scrollTop = 0
    paint()
  }
  search.oninput = () => {
    catalog.hidden = true
    list.hidden = false
    refresh()
  }
  search.onkeydown = (e) => {
    if (e.ctrlKey && e.code === 'KeyD' && source.kind === 'node' && results[index]) {
      e.preventDefault()
      const id = results[index].id
      prefs.stars = prefs.stars.includes(id)
        ? prefs.stars.filter((x) => x !== id)
        : [...prefs.stars, id]
      save()
      refresh()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      accept(index)
      return
    }
    const step = { ArrowDown: cols, ArrowUp: -cols, ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (
      !step ||
      !results.length ||
      (!e.altKey && search.value && ['ArrowLeft', 'ArrowRight'].includes(e.key))
    )
      return
    e.preventDefault()
    index = Math.min(results.length - 1, Math.max(0, index + step))
    const y = Math.floor(index / cols) * height
    if (y < list.scrollTop) list.scrollTop = y
    if (y + height > list.scrollTop + list.clientHeight)
      list.scrollTop = y + height - list.clientHeight
    paint()
  }
  const observer = new ResizeObserver(paint)
  observer.observe(list)
  state.cleanup = () => observer.disconnect()
  list.onscroll = paint
  shortcuts()
  refresh()
  queueMicrotask(() => search.focus())
}
export function pickNode(store, anchor, options) {
  const { allowed = () => true } = options
  picker(
    anchor,
    { ...nodes(store, allowed), preferences: store.preferences },
    {
      title: 'Библиотека узлов',
      categories: store
        .values('tags')
        .map((t) => ({ id: '@' + t.id, name: nameOf(t), group: 'Теги' })),
      addCategory: (name) => {
        const t = tagNode(name)
        store.transact('tag.save', (tx) => tx.put('tags', t))
        return { id: '@' + t.id, name, group: 'Теги' }
      },
      ...options,
    },
  )
}
export function pickItem(store, anchor, kind, items, options) {
  picker(
    anchor,
    { ...library({ kind, projectId: store.projectId, items }), preferences: store.preferences },
    options,
  )
}
