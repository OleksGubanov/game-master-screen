import { Draft, recordAction, makeRecord, roleOf, walk, byKey } from '../core.mjs'
import { btn, div, el, attempt } from './ui.mjs'

// Viewer interactions stage only values. They never take ownership of the Editor draft.
export function policy(d, ...levels) {
  if (
    d.store.readOnly ||
    d.player ||
    (d.content === 'viewer' && d.readOnlyCard) ||
    (d.design && d.editing) ||
    (d.preview && d.editing) ||
    levels.includes('read')
  )
    return 'read'
  return levels.findLast((x) => x && x !== 'inherit') ?? 'inherit'
}
export function guardInline(d) {
  if (!d.inline) return true
  if (d.inline.draft.dirty && !confirm('Отменить несохранённое изменение в просмотре?'))
    return false
  d.inline = null
  return true
}
function begin(d, key, prepare) {
  if (!guardInline(d)) return
  const draft = new Draft(d.model)
  if (prepare) draft.change('data', () => prepare(draft.state.node))
  d.inline = { key, draft }
  d.render()
  const target = d.body.querySelector(
    '.inline-form input,.inline-form textarea,.inline-form select',
  )
  target?.focus()
  return true
}
function editProxy(d) {
  const proxy = Object.create(d)
  const { draft } = d.inline
  Object.defineProperties(proxy, {
    editing: { value: true },
    draft: { value: draft },
    model: { value: draft.state.node },
  })
  proxy.edit = (fn, lane = 'data', key) => {
    draft.change(lane, fn, key)
    if (!key) d.render()
  }
  proxy.open = (...args) => d.open(...args)
  proxy.finishReference = () => {
    d.inline = null
    d.render()
  }
  proxy.openReference = (...args) => d.openReference(...args)
  return proxy
}
function controls(d, p) {
  const bar = div(p, 'line wrap')
  const original = d.inline
  const end = (save) => {
    if (original !== d.inline) return
    if (save && original.draft.dirty) original.draft.save(d.store)
    d.inline = null
    d.render()
    const trigger = [...d.body.querySelectorAll('[data-pencil]')].find(
      (b) => b.dataset.pencil === original.key,
    )
    trigger?.focus({ preventScroll: true })
  }
  btn(bar, 'Применить', () => end(true), 'small primary')
  btn(bar, 'Отмена', () => end(false), 'small')
  p.onkeydown = (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.target.tagName === 'INPUT'))) {
      e.preventDefault()
      e.stopPropagation()
      attempt(() => end(e.key !== 'Escape'))
    }
  }
}
export function valueInteraction(d, p, f, item, mode, render) {
  if (f.unknown) return render(d, p, f, item, false)
  const key = 'field-' + (p.closest('.card')?.dataset.occurrence ?? '') + '-' + item.id + '-' + f.id
  if (d.inline?.key === key && mode !== 'read') {
    const proxy = editProxy(d),
      target = proxy.model.blocks.flatMap((b) => b.fields).find((x) => x.id === f.id)
    if (!target) return
    const form = div(p, 'inline-form')
    render(proxy, form, target, item, true)
    controls(d, form)
    return
  }
  // A selection in the displayed card can enter the same field editor
  // directly. The caret belongs to this exact occurrence, even in a mirror.
  const linkable =
    f.type === 'rich' || (f.type === 'text' && !['name', 'aliases', 'date'].includes(f.key))
  function startLink(i, a, b, point, picker, value) {
    if (
      !begin(
        d,
        key,
        value === undefined
          ? undefined
          : (n) => {
              n.blocks.flatMap((b) => b.fields).find((x) => x.id === f.id).value = value
            },
      )
    )
      return
    const area = [...d.body.querySelectorAll('.inline-form [data-rich]')].find(
      (x) => x.dataset.rich === f.id && +x.dataset.part === i,
    )
    if (!area) return
    area.focus()
    area.setSelectionRange(a, b)
    area.linkSelection(point, picker)
  }
  if (
    mode === 'always' &&
    !f.links &&
    ['boolean', 'integer', 'number', 'term', 'multi', 'text'].includes(f.type)
  ) {
    const b = d.model.blocks.find((x) => x.fields.includes(f))
    const commit = (value) =>
      d.store.dispatch('field', {
        id: d.target,
        block: b.id,
        field: f.id,
        before: f.value,
        value,
      })
    if (['term', 'multi'].includes(f.type)) {
      const temp = structuredClone(f)
      const proxy = Object.create(d)
      proxy.edit = (fn) => {
        fn()
        commit(temp.value)
      }
      render(proxy, p, temp, item, true)
      return
    }
    div(p, 'caption', f.label)
    const number = ['integer', 'number'].includes(f.type)
    if (number && item.renderer === 'meter') {
      const meter = el(p, 'meter')
      meter.min = Math.min(0, f.value)
      meter.max = Math.max(20, f.value)
      meter.value = f.value
      meter.setAttribute('aria-label', f.label)
    }
    const row = number ? div(p, 'line') : p
    if (number) btn(row, '−', () => commit(f.value - 1), 'small', 'Уменьшить · ' + f.label)
    const input = el(row, f.type === 'text' ? 'textarea' : 'input')
    if (number) btn(row, '＋', () => commit(f.value + 1), 'small', 'Увеличить · ' + f.label)
    input.setAttribute('aria-label', f.label)
    if (f.type !== 'text') input.type = f.type === 'boolean' ? 'checkbox' : 'number'
    if (input.type === 'checkbox') input.checked = f.value
    else input.value = f.value
    input.onchange = () =>
      attempt(() => {
        try {
          commit(
            input.type === 'checkbox'
              ? input.checked
              : f.type === 'text'
                ? input.value
                : input.valueAsNumber,
          )
        } catch (e) {
          d.render()
          throw e
        }
      })
    if (linkable) {
      const link = (e, picker) => {
        e.preventDefault()
        e.stopPropagation()
        startLink(0, input.selectionStart, input.selectionEnd, e, picker, input.value)
      }
      input.oncontextmenu = (e) => link(e, false)
      input.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') link(e, true)
        if (e.shiftKey && e.key === 'F10') link(e, false)
      })
    }
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && (f.type !== 'text' || e.ctrlKey)) input.blur()
      if (e.key === 'Escape') {
        input.value = f.value
        input.blur()
      }
    }
    return
  }
  render(d, p, f, item, false)
  if (mode !== 'read' && !d.store.registry.types.get(f.type).readonly) {
    if (linkable) {
      const text = p.querySelector('.prose,.value')
      if (text)
        text.addEventListener('contextmenu', (e) => {
          const selection = getSelection()
          if (!selection.rangeCount || selection.isCollapsed) return
          const r = selection.getRangeAt(0)
          const target = r.startContainer
          if (
            target !== r.endContainer ||
            target.nodeType !== Node.TEXT_NODE ||
            !text.contains(target) ||
            target.parentElement.closest('.chip')
          )
            return
          const part = Number(target.parentElement.dataset.textPart ?? 0)
          e.preventDefault()
          e.stopPropagation()
          startLink(part, r.startOffset, r.endOffset, e, false)
        })
    }
    const pen = btn(
      p.querySelector('.caption') ?? p,
      '✎',
      () => begin(d, key),
      'pencil',
      'Изменить · ' + f.label,
    )
    pen.dataset.pencil = key
  }
}

export function records(d, p, b, item, editable, mode, render, custom) {
  const visual = custom ?? b.views.find((v) => v.id === item.view) ?? b.views[0]
  const schema = new Map(b.fields.map((f) => [f.id, f]))
  const slots = [...walk(visual.root)].filter((x) => x.target)
  const journal = roleOf(b) === 'journal',
    viewer = !d.editing && mode !== 'read'
  const canEdit = viewer || editable
  const prefix = 'record-' + item.id + '-'
  const editing = viewer && d.inline?.key.startsWith(prefix)
  const working = editing ? editProxy(d) : d
  const list = editing ? working.model.blocks.find((x) => x.id === b.id).records : b.records
  const act = (action, record, index) => {
    if (viewer) d.store.dispatch('record', { id: d.target, block: b.id, action, record, index })
    else d.edit(() => recordAction(b, action, { record, index }))
  }
  if (canEdit && !editing)
    btn(
      p,
      journal ? '＋ Запись' : '＋ Строка',
      () => {
        const rec = makeRecord(b)
        if (viewer)
          begin(d, prefix + rec.id, (n) =>
            recordAction(
              n.blocks.find((x) => x.id === b.id),
              'add',
              { record: rec },
            ),
          )
        else act('add', rec)
        d.body.querySelector('[data-record="' + rec.id + '"]')?.scrollIntoView({ block: 'nearest' })
      },
      'small add',
    )
  if (!list.length) div(p, 'muted', 'Пока нет записей')
  for (const [i, rec] of list.entries()) {
    const row = div(p, 'record')
    row.dataset.record = rec.id
    const active = editing && d.inline.key === prefix + rec.id
    const bar = div(row, 'line')
    div(bar, 'muted grow', (journal ? 'Событие ' : 'Запись ') + (i + 1))
    if (canEdit && !editing) {
      if (viewer) {
        const pen = btn(
          bar,
          '✎',
          () => begin(d, prefix + rec.id),
          'pencil',
          'Изменить запись ' + (i + 1),
        )
        pen.dataset.pencil = prefix + rec.id
      }
      btn(bar, '↑', () => act('move', rec.id, i - 1), 'small', 'Раньше').disabled = i === 0
      btn(bar, '↓', () => act('move', rec.id, i + 1), 'small', 'Позже').disabled =
        i === list.length - 1
      btn(
        bar,
        'Удалить',
        () => {
          if (confirm('Удалить запись?')) act('remove', rec.id)
        },
        'small danger',
      )
    }
    const body = div(row, active ? 'inline-form' : '')
    const fields = slots.map((slot) => [slot, byKey(rec, schema.get(slot.target).key)])
    // Preserve extra fields on legacy rows outside the common schema.
    for (const f of rec.fields) if (!byKey(b, f.key)) fields.push([{ renderer: 'auto' }, f])
    for (const [slot, f] of fields) {
      if (!f || (journal && f.key === 'link' && !f.value)) continue
      const box = div(body, 'field')
      render(working, box, f, slot, editable || (active && policy(d, mode, slot.policy) !== 'read'))
    }
    if (active) controls(d, body)
  }
}
