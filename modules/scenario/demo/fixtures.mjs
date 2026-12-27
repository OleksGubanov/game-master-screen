import { empty, node, byKey, identity, Store } from '../../../.deps/cards/core.mjs'
import { DockCore } from '../../../.deps/dock/dist/core/index.js'
import { piece, mention, scenarioWorld } from '../src/index.mjs'
import { layout } from './project.mjs'
import lighthouse from './coast.svg'

const items = [
  {
    kind: 'map',
    id: 'bay',
    name: 'Бухта Трёх Скал',
    summary: 'Карта побережья · учебная подстановка',
  },
  {
    kind: 'media',
    id: 'view',
    name: 'Вид на маяк',
    summary: 'Медиа · учебная подстановка',
    thumbnail: lighthouse,
  },
]
export const resources = {
  list: () => items,
  resolve: (kind, id) => items.find((i) => i.kind === kind && i.id === id),
}
const text = (s, mark) => ({ type: 'text', text: s, ...(mark ? { marks: [{ type: mark }] } : {}) })
const p = (...parts) => ({
  type: 'paragraph',
  content: parts.map((x) => (typeof x === 'string' ? text(x) : x)),
})
const h = (s) => ({ type: 'heading', attrs: { level: 2 }, content: [text(s)] })
const quote = (s) => ({ type: 'blockquote', content: [p(s)] })
const doc = (...content) => ({ type: 'doc', content })
export function fixtures() {
  const data = empty()
  data.categories.none = { id: 'none', name: 'Без категории', group: 'Мир' }
  function add(name, detail) {
    const n = node(name, 'none')
    byKey(identity(n), 'summary').value = detail
    data.nodes[n.id] = n
    return n.id
  }
  const mara = add('Мара Вест', 'Капитан «Чайки». Знает тайный проход к маяку.')
  const orrin = add('Оррин', 'Смотритель маяка. Уже много лет не покидает башню.')
  add('Старая пристань', 'Место встречи с командой')
  const store = new Store(data)
  const world = scenarioWorld(store, { resources })
  const title = world.create('Маяк в тумане')
  const scene = world.create(
    'Затонувшая часовня',
    doc(
      piece('text', [
        h('Под колоколом'),
        p('На отливе каменная арка поднимается из воды. Под сводами слышны шаги.'),
      ]),
      piece('condition', [
        p('Если герои принесли фонарь, буквы на колоколе отбрасывают тень на стену.'),
      ]),
    ),
  )
  world.create(
    'Остров чаек',
    doc(
      piece('text', [
        h('Белые скалы'),
        p('На самом краю обрыва виднеются следы недавнего костра.'),
      ]),
      piece('note', [p('У костра остался обрывок карты.')]),
    ),
  )
  const body = doc(
    piece('text', [
      h('Прибытие в бухту'),
      p(
        'К вечеру «Чайка» входит в ',
        mention('map', 'bay', 'бухту Трёх Скал'),
        '. Над водой стелется густой туман. На берегу героев уже ждёт ',
        mention('node', mara),
        ', капитан рыбацкой артели.',
      ),
      quote('«Третью ночь на маяке нет огня. А вчера оттуда вернулась наша лодка. Пустая.»'),
      p(
        'Мара протягивает героям ',
        text('медный ключ', 'bold'),
        ' и показывает на тропу, уходящую вверх по склону.',
      ),
    ]),
    piece('text', [
      h('Дом смотрителя'),
      p(
        'Входная дверь приоткрыта. На столе остывает чай, рядом лежит журнал, который вёл ',
        mention('node', orrin),
        '. Последняя запись сделана ',
        text('три дня назад', 'highlight'),
        '.',
      ),
    ]),
    piece('note', [p('Оррин спрятал линзу под половицами. Ключ открывает ящик с его письмами.')]),
    piece('text', [
      h('Сигнал с башни'),
      p(
        'На западе расходятся облака. Между скалами вспыхивает свет. ',
        mention('media', 'view', 'Вид на маяк', 'wide'),
      ),
    ]),
    piece('condition', [p('Если герои зажигают фонарь, из воды показывается крыша часовни.')]),
    piece('text', [
      h('Дорога на отмель'),
      p(
        'Отлив открывает каменную гряду. По ней можно перейти к следующему месту — ',
        mention('scene', scene),
        '.',
      ),
    ]),
  )
  world.edit(title).apply(body)
  return { store, core: new DockCore(layout()), contexts: {} }
}
