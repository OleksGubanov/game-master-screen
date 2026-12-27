import {
  node,
  block,
  field,
  uid,
  fork,
  identity,
  byKey,
  seed,
  view,
  tagNode,
  directTags,
  sheet,
  applySheet,
  upgradeCards,
  definition,
  resource,
  resourceInstance,
  add,
} from './core.mjs'
import { images } from './src/pictures.mjs'

// Offline sample tokens. The browser generates ordinary PNG resources,
// so the exact same file, focus and export code handles these and user art.
function illustration(symbol, tint, angry = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 360
  const c = canvas.getContext('2d')
  const grad = c.createLinearGradient(0, 0, 480, 360)
  grad.addColorStop(0, tint)
  grad.addColorStop(1, '#11192b')
  c.fillStyle = grad
  c.fillRect(0, 0, 480, 360)
  c.translate(240, 180)
  function circle(x, y, r, fill) {
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fillStyle = fill
    c.fill()
  }
  for (const size of [148, 140, 100]) {
    c.strokeStyle = '#ffe9b476'
    c.beginPath()
    c.arc(0, 0, size, 0, 2 * Math.PI)
    c.stroke()
  }
  for (let j = 0; j < 16; j++) {
    c.rotate(Math.PI / 8)
    circle(0, 144, 2, '#fcd99a')
  }
  function polygon(color, ...points) {
    c.beginPath()
    for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  const gold = '#e8bc72',
    steel = '#deded3',
    ink = '#182835'
  if (symbol === 'sword') {
    c.rotate(0.54)
    polygon(steel, 0, -131, 15, -94, 10, 64, -10, 64, -15, -94)
    polygon('#899ca2', 0, -131, 15, -94, 10, 64, 0, 64)
    polygon(gold, -56, 74, -47, 56, 47, 56, 56, 74, 0, 65)
    c.fillStyle = '#c47d54'
    c.fillRect(-7, 65, 14, 44)
    circle(0, 112, 11, gold)
    circle(0, 63, 14, gold)
    circle(0, 63, 9, tint)
  } else if (symbol === 'charm') {
    polygon(gold, 0, -102, 77, 0, 0, 102, -77, 0)
    polygon(ink, 0, -89, 64, 0, 0, 89, -64, 0)
    circle(0, 0, 40, gold)
    circle(0, 0, 34, tint)
    circle(-10, -12, 8, steel)
  } else if (symbol === 'potion') {
    c.fillStyle = steel
    c.fillRect(-28, -92, 56, 80)
    circle(0, 26, 81, steel)
    circle(0, 26, 73, '#4aa791')
    circle(-28, 0, 15, '#cdfaf7')
    c.fillStyle = gold
    c.fillRect(-37, -100, 74, 20)
  } else {
    const hair = symbol === 'marta' ? '#9d5039' : symbol === 'miron' ? '#49383c' : '#a37a4a'
    circle(0, -27, 82, hair)
    polygon(ink, -121, 108, -84, 58, 0, 28, 84, 58, 121, 108, 0, 134)
    polygon('#ebb388', -65, -46, -39, -76, 60, -45, 58, 8, 0, 64, -58, 8)
    polygon(hair, -76, -42, -35, -97, 58, -69, 76, -32, 8, -59, -20, -39, -9, -60)
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      circle(27, -14, 5, ink)
      polygon(ink, 12, angry ? -16 : -27, 45, -34, 44, -40, 12, angry ? -23 : -34)
      c.restore()
    }
    polygon(hair, -58, 3, 0, 37, 58, 3, 32, 63, 0, 78, -32, 63)
    if (symbol === 'marta') polygon('#ebb388', -55, 4, 55, 4, 0, 61)
    polygon(ink, -18, 22, 18, 22, 0, angry ? 16 : 29)
    circle(0, 100, 12, gold)
  }
  return canvas.toDataURL()
}
export function labSeed() {
  const s = upgradeCards(seed())
  const [miron, father, hero] = Object.values(s.nodes)
  function tag(id, name, parents = []) {
    s.tags[id] = tagNode(name, parents, id)
  }
  tag('person', 'Персонаж')
  tag('item', 'Предмет')
  tag('weapon', 'Оружие', ['item'])
  tag('sword', 'Меч', ['weapon'])
  tag('magic', 'Магический объект')
  tag('enchanted', 'Зачарованное оружие', ['weapon', 'magic'])
  tag('relic', 'Реликвия', ['item'])
  tag('hero', 'Герой D&D', ['person'])
  tag('heather', 'Вересковый мёд', ['person'])
  tag('calm', 'Спокойствие')
  tag('rage', 'Ярость')
  function pack(id, name, tags, dependencies = []) {
    s.packs[id] = {
      id,
      name,
      tags,
      version: 1,
      enabled: true,
      dependencies,
      groups: [
        { id: uid(), name: 'Основные', tags: tags.slice(0, 5) },
        { id: uid(), name: 'Часто используемые', tags: tags.slice(0, 2) },
      ],
    }
  }
  pack('base', 'Общая классификация', [
    'person',
    'item',
    'weapon',
    'sword',
    'relic',
    'calm',
    'rage',
  ])
  pack('dnd', 'D&D', ['hero', 'magic', 'enchanted', 'weapon', 'sword'], ['base'])
  pack('ale', 'Вересковый мёд', ['heather', 'relic', 'sword'], ['base'])
  for (const t of Object.values(s.templates))
    if (t.kind === 'node') directTags(t.schema).push(t.name.startsWith('D&D') ? 'hero' : 'heather')
  for (const actor of [miron, father, hero])
    directTags(actor).push(actor === hero ? 'hero' : 'heather')
  const team = Object.values(s.templates).find((t) => t.kind === 'visualization')
  team.tags = ['person']
  const portrait = images('Портреты'),
    appearance = images('Внешний вид')
  const cost = block('Стоимость', [field('Золотые', 'integer', 0)]),
    combat = block('Боевые свойства', [field('Урон'), field('Свойство')]),
    history = block('История', [field('Происхождение')])
  for (const b of [portrait, appearance, cost, combat, history])
    s.definitions[b.defId] = definition(b)
  function picture(n, source, art, color) {
    const b = fork(source)
    add(n, b)
    const actor = source === portrait
    function frame(angry = false) {
      b.images.push({
        id: uid(),
        name: actor ? (angry ? 'В бою' : 'В покое') : '',
        description: '',
        image: illustration(art, angry ? '#963a30' : color, angry),
        tags: actor ? [angry ? 'rage' : 'calm'] : [],
        x: 50,
        y: 50,
        zoom: 130,
      })
    }
    frame()
    if (actor) frame(true)
    return b
  }
  function character(n, name, art, tint, story) {
    const x = fork(n)
    s.nodes[x.id] = x
    byKey(identity(x), 'name').value = name
    byKey(identity(x), 'summary').value = story
    byKey(identity(x), 'aliases').value = ''
    if (art === 'marta') x.blocks.find((b) => b.role === 'journal').records = []
    picture(x, portrait, art, tint)
    return x
  }
  const bilbo = character(hero, 'Бильбо', 'bilbo', '#a16c32', 'Ищет старую дорогу за холмами.')
  const marta = character(miron, 'Марта', 'marta', '#69567e', 'Командир королевского отряда.')
  picture(miron, portrait, 'miron', '#216f68')
  function item(name, art, color, tags, price, origin, damage) {
    const x = node(name)
    s.nodes[x.id] = x
    directTags(x).push(...tags)
    identity(x).appearance = { icon: damage ? '⚔' : '◆' }
    picture(x, appearance, art, color)
    const c = fork(cost)
    c.fields[0].value = price
    add(x, c)
    const h = fork(history)
    h.fields[0].value = origin
    add(x, h)
    if (damage) {
      const b = fork(combat)
      b.fields[0].value = damage
      b.fields[1].value = 'Универсальное'
      add(x, b)
    }
    return x
  }
  const sword = item(
    'Меч короля',
    'sword',
    '#186453',
    ['sword', 'relic'],
    180,
    'Коронационный клинок. На гарде сохранился знак старой династии.',
    '1к8',
  )
  const enchanted = item(
    'Зачарованное оружие',
    'sword',
    '#595ca6',
    ['enchanted'],
    360,
    'Поёт при свете луны.',
    '1к8 + 2',
  )
  const charm = item('Медальон', 'charm', '#924232', ['relic'], 85, 'Найден у тропы к утёсу.')
  const potion = item('Зелье', 'potion', '#277467', ['magic', 'item'], 40, 'Собрано из вереска.')
  function shared(id, name, tags, n, blocks, users) {
    const v = view(name, blocks)
    const t = sheet(name, n, v)
    t.id = id
    t.tags = tags
    s.templates[id] = t
    for (const x of users) applySheet(t, x)
    return t
  }
  const find = (n, b) => n.blocks.find((x) => x.defId === b.defId)
  const cast = [miron, marta, bilbo],
    items = [sword, enchanted, charm, potion]
  const portraitOf = find(miron, portrait),
    hp = miron.blocks[1]
  shared(
    'battle',
    'Боевой лист',
    ['person'],
    miron,
    [identity(miron), portraitOf, hp, miron.blocks[3]],
    cast,
  )
  shared('compact', 'Компактный вид', ['person'], miron, [identity(miron), hp], cast)
  shared(
    'file',
    'Досье',
    ['person'],
    miron,
    [identity(miron), portraitOf, miron.blocks[2], miron.blocks[3]],
    cast,
  )
  shared('token', 'Портрет', ['person'], miron, [portraitOf], cast)
  const art = find(sword, appearance)
  shared(
    'goods',
    'Карточка предмета',
    ['item'],
    sword,
    [identity(sword), art, find(sword, cost), find(sword, history)],
    items,
  )
  shared(
    'stats',
    'Оружие',
    ['weapon'],
    sword,
    [identity(sword), find(sword, combat), find(sword, cost)],
    items.slice(0, 2),
  )
  for (const b of [history, cost, appearance])
    shared(b.defId, b.label, ['item'], sword, [identity(sword), find(sword, b)], items)
  const vessel = node('Северный ветер')
  vessel.id = 'demo-vessel'
  byKey(identity(vessel), 'summary').value =
    'Прибрежное судно. Повреждения каждой части учитываются отдельно.'
  const hull = resource('Корпус', 'physical', { initial: 12 }, 12, true)
  const parts = [hull, resourceInstance(hull, 1, 'Мачта'), resourceInstance(hull, 2, 'Руль')]
  for (const b of parts) add(vessel, b)
  s.definitions[hull.defId] = { ...definition(hull), name: 'Прочность части судна', health: true }
  s.nodes[vessel.id] = vessel
  shared('ship-parts', 'Части судна', [], vessel, [identity(vessel), ...parts], [vessel])
  return s
}
