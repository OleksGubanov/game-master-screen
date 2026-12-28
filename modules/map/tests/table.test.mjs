import test from 'node:test'
import assert from 'node:assert/strict'
import { project, state, tokens, create, deleteObject } from '../src/world.mjs'
import { pack, unpack } from '../src/archive.mjs'
import { edit, move, updateTokens, contain, addMap } from '../src/space.mjs'
import { raster, sources, illumination, fogCells } from '../src/terrain.mjs'
import { publicLight, mapAccess, accessReduced } from '../src/presentation.mjs'
import { pick } from '../src/picking.mjs'

function fixture() {
  const s = project(),
    key = Object.keys(state(s).maps)[0],
    m = () => state(s).maps[key]
  const ids = ['Эйла', 'Свидетель'].map((name) => create(s, key, { x: 8, y: 9 }, name))
  const [hero] = ids
  updateTokens(s, key, ids, (t, map) => {
    map.public = t.public = true
  })
  edit(s, key, 'lamp', (map, w) => {
    const l = w.zones[map.zone].light
    l.enabled = true
    l.lamps = [
      {
        id: 'candle',
        color: '#fedc85',
        x: 8,
        y: 9,
        owner: hero,
        height: 2,
        range: 8,
        strength: 2,
        softness: 0.5,
        marker: true,
      },
    ]
  })
  return { s, key, m, hero, ids }
}
test('04.09–10 05.04–05 05.12 Grid and token appearance round-trip and picking follows the stack', () => {
  const { s, key, m, ids, hero } = fixture()
  const hit = (at) => pick({ s, map: m() }, at, { k: 20 })?.item.id
  assert.equal(hit({ x: 8, y: 9 }), ids[1])
  edit(s, key, 'style', (map) => {
    Object.assign(map.grid, { color: '#362542', alpha: 0.41, public: true })
    Object.assign(map.tokens[hero].override, { order: 3, scale: 2, rotation: 45, frame: 'square' })
  })
  assert.equal(hit({ x: 8, y: 9 }), hero)
  assert.equal(hit({ x: 10, y: 9 }), hero)
  assert.equal(hit({ x: 9.5, y: 10.5 }), undefined)
  const { store: other } = unpack(JSON.parse(JSON.stringify(pack(s))))
  assert.deepEqual(state(other).maps[key].grid, m().grid)
  const t = tokens(other, state(other).maps[key], true).at(-1)
  assert.deepEqual([t.rotation, t.scale, t.name, t.id], [45, 2, '', undefined])
  s.undo()
  assert.equal(hit({ x: 8, y: 9 }), ids[1])
  const bad = pack(s)
  bad.world.nodes['gms-map-project'].workspace.maps[key].grid.alpha = 2
  assert.throws(() => unpack(bad))
})
test('07.03 07.10–12 A lamp tracks a visible token only, cannot locate a concealed or absent owner', () => {
  const { s, key, m, hero, ids } = fixture()
  const light = () => publicLight(s, m())
  const lamps = () => light().lamps
  const orig = mapAccess(s, m(), new Map())
  move(s, key, [hero], { x: 14, y: 15 })
  assert.deepEqual([lamps()[0].x, lamps()[0].y], [14, 15])
  assert.equal(accessReduced(orig, mapAccess(s, m(), new Map(), orig)), false)
  updateTokens(s, key, [hero], (t) => {
    t.public = false
  })
  assert.equal(lamps().length, 0)
  assert.equal(accessReduced(orig, mapAccess(s, m(), new Map(), orig)), true)
  s.undo()
  s.transact('private', (tx) => {
    tx.edit('nodes', hero).secret = true
  })
  assert.equal(lamps().length, 0)
  s.undo()
  edit(s, key, 'fog', (map) => {
    map.fog.cover = true
  })
  const r = raster(m())
  assert.deepEqual(sources(r, light(), 12, fogCells(r, m().fog)).lamps, [])
  s.undo()
  contain(s, hero, ids[1])
  assert.equal(lamps().length, 0)
  s.undo()
  deleteObject(s, hero)
  assert.equal(lamps().length, 0)
  s.undo()
  assert.equal(lamps().length, 1)
  const other = addMap(s, 'Берег', null, 0.625)
  move(s, other, [hero], { x: 2, y: 3 }, { place: true, confirmed: true })
  assert.equal(lamps().length, 0)
  assert.equal(state(s).zones[m().zone].light.lamps[0].enabled, false)
  assert.deepEqual(state(unpack(pack(s)).store), state(s))
})
test('07.05–08 Local strength, tint, softness and switch affect illumination without modifying fog', () => {
  const { s, m } = fixture()
  const r = raster(m(), null, 40)
  r.maxHeight = 0
  const before = fogCells(r, m().fog)
  const measure = (patch) => {
    const l = publicLight(s, m())
    l.lamps = [{ ...l.lamps[0], ...patch }]
    return illumination(r, 8 * 40 + 11, sources(r, l, 12, before))[0]
  }
  assert.ok(measure({ strength: 4 }) > measure({ strength: 1 }))
  assert.ok(measure({ softness: 0 }) > measure({ softness: 1 }))
  assert.equal(measure({ color: '#0000ff' }), measure({ enabled: false }))
  assert.deepEqual(fogCells(r, m().fog), before)
})
