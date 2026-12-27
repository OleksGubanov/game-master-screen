import { create, object, nameOf, isResource, adjustResource, uid } from './world.mjs'
import { snap, updateTokens, convert } from './space.mjs'
import { pick, lampAt } from './picking.mjs'
import { contextMenu } from './popups.mjs'
import { activate } from './toolbar.mjs'

export function openActions(d, client, p) {
  const { map: m, v, s } = d
  const k = d.transform().k
  const hit = pick(d, p, d.transform())
  const light = (v.tool === 'lamp' || v.section === 'light') && lampAt(d, p, k)
  let title, actions
  if (light) {
    const id = light.lamp.id
    title = 'Источник света'
    d.selectedLamp = id
    actions = [
      [
        'Изменить свет',
        'Sun',
        () => {
          activate(d, 'lamp')
          d.show = true
          d.refresh()
        },
      ],
      [
        'Удалить источник',
        'Trash2',
        () =>
          d.preview((q) => {
            q.light.lamps = q.light.lamps.filter((l) => l.id !== id)
          }),
      ],
    ]
  } else if (hit?.type === 'token') {
    const id = hit.item.id
    if (!v.selection.includes(id)) v.selection = [id]
    d.mark = null
    const ids = [...v.selection],
      n = object(s, id)
    const edit = (fn) => updateTokens(s, m.id, ids, fn)
    const locked = ids.every((id) => m.tokens[id].locked),
      shown = ids.every((id) => m.tokens[id].public && !object(s, id).secret)
    title = ids.length === 1 ? nameOf(n) : 'Объекты · ' + ids.length
    actions = [
      ['Открыть карточку', 'BookOpen', () => d.host.card(id)],
      ['Свойства выбора', 'Settings2', () => d.section('objects')],
      ['Настроить токен', 'Settings2', () => d.section('style')],
      ['Дублировать токен', 'Copy', () => d.duplicateToken(id)],
      [
        locked ? 'Снять фиксацию' : 'Закрепить на месте',
        locked ? 'Unlock' : 'Lock',
        () =>
          edit((t) => {
            t.locked = !locked
          }),
      ],
      [
        shown ? 'Скрыть токены от игроков' : 'Разрешить показ токенов',
        shown ? 'EyeOff' : 'Eye',
        () => d.visibility(ids, !shown),
      ],
    ]
    if (ids.length === 1)
      for (const block of n.blocks.filter(isResource))
        for (const delta of [-1, 1])
          actions.push([
            block.label + ' ' + (delta > 0 ? '+1' : '−1'),
            delta > 0 ? 'Plus' : 'Minus',
            () => adjustResource(s, id, block.id, delta),
          ])
    actions.push([
      'Снять с карты',
      'X',
      () =>
        edit((t, map) => {
          delete map.tokens[t.id]
        }),
    ])
  } else if (hit?.type === 'mark') {
    const a = hit.item
    title = a.text || 'Рисунок'
    d.mark = a.id
    v.layer = a.layer
    v.selection = []
    actions = [
      ['Свойства рисунка', 'Settings2', () => d.section('draw')],
      [
        'Создать копию',
        'Copy',
        () =>
          d.edit('duplicateMark', (map) => {
            const copy = structuredClone(a)
            copy.id = uid()
            copy.public = false
            copy.points = copy.points.map((pt) => ({ ...pt, x: pt.x + 12 / k, y: pt.y + 12 / k }))
            d.mark = copy.id
            map.marks.push(copy)
          }),
      ],
      [
        'Преобразовать в токен',
        'MapPin',
        () => {
          v.selection = [convert(s, m.id, a.id, 'token')]
          d.mark = null
          d.section('objects')
        },
      ],
      ['Удалить рисунок', 'Trash2', () => d.removeMark()],
    ]
    if (m.layers.find((l) => l.id === a.layer)?.locked)
      actions = [
        ['Свойства рисунка', 'Settings2', () => d.section('draw')],
        ['Управление заблокированным слоем', 'Layers3', () => d.section('layers')],
      ]
  } else if (hit?.type === 'gate') {
    title = hit.item.title
    d.gate = hit.item.id
    actions = [['Свойства перехода', 'DoorOpen', () => d.section('travel')]]
  } else {
    title = 'Карта'
    const inside =
      p.x >= m.x && p.x <= m.x + m.width && p.y >= m.y && p.y <= m.y + m.width * m.ratio
    actions = [
      ...(inside
        ? [
            [
              'Создать объект здесь',
              'MapPin',
              () => {
                v.selection = [create(s, m.id, snap(m.grid, p))]
                d.section('objects')
              },
            ],
            [
              'Поставить свет здесь',
              'Sun',
              () => {
                activate(d, 'lamp')
                d.addLamp(p)
              },
            ],
          ]
        : []),
      [
        m.grid.show ? 'Скрыть сетку' : 'Показать сетку',
        'Grid2X2',
        () =>
          d.edit('grid', (map) => {
            map.grid.show = !map.grid.show
          }),
      ],
      ['Карта и сетка', 'Settings2', () => d.section('maps')],
      ['Подготовить показ карты', 'Monitor', () => d.host.prepare(m.id)],
      ['Вписать карту', 'Maximize2', () => d.fit()],
    ]
  }
  d.refresh()
  contextMenu(d, client, title, actions)
}
