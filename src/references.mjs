import { referenceHost, nameOf, byKey, identity, reference, uid, node } from '../core.mjs'
import { el, div, btn, menu, context, notice } from './ui.mjs'
import { pickNode } from './picker.mjs'
export const payload = 'application/x-nexus-node'
export function resolve(d, id) {
  const staged = d.editing && d.draft.state.extra.find(([t, x]) => t === 'nodes' && x.id === id)
  if (staged) return staged[1]
  return d.store.resolve(id, d.allowed)
}
function plain(d, r) {
  const n = resolve(d, r.target)
  return n
    ? r.label || nameOf(n)
    : d.store.get('nodes', r.target)
      ? 'Нет доступа'
      : r.fallback + ' · недоступно'
}

function normalize(parts) {
  const out = ['']
  for (const p of parts)
    if (typeof p === 'string') out[out.length - 1] += p
    else out.push(p, '')
  return out
}
export function linkAt(d, anchor, replace, name = '', selected) {
  pickNode(d.store, anchor, {
    selected,
    allowed: d.allowed,
    pick: (id) => d.edit(() => replace(reference(d.store.resolve(id, d.allowed)))),
    create: (query, category) =>
      ask(anchor, 'Создать связанный узел', name || query, (title) => {
        const n = node(title, category || d.model.category)
        d.edit(() => {
          d.draft.state.extra.push(['nodes', n])
          replace(reference(n))
        })
      }),
  })
}
export function chip(d, p, r, field, index, editable) {
  const n = resolve(d, r.target)
  const a = el(p, 'span', 'chip' + (n ? '' : ' missing'), (r.icon && n ? '⌘ ' : '') + plain(d, r))
  a.tabIndex = 0
  a.role = 'button'
  a.draggable = !!n
  const open = (dock = d, view = r.view) => {
    if (!n || !d.store.get('nodes', n.id)) return notice('Сохраните узел или проверьте доступ')
    dock.open(n.id, view, 'viewer')
  }
  a.onclick = (e) => {
    e.stopPropagation()
    open()
  }
  a.onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      open()
    }
  }
  a.ondragstart = (e) => {
    if (n) {
      e.dataTransfer.setData(payload, n.id)
      e.dataTransfer.setData('text/plain', plain(d, r))
    }
  }
  let timer, tip
  function hide() {
    clearTimeout(timer)
    tip?.remove()
  }
  a.onpointerenter = () => {
    if (!n) return
    timer = setTimeout(() => {
      if (!a.isConnected) return
      tip = div(document.body, 'tip')
      el(tip, 'strong', '', nameOf(n))
      div(tip, 'muted', byKey(identity(n), 'summary').value.slice(0, 180) || n.blocks.length + ' блоков')
      const box = a.getBoundingClientRect()
      tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left)) + 'px'
      tip.style.top = Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, box.bottom + 7)) + 'px'
    }, 450)
  }
  a.onpointerleave = a.onblur = hide
  a.addEventListener('pointerdown', hide)
  const rich = field.type === 'rich'
  const replace = (value) => {
    if (rich) {
      field.value.splice(index, 1, ...(value ? [value] : []))
      field.value = normalize(field.value)
    } else field.value = value
  }
  context(a, (point) => {
    hide()
    menu(
      a,
      [
        n && ['Открыть', () => open()],
        n && ['Открыть в соседнем доке', () => open(d.other)],
        n && [
          'Открыть в виде…',
          () =>
            menu(
              a,
              n.views.map((v) => [v.name, () => open(d, v.id)]),
            ),
        ],
        n &&
          editable && [
            'Вид по умолчанию…',
            () =>
              menu(
                a,
                n.views.map((v) => [v.name, () => d.edit(() => (r.view = v.id))]),
              ),
          ],
        n && [
          'Копировать ссылку',
          () => {
            d.app.clipboard = structuredClone(r)
            navigator.clipboard?.writeText('nexus://node/' + n.id).catch(() => {})
            notice('Ссылка скопирована')
          },
        ],
        editable && [
          'Подпись…',
          () => {
            const v = prompt('Пустая строка возвращает имя узла', r.label)
            if (v !== null) d.edit(() => (r.label = v))
          },
        ],
        editable && [
          r.icon ? 'Скрыть значок' : 'Показать значок',
          () => d.edit(() => (r.icon = !r.icon)),
        ],
        editable && [
          'Заменить цель…',
          () =>
            linkAt(
              d,
              a,
              (next) =>
                replace({
                  ...r,
                  target: next.target,
                  fallback: next.fallback,
                  view: resolve(d, next.target)?.views.some((v) => v.id === r.view) ? r.view : '',
                }),
              '',
              r.target,
            ),
        ],
        editable && [
          'Дублировать ссылку',
          () =>
            d.edit(() => {
              const next = { ...r, id: uid() }
              if (rich) {
                field.value.splice(index + 1, 0, ' ', next)
                field.value = normalize(field.value)
              } else {
                field.type = 'rich'
                field.value = ['', r, ' ', next, '']
              }
            }),
        ],
        editable && [
          'Превратить в текст',
          () =>
            d.edit(() => {
              if (!rich) {
                field.type = 'rich'
                field.value = [plain(d, r)]
              } else replace(plain(d, r))
            }),
        ],
        editable && ['Удалить ссылку', () => d.edit(() => replace(null)), 'danger'],
      ],
      point,
    )
  })
  return a
}
export function richText(d, p, f, editable) {
  const line = div(p, 'prose')
  const parts = normalize(f.value)
  if (!editable) {
    for (const [i, x] of parts.entries())
      if (typeof x === 'string') line.append(document.createTextNode(x))
      else chip(d, line, x, f, i, false)
    return
  }
  const replace = (i, a, b, r) => {
    const v = parts[i]
    parts.splice(i, 1, v.slice(0, a), r, v.slice(b))
    f.value = normalize(parts)
  }
  for (const [i, x] of parts.entries()) {
    if (typeof x !== 'string') {
      // Normalize imported runs lazily on the first edit.
      chip(d, line, x, f, f.value.indexOf(x), true)
      continue
    }
    const area = el(line, 'span', 'run', x)
    area.contentEditable = 'plaintext-only'
    area.role = 'textbox'
    area.setAttribute('aria-label', f.label)
    area.oninput = () =>
      d.edit(
        () => {
          parts[i] = area.innerText
          f.value = parts.slice()
        },
        'data',
        area,
      )
    function selection() {
      const s = getSelection()
      if (!s.rangeCount || !area.contains(s.anchorNode) || !area.contains(s.focusNode))
        return [x.length, x.length]
      const range = s.getRangeAt(0),
        prefix = range.cloneRange()
      prefix.selectNodeContents(area)
      prefix.setEnd(range.startContainer, range.startOffset)
      const start = prefix.toString().length
      return [start, start + range.toString().length]
    }
    context(area, (point) => {
      const [a, b] = selection(),
        name = parts[i].slice(a, b)
      const host = referenceHost({
        getSelection: () => ({ a, b, name }),
        replaceSelectionWithReference: (range, r) => replace(i, range.a, range.b, r),
        openTarget: (id) => d.open(id, undefined, 'viewer'),
        showContextMenu: (items) => menu(area, items, point),
        transact: (fn) => d.edit(fn),
      })
      host.showContextMenu([
        ['Связать с узлом…', () => linkAt(d, area, (r) => replace(i, a, b, r), name)],
        name.trim() && [
          'Создать узел из выделения',
          () =>
            host.link((range) => {
              const n = node(range.name.trim(), d.model.category)
              d.draft.state.extra.push(['nodes', n])
              return reference(n)
            }),
        ],
        d.app.clipboard && [
          'Вставить ссылку',
          () => d.edit(() => replace(i, a, b, { ...d.app.clipboard, id: uid() })),
        ],
      ])
    })
  }
  const actions = div(p, 'line')
  btn(
    actions,
    '＋ Ссылка',
    (_, b) =>
      linkAt(d, b, (r) => {
        f.value = normalize([...f.value, r])
      }),
    'small',
  )
  dropTarget(d, line, (r) => {
    f.value = normalize([...f.value, r])
  })
}
export function dropTarget(d, p, fn) {
  p.ondragover = (e) => {
    if (e.dataTransfer.types.includes(payload)) e.preventDefault()
  }
  p.ondrop = (e) => {
    const n = resolve(d, e.dataTransfer.getData(payload))
    if (n) {
      e.preventDefault()
      d.edit(() => fn(reference(n)))
    }
  }
}
