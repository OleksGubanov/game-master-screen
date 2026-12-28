import { openActions } from './context-actions.mjs'
import { pick, lampAt } from './picking.mjs'
import { address, object, create, uid, ensure } from './world.mjs'
import { zoom, snap, move, edit, gateAt, distance } from './space.mjs'
import { attempt, ask } from './ui.mjs'

export function bind(d) {
  const c = d.canvas,
    v = d.v
  let drag
  const point = (e) => {
    const box = c.getBoundingClientRect()
    return d.transform().world({ x: e.clientX - box.left, y: e.clientY - box.top })
  }
  function release() {
    if (d.drag) d.host.source.motion?.(drag.m, null)
    drag = null
    d.gesturing = false
    d.dragLight = null
    d.drag = null
    d.stroke = null
    d.movingLamp = null
    d.draw()
  }
  d.cancel = () => {
    release()
    d.measure = null
    d.tool('select')
  }
  c.onwheel = (e) => {
    e.preventDefault()
    if (e.altKey && ['height', 'cover', 'reveal', 'brush'].includes(v.tool)) {
      const factor = Math.exp(-Math.sign(e.deltaY) * 0.15)
      if (v.tool === 'brush') v.inkDiameter = Math.max(0.05, Math.min(8, v.inkDiameter * factor))
      else v.brush = Math.max(0.05, Math.min(100, v.brush * factor))
      d.syncDiameter?.()
      d.brushPoint = point(e)
      d.draw()
      d.save()
      return
    }
    const k = Math.exp(-Math.sign(e.deltaY) * 0.16)
    d.setCamera(zoom(d.cam, point(e), k))
  }
  c.oncontextmenu = (e) => {
    e.preventDefault()
    if (!drag) attempt(() => openActions(d, { x: e.clientX, y: e.clientY }, point(e)))
  }
  c.ondblclick = (e) => {
    if (v.tool !== 'select') return
    const hit = pick(d, point(e), d.transform())
    if (hit?.type === 'token') attempt(() => d.host.card(hit.item.id))
  }
  c.onpointerdown = (e) =>
    attempt(async () => {
      if (drag || e.button > 1) return
      const p = point(e),
        m = d.map,
        t = d.transform()
      const tool = e.button === 1 ? 'hand' : v.tool
      if (
        tool !== 'hand' &&
        tool !== 'select' &&
        (p.x < m.x || p.x > m.x + m.width || p.y < m.y || p.y > m.y + m.width * m.ratio)
      )
        return
      c.focus()
      c.setPointerCapture(e.pointerId)
      const begin = (type) => {
        d.gesturing = true
        drag = {
          type,
          m,
          p,
          screen: [e.clientX, e.clientY],
          cam: { ...d.cam },
          pointer: e.pointerId,
          k: t.k,
        }
      }
      if (tool === 'hand') return begin('pan')
      if (tool === 'point') return d.point(p)
      if (tool === 'select') {
        const selected = m.marks.find(
          (a) => a.id === d.mark && ['line', 'rect', 'ellipse'].includes(a.kind),
        )
        const handleHit =
          selected &&
          m.layers.some((l) => l.id === selected.layer && l.show) &&
          selected.points.some((q) => distance(q, p) * t.k <= 9)
        const target = handleHit ? { type: 'mark', item: selected } : pick(d, p, t)
        if (target?.type === 'token') {
          const hit = target.item
          const ids = new Set(v.selection)
          if (e.shiftKey && ids.has(hit.id)) ids.delete(hit.id)
          else if (e.shiftKey || ids.has(hit.id)) ids.add(hit.id)
          else {
            ids.clear()
            ids.add(hit.id)
          }
          v.selection = [...ids]
          d.mark = null
          if (ids.has(hit.id) && !hit.locked) {
            begin('token')
            drag.ids = [hit.id, ...v.selection.filter((i) => i !== hit.id)]
            drag.expected = drag.ids.map((id) => address(object(d.s, id)))
          }
          d.refresh()
          return
        }
        if (target?.type === 'mark') {
          const mark = target.item
          const handle =
            d.mark === mark.id && ['line', 'rect', 'ellipse'].includes(mark.kind)
              ? mark.points.findIndex((q) => distance(q, p) * t.k <= 9)
              : -1
          d.mark = mark.id
          v.selection = []
          v.layer = mark.layer
          v.section = 'draw'
          if (m.layers.find((l) => l.id === mark.layer)?.locked) return d.refresh()
          begin('annotation')
          drag.mark = mark
          drag.handle = handle
          d.refresh()
          return
        }
        const gate = target?.type === 'gate' && target.item
        if (gate) {
          d.gate = gate.id
          v.section = 'travel'
          d.show = true
          d.refresh()
          return
        }
        if (!e.shiftKey) v.selection = []
        d.mark = null
        begin('pan')
        d.refresh()
        return
      }
      if (tool === 'measure') {
        d.measure = [p, p]
        begin('measure')
        return
      }
      if (['new', 'place'].includes(tool)) {
        const to = snap(m.grid, p)
        if (tool === 'new') v.selection = [create(d.s, m.id, to)]
        else {
          const id = d.existing
          const old = address(object(d.s, id))
          if (
            old &&
            old.zone !== m.zone &&
            !confirm('Перенести объект из текущего места в эту зону?')
          )
            return
          move(d.s, m.id, [id], to, { confirmed: true, place: true })
          v.selection = [id]
        }
        v.section = 'objects'
        d.show = !d.compact
        d.tool('select')
        return
      }
      if (tool === 'gate') {
        const to = d.w.maps[d.destination]
        ensure(to, 'Выберите карту назначения')
        const gate = gateAt(m, to, p)
        d.gate = gate.id
        edit(d.s, m.id, 'gate', (map) => map.gates.push(gate))
        d.tool('select')
        return
      }
      if (tool === 'los') {
        edit(d.s, m.id, 'sight', (map) => (map.fog.los = { height: 1.7, range: 12, ...p }))
        d.tool('select')
        return
      }
      if (tool === 'lamp') {
        const target = lampAt(d, p, t.k)
        if (target) {
          d.selectedLamp = target.lamp.id
          begin(target.type)
          drag.lamp = target.lamp
          d.refresh()
          return
        }
        d.addLamp(p)
        return
      }
      if (['brush', 'rect', 'ellipse', 'line', 'text'].includes(tool))
        ensure(
          m.layers.some((layer) => layer.id === v.layer && layer.show && !layer.locked),
          'Выберите видимый и разблокированный слой',
        )
      if (tool === 'text') {
        const layer = v.layer
        const text = v.note?.trim() || (await ask('Текст заметки'))
        if (!text) return
        ensure(d.map === m && !d.disposed, 'Карта уже изменилась')
        if (text) {
          const a = {
            id: uid(),
            points: [p],
            layer,
            kind: tool,
            text,
            color: v.ink,
            public: false,
          }
          d.mark = a.id
          edit(d.s, m.id, 'draw', (map) => map.marks.push(a))
        }
        return
      }
      if (['brush', 'rect', 'ellipse', 'line', 'reveal', 'cover', 'height'].includes(tool)) {
        begin('stroke')
        const fog = ['reveal', 'cover'].includes(tool)
        const kind = fog ? 'brush' : tool === 'height' ? v.form : tool
        const ink = tool === 'brush'
        if (ink && e.pointerType === 'pen') p.pressure = e.pressure
        d.stroke = {
          kind,
          ...(fog && !m.fog.los ? { fog: tool } : {}),
          points: [p, p],
          ...(ink ? { diameter: v.inkDiameter } : {}),
          color: fog ? (tool === 'cover' ? '#505b80' : '#7ef0cb') : v.ink,
          radius: fog || tool === 'height' ? v.brush : 0,
        }
        d.draw()
      }
    })
  c.onpointermove = (e) => {
    const p = point(e)
    d.cursor.textContent = p.x.toFixed(1) + ' · ' + p.y.toFixed(1) + ' м'
    d.brushPoint = p
    if (!drag || drag.pointer !== e.pointerId) {
      if (['height', 'cover', 'reveal', 'brush'].includes(v.tool)) d.requestDraw()
      return
    }
    const dx = (e.clientX - drag.screen[0]) / drag.k,
      dy = (e.clientY - drag.screen[1]) / drag.k
    drag.moved ||= Math.hypot(dx, dy) * drag.k > 3
    if (!drag.moved) return
    if (drag.type === 'pan') d.setCamera({ ...drag.cam, x: drag.cam.x - dx, y: drag.cam.y - dy })
    else if (drag.type === 'lamp' || drag.type === 'range') {
      const lamp = drag.lamp
      d.movingLamp =
        drag.type === 'lamp'
          ? { ...lamp, x: lamp.x + dx, y: lamp.y + dy }
          : { ...lamp, range: Math.max(0.1, Math.min(1e5, distance(lamp, p))) }
      if (performance.now() - (drag.lastLight || 0) > 80) {
        const light = v.draft?.light || d.zone.light
        d.dragLight = {
          ...light,
          lamps: light.lamps.map((l) => (l.id === lamp.id ? d.movingLamp : l)),
        }
        drag.lastLight = performance.now()
      }
    } else if (drag.type === 'token') {
      const a = drag.expected[0],
        q = snap(drag.m.grid, { x: a.x + dx, y: a.y + dy })
      d.drag = { ids: drag.ids, dx: q.x - a.x, dy: q.y - a.y, q }
      if (!drag.lastFrame || performance.now() - drag.lastFrame > 50) {
        drag.lastFrame = performance.now()
        d.host.source.motion?.(drag.m, d.drag)
      }
    } else if (drag.type === 'annotation') {
      d.stroke = {
        ...drag.mark,
        points: drag.mark.points.map((a, i) =>
          drag.handle >= 0 && i !== drag.handle ? a : { ...a, x: a.x + dx, y: a.y + dy },
        ),
      }
    } else if (drag.type === 'measure') d.measure = [drag.p, p]
    else if (drag.type === 'stroke') {
      if (d.stroke.diameter && e.pointerType === 'pen' && e.pressure > 0) p.pressure = e.pressure
      const ps = d.stroke.points
      if (d.stroke.kind === 'brush' && ps.length < 30000 && distance(ps.at(-1), p) * drag.k >= 2)
        ps.push(p)
      else ps[ps.length - 1] = p
    }
    d.requestDraw()
  }
  c.onpointerup = (e) =>
    attempt(() => {
      if (!drag || drag.pointer !== e.pointerId) return
      c.onpointermove(e)
      const { m, type, mark, ids, expected } = drag,
        stroke = d.stroke
      try {
        if (['lamp', 'range'].includes(type) && d.movingLamp && d.map.id === m.id) {
          const { id, x, y, range } = d.movingLamp
          d.dragLight = null
          d.editLamp((q) => {
            const l = q.light.lamps.find((l) => l.id === id)
            Object.assign(l, { x, y, range })
            if (type === 'lamp') delete l.owner
          })
        }
        if (type === 'token' && d.drag) move(d.s, m.id, ids, d.drag.q, { expected })
        if (type === 'annotation' && stroke)
          edit(
            d.s,
            m.id,
            'moveMark',
            (map) => (map.marks.find((a) => a.id === mark.id).points = stroke.points),
            m,
          )
        if (type === 'stroke') {
          const { points, kind, radius } = stroke
          if (kind !== 'brush' && !drag.moved) return
          if (v.tool === 'height')
            d.preview((q) =>
              q.terrain.edits.push({ points, kind, radius, value: v.height, mode: v.mode }),
            )
          else if (['reveal', 'cover'].includes(v.tool))
            edit(
              d.s,
              m.id,
              'fog',
              (map) => map.fog.strokes.push({ points, kind, radius, cover: v.tool === 'cover' }),
              m,
            )
          else {
            const a = {
              id: uid(),
              layer: v.layer,
              kind,
              points,
              color: v.ink,
              public: false,
              text: '',
            }
            if (stroke.diameter) a.diameter = stroke.diameter
            d.mark = a.id
            edit(d.s, m.id, 'draw', (map) => map.marks.push(a), m)
          }
        }
      } finally {
        release()
      }
    })
  c.onpointerleave = () => {
    d.brushPoint = null
    d.draw()
  }
  c.onpointercancel = release
  c.onlostpointercapture = () => {
    if (drag) release()
  }
  c.onkeydown = (e) => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault()
      const p = v.selection.length ? address(object(d.s, v.selection[0])) : d.brushPoint || d.cam
      const screen = d.transform().screen(p),
        rect = c.getBoundingClientRect()
      openActions(d, { x: rect.left + screen.x, y: rect.top + screen.y }, p)
    }
    if (e.key === 'Escape') {
      e.stopPropagation()
      d.cancel()
    }
    if (e.key === 'Delete' && d.mark) attempt(() => d.removeMark())
  }
}
