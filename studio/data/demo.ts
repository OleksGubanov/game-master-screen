import { migrateCatalog, newCatalog } from './catalog'
import lute from '../assets/music0.ogg'
import mist from '../assets/music1.ogg'
import lantern from '../assets/music2.ogg'
import hall from '../assets/hall.webp'
import inn from '../assets/inn.webp'
import h0 from '../assets/hero0.webp'
import h1 from '../assets/hero1.webp'
import h2 from '../assets/hero2.webp'
import h3 from '../assets/hero3.webp'
import h4 from '../assets/hero4.webp'
import h5 from '../assets/hero5.webp'
import h6 from '../assets/hero6.webp'
import h7 from '../assets/hero7.webp'
import {
  makeView,
  makeScene,
  pane,
  split,
  newRun,
  uid,
  type Book,
  type Point,
  type Block,
  type Layout,
  type Actor,
} from './model'
export function layouts(): Layout[] {
  const duo = () => split(pane('party'), pane('journal'), 0.6, 'y')
  const tools: Layout['tools'] = ['display', 'sound', 'roll']
  return [
    {
      id: 'play',
      name: 'Ведение',
      tree: split(pane('story'), split(pane('map'), duo(), 0.62), 0.35),
      tools: [...tools],
      height: 150,
    },
    {
      id: 'field',
      name: 'Карта',
      tree: split(pane('map'), pane('index'), 0.73),
      tools: ['display', 'actions', 'sound'],
      height: 150,
    },
    {
      id: 'fight',
      name: 'Бой',
      tree: split(pane('party'), split(pane('map'), pane('dice'), 0.63), 0.26),
      tools: ['display', 'actions', 'sound'],
      height: 150,
    },
    {
      id: 'prep',
      name: 'Материалы',
      tree: pane('files'),
      tools: ['display', 'roll'],
      height: 150,
    },
    {
      id: 'music',
      name: 'Музыка',
      tree: split(pane('music'), pane('audio'), 0.73),
      tools: ['display', 'sound'],
      height: 126,
    },
    {
      id: 'tv',
      name: 'Показ',
      tree: split(pane('output'), pane('files'), 0.67),
      tools: ['sound', 'actions'],
      height: 150,
    },
  ]
}
export function createBook(blank = ''): Book {
  const s = makeScene(blank ? 'Первая сцена' : 'Таверна «Медный лис»'),
    second = makeScene('На пороге'),
    r = newRun(s.id, 'Партия 1')
  const b: Book = {
    world: {
      id: uid(),
      name: blank || 'Последний фонарь',
      actors: [],
      scenes: [s],
      assets: [], catalog:newCatalog(),
      tags: ['Улика', 'Опасность', 'Переход', 'Сокровище'],
    },
    runs: [r],
    current: r.id,
    desk: {
      active: 'play',
      layouts: layouts(),
      view: {},
      cameras: {},
      reader: 18,
      dice: { count: 1, modifier: 0, mode: 'обычно' },
      presets: [],
    },
    mix: {
      lists: [],
      channels: [
        { id: 'music', name: 'Музыка', gain: 0.4 },
        { id: 'fx', name: 'Эффекты', gain: 0.65 },
        { id: 'weather', name: 'Погода', gain: 0.48 },
        { id: 'video', name: 'Видео', gain: 0.6 },
      ],
      routing: { rain: 'weather', lute: 'music' },
      folders: {},
      volume: 0.68,
    },
    output: { follow: false, roster: false, fill: false },
  }
  if(blank){
    b.mix.routing={}
    return migrateCatalog(b,true)
  }
  b.world.assets = ['Дождь', 'Лютня', 'Стук', 'Гром'].map((name, i) => ({
    name,
    id: ['rain', 'lute', 'knock', 'thunder'][i],
    src: '',
    kind: 'audio',
    folder: 'Звуки ширмы',
  }))
  s.sounds = ['rain', 'lute', 'knock', 'thunder']
  const scores = [lute, mist, lantern].map((src, i) => ({
    id: 'score' + i,
    kind: 'audio' as const,
    folder: 'Музыка / Последний фонарь',
    name: ['За дубовым столом', 'Туман над рекой', 'Дорога к маяку'][i],
    src: src.replace(/^data:[^;]+;/, 'data:audio/ogg;'),
  }))
  b.world.assets.push(...scores)
  b.mix.folders['Музыка'] = 'music'
  b.mix.lists = [{ id: 'evening', name: 'Вечер в таверне', tracks: scores.map((a) => a.id) }]
  s.playlist = 'evening'
  function person(
    name: string,
    role: string,
    hp: number,
    ac: number,
    bonus: number,
    bio: string,
    i: number,
  ): Actor {
    const photo = 'face' + i
    b.world.assets.push({
      kind: 'image',
      id: photo,
      name,
      src: [h0, h1, h2, h3, h4, h5, h6, h7][i],
      folder: 'Портреты',
    })
    return { id: uid(), name, role, hp, ac, bonus, bio, photo }
  }
  b.world.actors = [
    person('Эйра', 'Следопыт', 24, 15, 4, 'Узнаёт следы дозорных. Ищет пропавшего брата.', 0),
    person('Роланд', 'Паладин', 32, 18, 2, 'Дал клятву вернуть фонарь на маяк.', 1),
    person('Селена', 'Чародейка', 18, 12, 3, 'Умеет читать знаки на медном ободе.', 2),
    person('Бран', 'Воин', 28, 16, 2, 'Носит печать королевской стражи.', 3),
    person('Мира', 'Трактирщица', 10, 11, 1, 'Видела, как стражник бросил ключ в камин.', 4),
    person('Незнакомец', 'Разбойник', 16, 14, 3, 'Скрывает под плащом пустой фонарь.', 5),
    person('Грегор', 'Капитан', 30, 17, 2, 'Идёт по следу незнакомца.', 6),
    person('Север', 'Волк', 11, 12, 2, 'Чует запах масла.', 7),
  ]
  s.actors = b.world.actors.slice(0, 5).map((a) => a.id)
  s.art = 'inn'
  b.world.assets.push(
    { id: 'inn', kind: 'image', name: 'Под дождём', src: inn, folder: 'Места' },
    { id: 'hall', kind: 'image', name: 'Общий зал', src: hall, folder: 'Места' },
  )
  const v = s.views[0],
    street = makeView('Крыльцо', 'inn')
  v.name = 'Общий зал'
  v.image = 'hall'
  s.views.push(street)
  v.layers = [
    {
      id: uid(),
      name: 'Лестница',
      shortcut: 1,
      kind: 'fog',
      shape: 'polygon',
      path: [
        { x: 0.794, y: 0.04 },
        { x: 0.975, y: 0.04 },
        { x: 0.97, y: 0.33 },
        { x: 0.865, y: 0.33 },
        { x: 0.794, y: 0.254 },
      ],
      color: '#9aa9ec',
      visible: true,
    },
    {
      id: uid(),
      name: 'У камина',
      shortcut: 2,
      kind: 'fog',
      shape: 'ellipse',
      path: [
        { x: 0.034, y: 0.245 },
        { x: 0.197, y: 0.485 },
      ],
      color: '#9aa9ec',
      visible: true,
    },
  ]
  function point(name: string, x: number, y: number, note: string, tags: string[]): Point {
    return { id: uid(), name, x, y, note, tags, visible: false }
  }
  const key = point(
    'Медный ключ',
    0.107,
    0.38,
    'На бородке ключа выгравирован маяк. Подходит к дверце фонаря.',
    ['Улика', 'Сокровище'],
  )
  v.points = [
    key,
    { ...point('Выход', 0.5, 0.876, 'Снаружи слышны шаги.', ['Переход']), to: street.id },
    point('Следы у лестницы', 0.88, 0.24, 'Мокрые следы ведут наверх.', ['Улика']),
    ...s.actors.map((id, i) => ({
      ...point(
        b.world.actors[i].name,
        [0.35, 0.49, 0.66, 0.61, 0.48][i],
        [0.59, 0.69, 0.6, 0.42, 0.135][i],
        '',
        [],
      ),
      actor: id,
      visible: i !== 4,
    })),
  ]
  street.points = [{ ...point('Войти', 0.72, 0.62, '', ['Переход']), to: v.id }]
  const block = (kind: Block['kind'], text: string, title = ''): Block => ({
    id: uid(),
    kind,
    title,
    text,
  })
  s.blocks = [
    block(
      'read',
      'Дождь стучит по ставням. За стойкой пахнет можжевельником и горячим мёдом. Стоит вам войти, как в зале обрывается последняя нота.',
    ),
    block(
      'text',
      'Мира торопливо прячет письмо под стойку. Она кивает на пустой стол у камина. Что вы делаете?',
    ),
    {
      ...block(
        'check',
        'В углях на миг блеснул металл. Кто-то бросил в огонь медный ключ.',
        'Внимательность',
      ),
      dc: 13,
      point: key.id,
    },
    block(
      'secret',
      'Мира боится стражи. Если показать ей ключ, она расскажет о тайнике на маяке.',
      'Только мастеру',
    ),
    block('read', 'В дверь трижды стучат. Мира гасит свечу и шепчет: «Только не отдавайте им фонарь».'),
  ]
  r.marks[s.id] = s.blocks[1].id
  second.art = 'inn'
  second.actors = [...s.actors.slice(0, 4), b.world.actors[6].id]
  second.views = [makeView('Вход в таверну', 'inn')]
  second.sounds = ['rain', 'thunder']
  second.blocks = [
    block('read', 'Под навесом стоит капитан. Вода стекает с края его шляпы. «У вас есть кое-что моё».'),
    block(
      'secret',
      'У капитана в кармане вторая половина письма. Его можно убедить присоединиться к поискам.',
      'Развязка',
    ),
  ]
  b.world.scenes.push(second)
  return migrateCatalog(b,true)
}
