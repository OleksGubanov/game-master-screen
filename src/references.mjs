import { appearance, avatar } from './identity.mjs'
import {
  textParts,
  writeTextParts,
  referenceHost,
  directTags,
  nameOf,
  byKey,
  identity,
  reference,
  uid,
  node,
} from '../core.mjs'
import { el, div, btn, menu, context, notice, ask, close, attempt } from './ui.mjs'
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

const isText = (p) => typeof p === 'string' || p.kind === 'text'
const textOf = (p) => (typeof p === 'string' ? p : p.text)
const run = (text, marks = []) => (marks.length ? { kind: 'text', text, marks } : text)
export function normalize(parts) {
  const out = []
  for (const p of parts) {
    if (!isText(p)) {
      if (!out.length || !isText(out.at(-1))) out.push('')
      out.push(p)
      continue
    }
    const last = out.at(-1)
    if (typeof last === 'string' && typeof p === 'string') out[out.length - 1] += p
    else if (textOf(p) || !out.length || !isText(last)) out.push(p)
  }
  if (!out.length || !isText(out.at(-1))) out.push('')
  return out
}
export function linkAt(d, anchor, replace, name = '', selected) {
  pickNode(d.store, anchor, {
    selected,
    allowed: d.allowed,
    pick: (id) => d.edit(() => replace(reference(d.store.resolve(id, d.allowed)))),
    create: (query, tagId) =>
      ask(anchor, 'Создать связанный узел', name || query, (title) => {
        const n = node(title)
        if (tagId) directTags(n).push(tagId)
        d.edit(() => {
          d.draft.state.extra.push(['nodes', n])
          replace(reference(n))
        })
      }),
  })
}
export function chip(d, p, r, field, index, editable) {
  const n = resolve(d, r.target)
  const a = el(p, 'span', 'chip' + (n ? '' : ' missing'))
  if (r.icon && n) avatar(a, r.symbol ? { icon: r.symbol } : appearance(n), true)
  a.append(document.createTextNode(plain(d, r)))
  a.tabIndex = 0
  a.role = 'button'
  a.draggable = !!n
  const open = (dock = d, view = r.view) => {
    if (!n) return notice('Цель недоступна')
    if (!d.store.get('nodes', n.id)) {
      if (!d.editing || !d.draft?.dirty) return notice('Сохраните узел или проверьте доступ')
      if (!confirm('Сохранить черновик вместе с новым узлом «' + nameOf(n) + '» и перейти к нему?'))
        return
      if (d.inline) {
        d.draft.save(d.store)
        d.finishReference?.()
      } else d.save()
    }
    if (!dock.store.resolve(n.id, dock.allowed)) return notice('Цель недоступна в этом доке')
    // Use the target's own primary card on an unconfigured reference. Never
    // carry over an unrelated source sheet or assign a sheet to the target.
    const visual = n.views.find((v) => v.id === view) ?? n.views[0]
    if (dock.openReference) dock.openReference(n.id, visual?.id)
    else dock.open(n.id, visual?.id, 'viewer')
  }
  a.onclick = (e) => {
    e.stopPropagation()
    attempt(() => open())
  }
  a.onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      e.stopPropagation()
      attempt(() => open())
    }
  }
  a.addEventListener('copy', (e) => {
    if (!n) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', 'nexus://node/' + n.id)
    d.app.clipboard = structuredClone(r)
  })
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
      div(
        tip,
        'muted',
        byKey(identity(n), 'summary').value.slice(0, 180) || n.blocks.length + ' блоков',
      )
      const box = a.getBoundingClientRect()
      tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left)) + 'px'
      tip.style.top =
        Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, box.bottom + 7)) + 'px'
    }, 450)
  }
  a.onpointerleave = a.onblur = hide
  a.addEventListener('pointerdown', hide)
  const rich = field.type === 'rich'
  const convertible =
    rich ||
    !d.model.blocks.some(
      (b) =>
        (b.records || d.store.get('definitions', b.defId)) &&
        (b.fields.includes(field) || b.records?.some((row) => row.fields.includes(field))),
    )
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
        ['Переход'],
        n && ['Открыть', () => open()],
        ...(n
          ? d.peers.map((peer) => [
              d.peers.length === 1
                ? 'Открыть в соседнем доке'
                : 'Открыть · ' + (peer.caption ?? peer.id),
              () => open(peer),
            ])
          : []),
        n && [
          'Открыть в виде…',
          () =>
            menu(
              a,
              n.views.map((v) => [v.name, () => open(d, v.id)]),
            ),
        ],
        editable && ['Оформление'],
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
            if (v !== null) d.edit(() => replace({ ...r, label: v }))
          },
        ],
        editable && [
          r.icon ? 'Скрыть значок' : 'Показать значок',
          () => d.edit(() => (r.icon = !r.icon)),
        ],
        editable && [
          'Свой значок…',
          () => {
            const symbol = prompt('Значок этой ссылки', r.symbol || '')
            if (symbol !== null)
              d.edit(() => {
                r.icon = true
                r.symbol = symbol.slice(0, 12)
              })
          },
        ],
        editable && ['Цель и вхождение'],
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
        editable &&
          convertible && [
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
        editable &&
          convertible && [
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
// Native inputs keep composition, selection and clipboard under browser control.
// A field is a sequence of text runs and atomic, stable reference occurrences.
const formatting = [
  ['bold', 'Ж', 'Полужирный'],
  ['italic', 'К', 'Курсив'],
  ['underline', 'Ч', 'Подчеркнуть'],
  ['strike', 'З', 'Зачеркнуть'],
]
export function richText(d, p, field, editable, caption) {
  // Use the same occurrence editor for rich fields and annotated strings.
  // Keep plain values and shared definition types intact, including records.
  const plainField = field.type === 'text'
  let strings = plainField ? textParts(field) : null
  const f = plainField
    ? {
        id: field.id,
        type: 'rich',
        label: field.label,
        get value() {
          return strings
        },
        set value(parts) {
          strings = parts
          writeTextParts(field, parts)
        },
      }
    : field
  const bare = plainField && !field.links
  const line = div(p, bare ? 'plain-input' : 'prose')
  const parts = normalize(f.value)
  const runs = []
  let caret = { i: 0, a: 0, b: 0 }
  const remember = (i, area) => {
    caret = { i, a: area.selectionStart, b: area.selectionEnd }
  }
  const focus = (i, offset) => {
    queueMicrotask(() => {
      const area = [...d.body.querySelectorAll('[data-rich]')].find(
        (x) => x.dataset.rich === f.id && +x.dataset.part === i,
      )
      if (area) {
        area.focus({ preventScroll: true })
        area.setSelectionRange(offset, offset)
      }
    })
  }
  function replace(range, insert) {
    const { i, a, b } = range
    const part = parts[i],
      txt = textOf(part)
    const after = run(txt.slice(b), part.marks)
    const source = parts.slice()
    source.splice(i, 1, run(txt.slice(0, a), part.marks), insert, after)
    f.value = normalize(source)
    if (insert.kind === 'node') {
      focus(f.value.indexOf(insert) + 1, 0)
      return
    }
    let remaining =
      parts.slice(0, i).reduce((n, x) => n + (isText(x) ? textOf(x).length : 1), 0) + b
    for (const [idx, x] of f.value.entries()) {
      if (isText(x) && remaining <= textOf(x).length) {
        focus(idx, remaining)
        break
      }
      remaining -= isText(x) ? textOf(x).length : 1
    }
  }
  function insertReference(range, n) {
    if (n) d.edit(() => replace(range, reference(n)))
  }
  function format(mark) {
    const { i, a, b } = caret
    if (a === b) return notice('Выделите текст для форматирования')
    const part = parts[i],
      marks = part.marks ?? []
    const next = marks.includes(mark) ? marks.filter((m) => m !== mark) : [...marks, mark]
    d.edit(() => replace(caret, run(textOf(part).slice(a, b), next)))
  }
  const tray = editable && !plainField ? div(p, 'tray line wrap') : null
  const connect = (anchor, range) => {
    const label = textOf(parts[range.i]).slice(range.a, range.b)
    linkAt(
      d,
      anchor,
      (r) => {
        if (label && label !== r.fallback) r.label = label
        replace(range, r)
      },
      label,
    )
  }
  function actions(area, range, point) {
    const name = textOf(parts[range.i]).slice(range.a, range.b)
    const host = referenceHost({
      getSelection: () => range,
      replaceSelectionWithReference: replace,
      openTarget: (id) => d.open(id, undefined, 'viewer'),
      showContextMenu: (items) => menu(area, items, point),
      transact: (fn) => d.edit(fn),
    })
    host.showContextMenu([
      ['Связать с узлом…', () => connect(area, range)],
      name.trim() && [
        'Создать узел из выделения',
        () =>
          host.link(() => {
            const n = node(name.trim())
            d.draft.state.extra.push(['nodes', n])
            return reference(n)
          }),
      ],
      d.app.clipboard &&
        resolve(d, d.app.clipboard.target) && [
          'Вставить ссылку',
          () => d.edit(() => replace(range, { ...d.app.clipboard, id: uid() })),
        ],
      ...(plainField ? [] : formatting.map(([key, _, name]) => [name, () => format(key)])),
      name && ['Копировать текст', () => navigator.clipboard.writeText(name)],
      name && [
        'Вырезать текст',
        async () => {
          await navigator.clipboard.writeText(name)
          if (area.isConnected) d.edit(() => replace(range, ''))
        },
      ],
    ])
  }
  for (const [i, x] of parts.entries()) {
    if (!isText(x)) {
      chip(d, line, x, f, f.value.indexOf(x), editable)
      continue
    }
    const marks = (x.marks ?? []).join(' ')
    if (!editable) {
      el(line, 'span', marks, textOf(x)).dataset.textPart = i
      continue
    }
    const area = el(line, 'textarea', bare ? '' : 'run ' + marks)
    if (bare) {
      area.dataset.field = f.id
      area.placeholder = f.label
    } else area.rows = 1
    area.value = textOf(x)
    area.setAttribute('aria-label', f.label)
    area.dataset.rich = f.id
    area.dataset.part = i
    runs.push(area)
    for (const event of ['focus', 'click', 'keyup', 'select', 'blur'])
      area.addEventListener(event, () => remember(i, area))
    area.oninput = () => {
      remember(i, area)
      d.edit(
        () => {
          parts[i] = run(area.value, x.marks)
          f.value = parts.slice()
        },
        'data',
        area,
      )
    }
    area.linkSelection = (point, picker = false) => {
      remember(i, area)
      if (picker) connect(area, { ...caret })
      else actions(area, { ...caret }, point)
    }
    area.oncontextmenu = (e) => {
      e.stopPropagation()
      e.preventDefault()
      area.linkSelection(e)
    }
    area.onkeydown = (e) => {
      remember(i, area)
      if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') {
        e.stopPropagation()
        e.preventDefault()
        actions(area, { ...caret })
        return
      }
      if (e.ctrlKey || e.metaKey) {
        const key = { KeyB: 'bold', KeyI: 'italic', KeyU: 'underline' }[e.code]
        if (key && !plainField) {
          e.preventDefault()
          format(key)
        }
        if (e.code === 'KeyK') {
          e.preventDefault()
          const range = { ...caret }
          e.stopPropagation()
          connect(area, range)
        }
      }
      if (
        e.key === 'ArrowRight' &&
        area.selectionStart === area.value.length &&
        area.nextElementSibling
      ) {
        e.preventDefault()
        area.nextElementSibling.focus()
      }
      if (e.key === 'ArrowLeft' && !area.selectionEnd && area.previousElementSibling) {
        e.preventDefault()
        area.previousElementSibling.focus()
      }
    }
    area.onpaste = (e) => {
      const target = e.clipboardData.getData('text/plain').match(/^nexus:\/\/node\/([\w-]+)$/)?.[1]
      if (!target) return
      e.preventDefault()
      remember(i, area)
      const n = resolve(d, target)
      if (n)
        d.edit(() =>
          replace(
            caret,
            reference(
              n,
              d.app.clipboard?.target === target ? { ...d.app.clipboard, id: uid() } : {},
            ),
          ),
        )
      else notice('Цель ссылки недоступна')
    }
  }
  if (!editable) return
  line.ondragover = (e) => {
    if (e.dataTransfer.types.includes(payload)) e.preventDefault()
  }
  line.ondrop = (e) => {
    const n = resolve(d, e.dataTransfer.getData(payload))
    if (!n) return
    e.preventDefault()
    e.stopPropagation()
    close(false)
    if (runs.includes(e.target)) remember(+e.target.dataset.part, e.target)
    insertReference(caret, n)
  }
  const insertButton = (bar) => {
    const b = btn(
      bar,
      'Ссылка',
      (_, a) => {
        const range = { ...caret }
        const selected = range.a !== range.b
        if (selected) actions(runs.find((x) => +x.dataset.part === range.i) ?? a, range)
        else connect(a, range)
      },
      'small link-tool',
      'Связать · ' + f.label,
    )
    b.title = 'Связать с узлом · Ctrl+K'
    b.onmousedown = (e) => e.preventDefault()
  }
  if (plainField) {
    insertButton(caption ?? p)
    return
  }
  const bar = div(p, 'format line wrap')
  p.insertBefore(bar, line)
  for (const [key, glyph, label] of formatting) {
    const b = btn(bar, glyph, () => format(key), 'small ' + key, label)
    b.onmousedown = (e) => e.preventDefault()
  }
  btn(
    bar,
    'Ссылка',
    (_, a) => {
      const range = { ...caret }
      if (range.a !== range.b) actions(a, range)
      else connect(a, range)
    },
    'small',
    'Выбрать ссылку из библиотеки',
  )
  const rememberCurrent = () => {
    const x = document.activeElement
    if (runs.includes(x)) remember(+x.dataset.part, x)
  }
  const seen = new Set()
  for (const r of parts.filter((x) => x.kind === 'node')) {
    const n = resolve(d, r.target)
    if (!n || seen.has(n.id)) continue
    seen.add(n.id)
    const a = btn(tray, '', () => insertReference(caret, n), 'chip small')
    avatar(a, appearance(n), true)
    a.append(document.createTextNode(nameOf(n)))
    a.draggable = true
    a.onmousedown = (e) => {
      if (e.button === 0) rememberCurrent()
    }
    a.ondragstart = (e) => {
      e.dataTransfer.setData(payload, n.id)
      e.dataTransfer.setData('text/plain', nameOf(n))
    }
  }
  tray.hidden = !seen.size
}
