import { nameOf } from '../core.mjs'
import { btn, context, div, menu, toolButton } from './ui.mjs'
import { zoom, panViewport } from './chrome.mjs'

// Rank the visible subset of the DAG. A parent outside a pack must not
// suppress its children. Each tag has one vertex even with several parents.
function layers(items, edges) {
  const incoming = new Map(items.map((t) => [t, 0]))
  const children = new Map(items.map((t) => [t, []]))
  const attached = new Set()
  for (const [from, to, kind] of edges) {
    attached.add(from)
    attached.add(to)
    if (kind !== 'parents') continue
    children.get(to).push(from)
    incoming.set(from, incoming.get(from) + 1)
  }
  const result = []
  let row = items.filter((t) => attached.has(t) && incoming.get(t) === 0)
  while (row.length) {
    result.push(row)
    const next = []
    for (const t of row)
      for (const child of children.get(t)) {
        incoming.set(child, incoming.get(child) - 1)
        if (!incoming.get(child)) next.push(child)
      }
    row = next
  }
  const isolated = items.filter((t) => !attached.has(t))
  const width = Math.max(3, Math.ceil(Math.sqrt(isolated.length)))
  for (let i = 0; i < isolated.length; i += width) result.push(isolated.slice(i, i + width))
  return result
}

export function tagGraph(host, foot, options) {
  const { items, selected, local, change, edit, show, choose, cache, remember } = options
  const box = div(host, 'graph-wrap')
  const viewport = div(box, 'graph')
  const graph = div(viewport, 'network')
  const vertices = new Map()
  const visible = new Map(items.map((t) => [t.id, t]))
  const edges = []
  for (const t of items)
    for (const kind of ['parents', 'related'])
      for (const id of t[kind]) {
        const dest = visible.get(id)
        if (!dest || (local && t !== selected && dest !== selected)) continue
        edges.push([t, dest, kind])
      }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  graph.prepend(svg)
  function vertex(group, t) {
    const b = btn(group, nameOf(t), () => show(t), t === selected ? 'active' : 'small')
    b.setAttribute('aria-pressed', String(t === selected))
    b.dataset.tag = t.id
    b.style.setProperty('--tag-color', t.color)
    b.title = nameOf(t)
    vertices.set(t, b)
    context(b, (e) =>
      menu(
        b,
        [
          [nameOf(t)],
          t !== selected && ['Выбрать', () => show(t)],
          ['Изменить тег', () => edit(t)],
          ['Добавить родителя', () => choose(b, 'parents', null, t)],
          ['Добавить ассоциацию', () => choose(b, 'related', null, t)],
          t !== selected &&
            !selected.parents.includes(t.id) && [
              'Сделать родителем выбранного тега',
              () => change(selected, 'parents', null, t.id),
            ],
        ],
        e,
      ),
    )
  }
  if (local) {
    const parents = items.filter((x) => selected.parents.includes(x.id))
    const kids = items.filter((x) => x.parents.includes(selected.id))
    const assoc = items.filter((x) => x !== selected && !parents.includes(x) && !kids.includes(x))
    for (const [name, group] of [
      ['ancestors', parents],
      ['selected-tag', [selected]],
      ['descendants', kids],
      ['related', assoc],
    ]) {
      if (!group.length) continue
      const band = div(graph, name)
      for (const t of group) vertex(band, t)
    }
    // A pair can carry both inheritance and an association.
    for (const [source, dest, kind] of edges)
      if (kind === 'related') {
        vertices.get(source === selected ? dest : source).parentElement.classList.add('related')
      }
    if (!edges.length) {
      const hint = div(graph, 'neighbors')
      div(hint, 'muted', 'Связей пока нет')
      btn(hint, 'Связать с тегом', (_, anchor) => options.relation(anchor), 'small')
    }
  } else {
    for (const layer of layers(items, edges)) {
      if (
        layer[0] !== undefined &&
        !edges.some(([x, y]) => x === layer[0] || y === layer[0]) &&
        !graph.querySelector('.island-label')
      )
        div(graph, 'island-label', 'Вне связей этой области')
      const row = div(graph, 'tag-rank')
      for (const t of layer) vertex(row, t)
    }
  }
  const main = vertices.get(selected)
  if (!local) graph.classList.add('scope-network')
  function connections() {
    const paths = document.createDocumentFragment()
    const bounds = new Map()
    for (const [tag, b] of vertices) {
      bounds.set(tag, {
        x: b.offsetLeft + b.offsetWidth / 2,
        top: b.offsetTop,
        bottom: b.offsetTop + b.offsetHeight,
      })
    }
    for (const [source, dest, kind] of edges) {
      const assoc = kind === 'related'
      const a = bounds.get(source),
        b = bounds.get(dest)
      const x1 = a.x,
        x2 = b.x,
        start = a.top,
        end = b.bottom
      const middle = (start + end) / 2
      const path = document.createElementNS(svg.namespaceURI, 'path')
      let route
      if (assoc) {
        const same = Math.abs(a.top - b.top) < 10
        if (same)
          route =
            'M' +
            x1 +
            ' ' +
            a.top +
            ' Q' +
            (x1 + x2) / 2 +
            ' ' +
            (a.top - 44) +
            ' ' +
            x2 +
            ' ' +
            b.top
        else {
          const first = a.top < b.top ? a : b
          const last = a.top < b.top ? b : a
          const rail = Math.min(first.x, last.x) - 28
          route =
            'M' +
            first.x +
            ' ' +
            first.bottom +
            ' C' +
            rail +
            ' ' +
            (first.bottom + 19) +
            ' ' +
            (rail - 16) +
            ' ' +
            (last.top - 19) +
            ' ' +
            last.x +
            ' ' +
            last.top
        }
      } else
        route =
          'M' +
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
          ' m-4 6 l4 -6 4 6'
      path.setAttribute('d', route)
      path.setAttribute('class', assoc ? 'edge assoc' : 'edge')
      const hit = path.cloneNode()
      hit.setAttribute('class', 'edge-hit')
      hit.setAttribute('tabindex', '0')
      hit.setAttribute('role', 'button')
      const label = nameOf(source) + (assoc ? ' ↔ ' : ' → ') + nameOf(dest)
      hit.setAttribute('aria-label', label)
      const actions = (e) => {
        for (const old of svg.querySelectorAll('.highlight')) old.classList.remove('highlight')
        path.classList.add('highlight')
        const anchor = vertices.get(source)
        menu(
          anchor,
          [
            [label],
            ['Изменить связь…', () => choose(anchor, kind, dest.id, source)],
            ['Убрать связь', () => change(source, kind, dest.id, null), 'danger'],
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
        if (['Enter', ' '].includes(e.key) || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault()
          e.stopPropagation()
          actions()
        }
      }
      paths.append(hit, path)
    }
    svg.replaceChildren(paths)
  }
  const observer = new ResizeObserver(connections)
  observer.observe(graph)
  panViewport(viewport, (x, y) => viewport.scrollBy(-x, -y))
  const fit = () =>
    Math.min(
      1,
      viewport.clientWidth / graph.offsetWidth,
      viewport.clientHeight / graph.offsetHeight,
    )
  const previous = cache.camera?.id === selected.id ? cache.camera : null
  const camera = zoom(
    foot,
    graph,
    cache.scale ?? 1,
    (x) => {
      cache.scale = x
      remember()
    },
    { viewport, fit },
  )
  function center() {
    const scale = cache.scale ?? 1
    viewport.scrollLeft = main
      ? (main.offsetLeft + main.offsetWidth / 2) * scale - viewport.clientWidth / 2
      : 0
    viewport.scrollTop = main
      ? (main.offsetTop + main.offsetHeight / 2) * scale - viewport.clientHeight / 2
      : 0
  }
  const fitButton = toolButton(foot, 'expand', 'Вписать граф', () => {
    camera.set(fit())
    center()
  })
  fitButton.title = 'Вписать весь граф'
  foot.insertBefore(fitButton, camera.wrap)
  const initial = requestAnimationFrame(() => {
    if (!viewport.isConnected || !viewport.offsetWidth) return
    if (previous) {
      viewport.scrollLeft = previous.x
      viewport.scrollTop = previous.y
    } else {
      if (!local && cache.scale === 1) camera.set(fit())
      center()
    }
    viewport.onscroll = () => {
      cache.camera = { id: selected.id, x: viewport.scrollLeft, y: viewport.scrollTop }
      remember()
    }
  })
  return () => {
    observer.disconnect()
    cancelAnimationFrame(initial)
  }
}
