'use strict'
// Сцена хранит подготовленные фигуры, партия — временные и открытые участки.
// Координаты всех объектов отсчитываются от исходного изображения.
const layerShapes = {
  box14: 'Рамка',
  oval14: 'Эллипс',
  polygon: 'Многоугольник',
  draw: 'От руки',
  line14: 'Линия',
  arrow: 'Стрелка',
}
const layerColors = ['#75ffe2', '#ffd166', '#ff7777', '#92baff', '#db94ff', '#ffffff']
const fogShapes = ['box14', 'oval14', 'polygon', 'draw']
let layerFocus = {},
  layerDraft = null
function readLayers(list, seen = new Set()) {
  const out = []
  for (const l of listOf(list)) {
    if (
      !safe(l?.id) ||
      seen.has(l.id) ||
      !Object.hasOwn(layerShapes, l.tool) ||
      (l.fog && !fogShapes.includes(l.tool))
    )
      continue
    const points = listOf(l.points)
    if (
      points.length > 4096 ||
      points.length < (l.tool === 'polygon' || (l.fog && l.tool === 'draw') ? 3 : 2) ||
      !points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    )
      continue
    seen.add(l.id)
    out.push({
      id: l.id,
      tool: l.tool,
      name: lineOf(l.name) || layerShapes[l.tool],
      fog: !!l.fog,
      open: l.open === true,
      key: /^[1-9]$/.test(l.key) ? String(l.key) : '',
      color: layerColors.includes(l.color) ? l.color : layerColors[0],
      points: points.map(([x, y]) => [coord(x), coord(y)]),
    })
  }
  return out
}
function recoverLayers(meta, b, q) {
  const ids = new Set()
  meta.art18 = readLayers(q.art18, ids)
  b.art18 = readLayers(b.art18, ids)
  b.eyes18 = Object.fromEntries(
    Object.entries(b.eyes18 || {}).filter(([key, val]) => ids.has(key) && typeof val === 'boolean'),
  )
}
const mapLayers = (id) => [...mapInfo(id).art18, ...s.boards[id].art18]
const openLayer = (id, l) => s.boards[id].eyes18[l.id] ?? l.open
const changeable = (id, l) => editing || s.boards[id].art18.includes(l)
const focusLayer = (id) =>
  layerFocus.run === s && layerFocus.map === id ? mapLayers(id).find((l) => l.id === layerFocus.key) : null
function layerBounds(l) {
  const x = l.points.map((p) => p[0]),
    y = l.points.map((p) => p[1])
  const a = Math.min(...x),
    b = Math.min(...y),
    w = Math.max(...x) - a,
    h = Math.max(...y) - b
  return { a, b, w, h, x: a + w / 2, y: b + h / 2 }
}
function outlinePath(l, w, h) {
  const path = new Path2D()
  const [[x, y], [u, v]] = l.points
  if (l.tool === 'box14') path.rect(x * w, y * h, (u - x) * w, (v - y) * h)
  else if (l.tool === 'oval14')
    path.ellipse(
      ((u + x) * w) / 2,
      ((v + y) * h) / 2,
      (Math.abs(u - x) * w) / 2,
      (Math.abs(v - y) * h) / 2,
      0,
      0,
      Math.PI * 2,
    )
  else {
    for (const [px, py] of l.points) path.lineTo(px * w, py * h)
    if (l.fog || l.tool === 'polygon') path.closePath()
    if (l.tool === 'arrow') {
      const a = Math.atan2((v - y) * h, (u - x) * w)
      for (const t of [a - 0.55, a + 0.55]) {
        path.moveTo(u * w, v * h)
        path.lineTo(u * w - 38 * Math.cos(t), v * h - 38 * Math.sin(t))
      }
    }
  }
  return path
}
const layerPaths = new WeakMap()
function maskPath(l) {
  if (!layerPaths.has(l.points)) layerPaths.set(l.points, outlinePath(l, 1000, 1000))
  return layerPaths.get(l.points)
}
const maskTest = document.createElement('canvas').getContext('2d')
function covered(id, x, y) {
  return mapLayers(id).some(
    (l) => l.fog && !openLayer(id, l) && maskTest.isPointInPath(maskPath(l), x * 1000, y * 1000, 'evenodd'),
  )
}
function drawLayers(ctx, id, w, h, show) {
  const focused = focusLayer(id),
    draft = !show && layerDraft?.map === id ? layerDraft : null
  const layers = mapLayers(id)
  if (draft && !draft.replace) layers.push(draft)
  ctx.save()
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const fog of [false, true])
    for (const original of layers) {
      if (original.fog !== fog) continue
      const l = draft?.replace === original.id ? draft : original
      if (l.points.length < 2) continue
      const on = openLayer(id, original)
      if (show && fog === on) continue
      const path = outlinePath(l, w, h)
      ctx.globalAlpha = show || l === draft || original === focused || on !== fog ? 1 : 0.52
      ctx.setLineDash(!show && (fog === on || l === draft) ? [16, 10] : [])
      if (fog && !on) {
        ctx.fillStyle = show ? '#080d14' : '#111728ad'
        ctx.fill(path, 'evenodd')
      }
      ctx.strokeStyle =
        show && fog ? '#080d14' : !show && original === focused ? '#fff8cc' : fog ? '#b6c9ff' : l.color
      ctx.lineWidth = show && fog ? 3 : 6
      ctx.stroke(path)
    }
  if (draft?.tool === 'polygon') {
    ctx.fillStyle = '#ffe3a1'
    ctx.globalAlpha = 1
    draft.points.forEach(([x, y], i) => {
      ctx.beginPath()
      ctx.arc(x * w, y * h, i ? 8 : 14, 0, Math.PI * 2)
      ctx.fill()
    })
  }
  ctx.restore()
}
function layerChanged(id) {
  // Статические карты в композиции обновляются даже без области эфира.
  updateStageMap(id)
  if (stage.layout16 && panelState() && !stage.paused) {
    for (const el of stage.doc.querySelectorAll('#wall16>div')) el.frame = null
    projectPlayer()
    renderWall()
  }
}
function toggleLayer(id, key) {
  const l = mapLayers(id).find((v) => v.id === key)
  if (!l) return
  s.boards[id].eyes18[l.id] = !openLayer(id, l)
  layerChanged(id)
}
function layerEye(id, l, label = false) {
  const on = openLayer(id, l)
  const hint =
    (l.fog ? (on ? 'Закрыть туманом' : 'Открыть участок') : on ? 'Скрыть рисунок' : 'Показать рисунок') +
    ' · ' +
    l.name
  return `<button type="button" class="eye18" data-zone="${l.id}" aria-pressed="${on}" aria-label="${esc(hint)}" data-tip="${esc(hint)}" onclick="toggleLayer('${id}','${l.id}')">${svg(on ? 'eye15' : 'closed15')}${label ? '<span>' + esc(l.name) + '</span>' + (l.key ? '<kbd>⇧' + l.key + '</kbd>' : '') : ''}</button>`
}
function fogButtons(id) {
  return mapLayers(id)
    .filter((l) => l.fog)
    .map((l) => layerEye(id, l, true))
    .join('')
}
function chooseLayer(id, key) {
  layerFocus = { run: s, map: id, key }
  paint()
  const l = focusLayer(id)
  if (!l) return
  // Выбор объекта не сдвигает камеру, уже передаваемую на стол.
  const area = [...document.querySelectorAll('.area[data-view=map]')].find(
    (a) => mapId(a) === id && !isCameraLive(a),
  )
  const viewport = area?.querySelector('[data-local=viewport]')
  if (!viewport) return
  const { x, y } = layerBounds(l)
  viewport.boundView.pan = true
  viewport.scrollLeft = viewport.firstElementChild.offsetWidth * x - viewport.clientWidth / 2
  viewport.scrollTop = viewport.firstElementChild.offsetHeight * y - viewport.clientHeight / 2
}
function createLayer(id, tool, points, fog, author = editing) {
  const list = author ? mapInfo(id).art18 : s.boards[id].art18
  if (tool === 'draw' && points.length > 64) {
    const step = Math.ceil(points.length / 64)
    points = points.filter((_, i) => !(i % step) || i === points.length - 1)
  }
  const shape = {
    id: uid('shape'),
    tool,
    fog,
    open: !fog && !author,
    points: points.map((p) => p.map(coord)),
    color: layerColors[0],
  }
  const { w, h } = layerBounds(shape)
  if (
    (fog && (w < 0.003 || h < 0.003)) ||
    Math.max(w, h) < 0.003 ||
    points.length < (tool === 'polygon' || (fog && tool === 'draw') ? 3 : 2)
  )
    return
  const names = new Set(mapLayers(id).map((l) => l.name)),
    kind = fog ? 'Зона' : layerShapes[tool]
  let n = 1
  while (names.has(kind + ' ' + n)) n++
  shape.name = kind + ' ' + n
  list.push(shape)
  layerFocus = { run: s, map: id, key: shape.id }
  return shape
}
function layerSettings(id, key) {
  const l = mapLayers(id).find((o) => o.id === key)
  if (!l) return
  const shared = mapInfo(id).art18.includes(l)
  if (!changeable(id, l)) return toast('Подготовлено в сцене · для изменения нажмите F2')
  const taken = new Set(
    mapLayers(id)
      .filter((o) => o !== l)
      .map((o) => o.key),
  )
  modal(
    'edit18',
    l.name,
    `<form class="layerForm18">
 <small>${shared ? 'Сцена · для всех партий' : 'Только эта партия'} · ${layerShapes[l.tool]}</small>
 <label>Название<input name="label18" required maxlength="90" value="${esc(l.name)}"></label>
 ${
   l.fog
     ? `<label>Клавиша зоны<select name="hot"><option value="">Без клавиши</option>${A(9)
         .map(
           (i) =>
             `<option value="${i + 1}" ${l.key == i + 1 ? 'selected' : ''} ${taken.has(String(i + 1)) ? 'disabled' : ''}>Shift + ${i + 1}</option>`,
         )
         .join('')}</select></label>`
     : '<div class="swatches18">' +
       layerColors
         .map(
           (c) =>
             `<label style="background:${c}"><input type="radio" name="tone" aria-label="${c}" value="${c}" ${c === l.color ? 'checked' : ''}></label>`,
         )
         .join('') +
       '</div>'
 }
 ${shared ? `<label class="toggle"><input name="initial" type="checkbox" ${l.open ? 'checked' : ''}>${l.fog ? 'Участок открыт' : 'Рисунок виден'} в новой партии</label>` : ''}
 <div class="bar"><button type="button" class="danger">Удалить</button><button type="button" name="dup">Копия</button><span class="push"></span><button class="primary">Сохранить</button></div>
 </form>`,
  )
  const dialog = $('edit18'),
    f = dialog.querySelector('form'),
    run = s
  f.querySelector('.danger').onclick = async () => {
    if (!(await ask('Удалить объект «' + l.name + '»?')) || s !== run) return
    const a = shared ? mapInfo(id).art18 : s.boards[id].art18
    if (a.includes(l)) a.splice(a.indexOf(l), 1)
    delete s.boards[id].eyes18[l.id]
    dialog.close()
    layerChanged(id)
  }
  f.elements.dup.onclick = () => {
    const copy = createLayer(id, l.tool, shiftPath(l.points, 0.035, 0.035), l.fog, shared)
    if (copy) {
      copy.name = l.name + ' · копия'
      copy.color = l.color
      copy.open = false
    }
    dialog.close()
    layerChanged(id)
  }
  f.onsubmit = (e) => {
    e.preventDefault()
    if (!f.label18.value.trim()) return f.label18.focus()
    l.name = f.label18.value.trim()
    if (l.fog) l.key = f.hot.value
    else l.color = f.tone.value
    if (shared) l.open = f.initial.checked
    dialog.close()
    layerChanged(id)
  }
  f.label18.select()
}
function mountTree18(panel) {
  const input = panel.querySelector('.objectTree18 input')
  if (!input || input.dataset.ready) return
  input.dataset.ready = '1'
  input.value = panel.treeSearch || ''
  input.addEventListener('input', () => (panel.treeSearch = input.value))
  if (input.value) search18(input)
}
function tree18() {
  const id = mapId(),
    layers = mapLayers(id),
    rows = tokenRows(id),
    focus = focusLayer(id)
  function section(title, items, render) {
    return `<details open><summary>${title}<small>${items.length}</small></summary>${items.map(render).join('') || '<small>Пока пусто</small>'}</details>`
  }
  const layer = (
    l,
  ) => `<div class="branch18 ${l === focus ? 'chosen' : ''}" data-find="${esc(l.name)}" oncontextmenu="event.preventDefault();layerSettings('${id}','${l.id}')">
 <button class="name18" onclick="chooseLayer('${id}','${l === focus ? '' : l.id}')">${svg(l.fog ? 'fog18' : 'pen')}<span>${esc(l.name)}</span></button>
 ${l.key ? '<kbd>⇧' + l.key + '</kbd>' : ''}
 ${iconBtn(changeable(id, l) ? 'pen' : 'lock', 'Свойства · ' + l.name, `layerSettings('${id}','${l.id}')`)}${layerEye(id, l)}</div>`
  const token = (
    r,
  ) => `<div class="branch18" data-find="${esc(r.name + ' ' + r.tags.join(' '))}" oncontextmenu="ctx7(event,tokenMenu(event,'${id}','${r.key}'))">
 <button class="name18" onclick="focusToken13('${id}','${r.key}')">${svg(r.actor ? 'people' : 'marker')}<span>${esc(r.name)}</span></button>
 ${covered(id, r.x, r.y) ? '<span data-tip="Под туманом">' + svg('fog18') + '</span>' : ''}
 ${iconBtn('dots', 'Действия · ' + r.name, `ctx7(event,tokenMenu(event,'${id}','${r.key}'))`)}${visibilityEye(id, r.key)}</div>`
  return `<div class="objectTree18"><input type="search" placeholder="Найти объект или тег" oninput="search18(this)">
 <small>${esc(d.m[id].name)} · глаз показывает видимость игрокам</small>
 ${section(
   'Туман войны',
   layers.filter((l) => l.fog),
   layer,
 )}
 ${section(
   'Рисунки',
   layers.filter((l) => !l.fog),
   layer,
 )}
 ${section(
   'Фигуры',
   rows.filter((r) => r.actor),
   token,
 )}
 ${section(
   'Точки и переходы',
   rows.filter((r) => !r.actor),
   token,
 )}</div>`
}
function search18(el) {
  const tree = el.parentElement,
    q = el.value.trim().toLowerCase()
  for (const group of tree.querySelectorAll('details')) {
    for (const row of group.querySelectorAll('[data-find]'))
      row.hidden = !row.dataset.find.toLowerCase().includes(q)
    group.hidden = !!q && !group.querySelector('[data-find]:not([hidden])')
    if (q) group.open = true
  }
}
function openLayers18() {
  const id = mapId()
  const area = [...document.querySelectorAll('.area[data-view=layers]')].find((a) => mapId(a) === id)
  if (area) return area.querySelector('input')?.focus()
  if (id === s.map) return openView('layers')
  peek = { type: 'layers', id: 'quick_layers', pins: [] }
  s.links[peek.id] = reference('map', id)
  paint()
}
function shiftPath(points, dx, dy) {
  const { a, b, w, h } = layerBounds({ points })
  dx = clamp(dx, -a, 1 - a - w)
  dy = clamp(dy, -b, 1 - b - h)
  return points.map(([x, y]) => [x + dx, y + dy])
}
function layerTool(tool) {
  return tool?.startsWith('fog:') || tool === 'arrow' || tool === 'polygon'
}
function layerMenu18(e) {
  const uid = pane.dataset.uid
  dockPopup(
    e,
    [
      ...fogShapes.map((k) => [
        layerShapes[k],
        () => {
          mapTools[uid] = 'fog:' + k
          paint()
        },
        k === 'polygon' ? 'fog18' : k,
      ]),
    ],
    'Закрыть участок туманом',
  )
}
function layerOverlay(id, tool, area) {
  const current = focusLayer(id)
  const at = ([x, y]) => `style="left:${x * 100}%;top:${y * 100}%"`
  if (tool !== 'cursor') return ''
  let html = ''
  for (const l of mapLayers(id)) {
    if (!l.fog || l === current) continue
    const { x, y, b } = layerBounds(l)
    html += `<span class="fogEye18" ${at([x, (b + y) / 2])}>${layerEye(id, l)}</span>`
  }
  if (current && changeable(id, current)) {
    const p = current.points
    for (const [i, v] of p.entries()) {
      html += `<i class="node18" data-vertex="${i}" ${at(v)} title="Переместить узел"></i>`
      if (
        !['draw', 'polygon'].includes(current.tool) ||
        (!current.fog && current.tool === 'draw' && i === p.length - 1)
      )
        continue
      const q = p[(i + 1) % p.length]
      if (Math.hypot(v[0] - q[0], v[1] - q[1]) > 0.08)
        html += `<button class="plus18" aria-label="Добавить вершину" data-insert="${i}" ${at([(v[0] + q[0]) / 2, (v[1] + q[1]) / 2])}>+</button>`
    }
  }
  return html
}
function layerBar(id, tool) {
  const current = focusLayer(id)
  if (layerTool(tool)) {
    const shape = tool.split(':').at(-1)
    return `<div class="layerBar18"><b>${tool.startsWith('fog:') ? 'Туман' : 'Рисунок'} · ${layerShapes[shape]}</b><small>${editing ? 'Сцена' : 'Партия'}</small>
  ${shape === 'polygon' ? btn('Замкнуть', 'finishPolygon18()', 'tiny') : '<span>Протяните контур</span>'}
  ${iconBtn('x', 'Отмена', 'endTool18(pane)')}</div>`
  }
  if (!current || tool !== 'cursor') return ''
  return `<div class="layerBar18">${layerEye(id, current, true)}
 <small>${changeable(id, current) ? 'Тяните узлы или контур' : 'Правка · F2'}</small>
 ${iconBtn('pen', 'Свойства объекта', `layerSettings('${id}','${current.id}')`)}${iconBtn('x', 'Снять выбор', `chooseLayer('${id}','')`)}</div>`
}
function endTool18(area) {
  layerDraft = null
  mapTools[area.dataset.uid] = 'cursor'
  paint()
}
function finishPolygon18() {
  const q = layerDraft
  if (!q || q.points.length < 3) return toast('Отметьте минимум три вершины')
  if (!createLayer(q.map, q.tool, q.points, q.fog)) return toast('Слишком узкий участок')
  layerDraft = null
  mapTools[q.area] = 'cursor'
  layerChanged(q.map)
}
function layerGesture(e, area, tool) {
  const id = mapId(area),
    root = e.currentTarget,
    cv = root.querySelector('canvas'),
    box = cv.getBoundingClientRect()
  const toPoint = (ev) => [
    coord((ev.clientX - box.left) / box.width),
    coord((ev.clientY - box.top) / box.height),
  ]
  const point = toPoint(e),
    idx = e.target.dataset.vertex,
    insert = e.target.dataset.insert
  const l = focusLayer(id),
    fog = tool.startsWith('fog:'),
    shape = tool.split(':').at(-1)
  if (tool === 'cursor' && e.target.closest('.fogEye18')) {
    e.stopPropagation()
    return true
  }
  const creating = layerTool(tool)
  if (!creating && (tool !== 'cursor' || !l || !changeable(id, l))) return false
  if (!creating && idx == null && insert == null) {
    if (e.target.closest('[data-pin]')) return false
    const path = maskPath(l),
      x = point[0] * 1000,
      y = point[1] * 1000
    maskTest.lineWidth = 20
    if (!(l.fog && maskTest.isPointInPath(path, x, y, 'evenodd')) && !maskTest.isPointInStroke(path, x, y))
      return false
  }
  e.preventDefault()
  e.stopPropagation()
  if (insert != null) {
    const a = l.points,
      b = a[(+insert + 1) % a.length]
    l.points = a.slice()
    l.points.splice(
      +insert + 1,
      0,
      b.map((v, i) => (v + a[insert][i]) / 2),
    )
    layerChanged(id)
    return true
  }
  const draft = {
    area: area.dataset.uid,
    map: id,
    tool: shape,
    points: [point],
    fog,
    color: layerColors[0],
    open: !fog,
  }
  if (shape === 'polygon') {
    const q = layerDraft
    if (q?.tool === 'polygon' && q.area === draft.area && q.map === id && q.fog === fog) {
      const [x, y] = q.points[0]
      if (
        q.points.length >= 3 &&
        Math.hypot((x - point[0]) * box.width, (y - point[1]) * box.height) < 14
      ) {
        finishPolygon18()
        return true
      }
      if (q.points.length < 4096) q.points.push(point)
    } else layerDraft = draft
    drawGM()
    return true
  }
  layerDraft = creating ? draft : { ...l, replace: l.id, map: id, area: area.dataset.uid }
  const q = layerDraft
  root.setPointerCapture(e.pointerId)
  const move = (v) => {
    const p = toPoint(v)
    if (!creating) {
      q.points =
        idx == null
          ? shiftPath(l.points, p[0] - point[0], p[1] - point[1])
          : l.points.map((v, i) => (i === +idx ? p : v))
    } else if (shape === 'draw') {
      const last = q.points.at(-1)
      if (
        q.points.length < 4096 &&
        Math.hypot((last[0] - p[0]) * box.width, (last[1] - p[1]) * box.height) > 3
      )
        q.points.push(p)
    } else q.points = [point, p]
    if (!creating)
      for (const node of root.querySelectorAll('.node18')) {
        const [x, y] = q.points[+node.dataset.vertex]
        node.style.left = x * 100 + '%'
        node.style.top = y * 100 + '%'
      }
    drawGM()
  }
  function done(v) {
    root.onpointermove = root.onpointerup = root.onlostpointercapture = cancelResize = null
    if (v) move(v)
    layerDraft = null
    if (!v) {
      if (!creating)
        for (const node of root.querySelectorAll('.node18')) {
          const [x, y] = l.points[+node.dataset.vertex]
          node.style.left = x * 100 + '%'
          node.style.top = y * 100 + '%'
        }
      drawGM()
      return
    }
    if (creating) {
      if (!createLayer(id, shape, q.points, fog)) {
        drawGM()
        return
      }
      mapTools[draft.area] = 'cursor'
    } else {
      const { w, h } = layerBounds(q)
      if (!q.fog || (w > 0.003 && h > 0.003)) l.points = q.points
    }
    layerChanged(id)
  }
  root.onpointermove = move
  root.onpointerup = done
  root.onlostpointercapture = cancelResize = () => done(null)
  return true
}
window.addEventListener(
  'contextmenu',
  (e) => {
    if (!e.target.matches('.node18')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    const id = mapId(e.target.closest('.area')),
      l = focusLayer(id)
    if (!l || !['polygon', 'draw'].includes(l.tool) || !changeable(id, l)) return
    const pts = l.points.filter((_, i) => i !== +e.target.dataset.vertex)
    if (pts.length >= (l.fog || l.tool === 'polygon' ? 3 : 2)) {
      l.points = pts
      layerChanged(id)
    }
  },
  true,
)
window.addEventListener(
  'keydown',
  (e) => {
    if (
      !d ||
      ed ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing ||
      e.repeat ||
      drag ||
      cancelResize ||
      document.querySelector('dialog[open]') ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return
    if (e.shiftKey && /^Digit[1-9]$/.test(e.code)) {
      const id = padTarget(),
        matches = mapLayers(id).filter((l) => l.fog && l.key === e.code.at(-1))
      if (matches.length !== 1) return
      e.preventDefault()
      e.stopImmediatePropagation()
      toggleLayer(id, matches[0].id)
      return
    }
    if (layerDraft?.tool !== 'polygon' || !['Enter', 'Backspace', 'Escape'].includes(e.key)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.key === 'Enter') return finishPolygon18()
    if (e.key === 'Backspace') {
      layerDraft.points.pop()
      if (!layerDraft.points.length) layerDraft = null
      drawGM()
      return
    }
    mapTools[layerDraft.area] = 'cursor'
    layerDraft = null
    paint()
  },
  true,
)
