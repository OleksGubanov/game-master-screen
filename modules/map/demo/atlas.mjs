// Deterministic teaching map. No fetched resources or campaign data.
import { canvas } from '../src/render.mjs'
import { project, state, create, addResource, adjustResource, openStore } from '../src/world.mjs'
import { addMap, party, gateAt, edit } from '../src/space.mjs'
export function atlas(cave = false) {
  const b = canvas(1920, 1200),
    g = b.getContext('2d')
  g.scale(2, 2)
  let seed = cave ? 73 : 723
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const tau = Math.PI * 2
  function oval(x, y, w, h, color, a = 0) {
    g.beginPath()
    g.ellipse(x, y, w, h, a, 0, tau)
    g.fillStyle = color
    g.fill()
  }
  function line(points, color, width, closed = false) {
    g.beginPath()
    for (const [x, y] of points) g.lineTo(x, y)
    if (closed) g.closePath()
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  function stone(x, y, w, h, c) {
    g.fillStyle = '#151e21'
    g.fillRect(x - 1, y - 1, w + 2, h + 3)
    g.fillStyle = c
    g.fillRect(x, y, w, h)
    g.fillStyle = '#ffebbe55'
    g.fillRect(x, y, w, 1.5)
    g.fillRect(x, y, 1, h)
    g.fillStyle = '#131a2040'
    g.fillRect(x, y + h - 2, w, 2)
    for (let i = 0; i < 3; i++) oval(x + rand() * w, y + rand() * h, 1.8, 0.9, '#150d0a33')
  }
  const slate = ['#716d61', '#827f6e', '#847f6a', '#676558', '#817764', '#746e5f']
  function wall(x, y, w, h) {
    g.fillStyle = '#11182088'
    g.fillRect(x - 3, y + 4, w + 9, h + 8)
    const n = Math.round(w / 15),
      k = Math.round(h / 15)
    for (let j = 0; j < k; j++)
      for (let i = 0; i < n; i++)
        stone(x + (i * w) / n, y + (j * h) / k, w / n - 1.5, h / k - 1.5, pick(slate))
  }
  function paving(x, y, w, h) {
    g.save()
    g.beginPath()
    g.rect(x, y, w, h)
    g.clip()
    g.fillStyle = '#454742'
    g.fillRect(x, y, w, h)
    for (let j = 0; j <= h; j += 16)
      for (let i = j % 32 ? -12 : 0; i < w; i += 24) {
        g.fillStyle = pick(['#666458', '#696b5f', '#646156', '#6d6e5e', '#747366'])
        g.fillRect(x + i, y + j, 23, 15)
        g.fillStyle = '#ffffee10'
        g.fillRect(x + i, y + j, 22, 1)
      }
    g.restore()
  }
  function tree(x, y, r) {
    oval(x + 3, y + 6, r * 1.08, r, '#0b161bbd')
    const group = pick([
      ['#132f29', '#214635', '#356044', '#54764c', '#85935b'],
      ['#132c2d', '#224638', '#315544', '#426c4f', '#66875b'],
      ['#233929', '#344e32', '#586a39', '#757e43', '#a89951'],
    ])
    for (let j = 0; j < 5; j++) {
      g.beginPath()
      for (let i = 0; i < 23; i++) {
        const a = (i * tau) / 23 + j,
          l = r * (1 - j * 0.18) * (0.7 + 0.38 * rand())
        g.lineTo(x + Math.sin(a) * l - j * 0.65, y + Math.cos(a) * l - j)
      }
      g.closePath()
      g.fillStyle = group[j]
      g.fill()
      g.strokeStyle = '#071f2277'
      g.lineWidth = 0.7
      g.stroke()
    }
  }
  function rock(x, y, r) {
    oval(x + 2, y + 4, r * 1.1, r * 0.9, '#151c20ba')
    for (let i = 0; i < 3; i++)
      oval(
        x - i * r * 0.13,
        y - i * r * 0.11,
        r * (1 - i * 0.21),
        r * (0.79 - i * 0.15),
        ['#323b3c', '#555957', '#757364'][i],
        -0.6,
      )
  }
  g.fillStyle = cave ? '#3d4140' : '#556344'
  g.fillRect(0, 0, 960, 600)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 960,
      y = rand() * 600,
      r = rand() * 55
    oval(
      x,
      y,
      r,
      r * 0.7,
      pick(cave ? ['#14131f22', '#79706122'] : ['#152e2850', '#87905832', '#c0b47329']),
      rand() * 6,
    )
  }
  const path = [
    [365, 625],
    [361, 552],
    [397, 490],
    [420, 410],
    [460, 308],
    [603, 261],
    [827, 284],
    [970, 213],
  ]
  if (!cave) {
    for (const [width, c] of [
      [75, '#9e884243'],
      [56, '#ab8a534a'],
      [42, '#ba996880'],
      [26, '#c2a36d70'],
    ])
      line(path, c, width)
  }
  const river = (y) => 746 + 34 * Math.sin(y / 57) + 18 * Math.sin(y / 95 + 0.4)
  const route = Array.from({ length: 135 }, (_, j) => [river(j * 5 - 20), j * 5 - 20])
  for (const [width, c] of [
    [123, '#363d3299'],
    [99, '#887a58'],
    [87, '#1e3837'],
    [80, '#397a74'],
    [66, '#296361'],
    [44, '#235458'],
    [28, '#214b52'],
  ])
    line(route, c, width)
  for (let i = 0; i < 2000; i++) {
    const y = rand() * 600,
      dx = rand() * 88 - 44,
      x = river(y) + dx
    if (Math.abs(dx) > 38 && rand() < 0.25) rock(x, y, rand() * 8 + 2)
    else
      line(
        [
          [x, y],
          [x + river(y + 5) - river(y), y + 5],
        ],
        pick(['#ccedd749', '#72ceb241', '#122b3440']),
        rand() * 1.5,
      )
  }
  for (let i = 0; i < 15; i++)
    stone(645 + i * 9, 241 + Math.sin(i) * 2, 8, 61, pick(['#80563c', '#916845', '#9b7654']))
  for (const y of [242, 299]) {
    line(
      [
        [645, y],
        [778, y],
      ],
      '#462f23',
      6,
    )
    line(
      [
        [645, y - 1],
        [778, y - 1],
      ],
      '#bd9460',
      2,
    )
  }
  paving(251, 119, 344, 298)
  paving(142, 232, 120, 138)
  paving(362, 72, 132, 127)
  for (const [x, y, w, h] of [
    [236, 103, 125, 18],
    [496, 103, 116, 18],
    [350, 55, 160, 18],
    [349, 72, 18, 96],
    [492, 72, 18, 78],
    [238, 117, 18, 118],
    [237, 369, 18, 66],
    [128, 216, 125, 18],
    [127, 231, 18, 140],
    [127, 368, 134, 18],
    [254, 415, 120, 20],
    [469, 415, 145, 20],
    [594, 310, 18, 108],
    [594, 119, 18, 115],
    [243, 215, 75, 18],
    [325, 162, 72, 18],
    [458, 163, 58, 18],
    [492, 118, 18, 63],
    [310, 233, 16, 56],
    [315, 328, 16, 91],
    [326, 330, 62, 16],
    [466, 330, 55, 16],
    [518, 330, 15, 90],
    [519, 215, 85, 15],
  ])
    wall(x, y, w, h)
  for (let j = 0; j < 7; j++) stone(382, 417 + j * 6, 80, 5, pick(slate))
  const cx = 423,
    cy = 260
  for (const [r, c] of [
    [62, '#2f3633'],
    [59, '#a79872'],
    [56, '#444639'],
    [51, '#8a806b'],
    [48, '#525a50'],
    [36, '#44483f'],
    [33, '#84785c'],
    [31, '#414c45'],
  ])
    oval(cx, cy, r, r, c)
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16
    line(
      [33, 54].map((r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]),
      '#222923',
      2,
    )
    if (j % 2 === 0)
      line(
        [8, 29, 8].map((r, i) => [
          cx + Math.cos(a + (i - 1) * 0.5) * r,
          cy + Math.sin(a + (i - 1) * 0.5) * r,
        ]),
        '#c7b282',
        1,
      )
  }
  for (const x of [346, 499])
    for (const y of [202, 300]) {
      wall(x - 12, y - 12, 24, 24)
      oval(x, y, 11, 11, '#242826')
      oval(x - 1, y - 2, 10, 10, '#a19b7f')
      oval(x, y, 7, 7, '#766d5b')
    }
  for (let i = 0; i < 3800; i++) {
    const x = rand() * 960,
      y = rand() * 600
    if (Math.abs(x - river(y)) < 47) continue
    if (rand() < 0.05) rock(x, y, 2 + rand() * 5)
    else
      oval(
        x,
        y,
        rand() * 3,
        rand() * 1.5,
        pick(['#282b2844', '#d1b98344', '#ccd78d55', '#5c804661']),
        rand() * 6,
      )
  }
  const trees = []
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 996 - 18,
      y = rand() * 644 - 22
    if (
      (y > 42 && y < 452 && x > 211 && x < 630) ||
      (x > 103 && x < 245 && y > 186 && y < 413) ||
      (x > 300 && x < 466 && y > 418) ||
      Math.abs(x - river(y)) < 58 ||
      (x > 550 && Math.abs(y - 265 + (x - 820) * 0.2) < 65)
    )
      continue
    if (rand() > 0.35 || x < 70 || y < 40 || y > 545) trees.push([x, y, 8 + rand() * 21])
  }
  for (const p of trees.sort((a, b) => a[1] - b[1])) (cave ? rock : tree)(...p)
  for (const [x, y] of [
    [374, 423],
    [464, 424],
    [600, 227],
    [600, 313],
    [356, 151],
    [501, 148],
    [148, 235],
    [148, 361],
  ]) {
    const grad = g.createRadialGradient(x, y, 1, x, y, 34)
    grad.addColorStop(0, '#fff6a5')
    grad.addColorStop(0.12, '#ffb632c9')
    grad.addColorStop(1, '#ff7b0000')
    oval(x, y, 34, 34, grad)
  }
  const shade = g.createRadialGradient(460, 290, 155, 460, 290, 566)
  shade.addColorStop(0, '#08121500')
  shade.addColorStop(1, '#041018ab')
  g.fillStyle = shade
  g.fillRect(0, 0, 960, 600)
  const frame = g.getImageData(0, 0, 1920, 1200)
  for (let i = 0; i < frame.data.length; i += 4) {
    const n = (rand() - 0.5) * 23
    for (let k = 0; k < 3; k++) frame.data[i + k] += n
  }
  g.putImageData(frame, 0, 0)
  return b.toDataURL('image/webp', 0.92)
}
export function example() {
  const files = { keep: atlas(), grotto: atlas(true) }
  const s = project('Старая крепость', 'keep'),
    a = Object.keys(state(s).maps)[0]
  const b = addMap(s, 'Каменные своды', 'grotto', 0.625)
  const heroes = [
    ['Мира', 16, 15, '#74edcc'],
    ['Эйнар', 19.5, 16.2, '#82bbff'],
    ['Страж', 22, 10, '#ffac73'],
    ['Тайник', 8.2, 12.5, '#c89dff'],
  ]
  const ids = heroes.map(([name, x, y]) => create(s, a, { x, y }, name))
  const power = addResource(s, ids.slice(0, 3), 'Стойкость', 12)
  adjustResource(s, ids[0], power, -3)
  party(s, ids.slice(0, 2), 'Северный отряд')
  edit(s, a, 'setup', (m, w) => {
    m.public = true
    m.gates.push(gateAt(m, w.maps[b], { x: 17.6, y: 4.6 }, 'Спуск'))
    w.maps[b].gates.push(gateAt(w.maps[b], m, { x: 17.6, y: 4.6 }, 'Во двор'))
    w.styles.basic.fields = [power + '/hp']
    ids.forEach((id, i) => {
      Object.assign(m.tokens[id], {
        public: i < 3,
        locked: i === 3,
        fields: ['identification/name'],
        override: { color: heroes[i][3], frame: i === 3 ? 'diamond' : 'circle', pulse: i === 0 ? 1 : 0 },
      })
    })
  })
  return { store: openStore(s.snapshot()), files, workspace: { contexts: {}, cards: {} } }
}
