import type { Nature } from '../world/history'
export const editors = {
  canvas: 'Полотно',
  map: 'Карта',
  library: 'Библиотека',
  properties: 'Свойства',
  tree: 'Дерево мира',
  web: 'Паутина',
  session: 'Сессионник',
  history: 'Хронология',
  deck: 'Пульт',
}
export type Editor = keyof typeof editors
export const areaIds = ['a', 'b', 'c', 'd'] as const
export type AreaId = (typeof areaIds)[number]
export type Camera = { x: number; y: number; zoom: number }
export type Area = {
  editor: Editor
  collapsed?: boolean
  canvas?: string
  map?: string
  pin?: string
  cameras: Record<string, Camera>
  compact: string[]
  tools?: boolean
  params?: boolean
}
export type Layout = {
  areas: Record<AreaId, Area>
  split: boolean
  widths: [number, number, number]
  height: number
  now: string[]
  recent: string[]
  selected?: string
  nature: Nature
  slots: (string | null)[]
}
const area = (editor: Editor): Area => ({ editor, cameras: {}, compact: [] })
export function initialLayout(): Layout {
  return {
    areas: { a: area('canvas'), b: area('map'), c: area('library'), d: area('properties') },
    split: true,
    widths: [0.38, 0.37, 0.25],
    height: 0.43,
    now: [],
    recent: [],
    nature: 'plan',
    slots: Array(8).fill(null),
  }
}
