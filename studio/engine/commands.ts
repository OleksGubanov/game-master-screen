import { active, type Book } from '../data/model'
import { layerList } from './layers'
import { canUndo, flush, get, hide, say, showPoints, undo } from './session'

type Target = { project: string; run: string; view: string; ids: readonly string[] }
type ParametersById = {
  'project.save': {}
  'history.undo': {}
  'screen.hide': {}
  'map.toggleVisibility': Target | { shortcut: number }
}
type Id = keyof ParametersById
export type Command<K extends Id = Id> = { [P in K]: { id: P } & ParametersById[P] }[K]
export type CommandWindow = 'master' | 'player'
type Context = ReturnType<typeof get>
export type CommandResult =
  | { status: 'ok' }
  | { status: 'unavailable'; reason: string }
  | { status: 'error'; reason: string; error: unknown }

// Preparation is read-only. Never cache the action between availability and dispatch.
type Action = () => void | Promise<CommandResult>
type Definition<K extends Id> = {
  title: string
  hint: string
  scope: 'master' | 'both'
  save: 'now' | 'auto' | 'none'
  history: 'push' | 'pop' | 'none'
  screen: 'sync' | 'reconcile' | 'hide' | 'none'
  prepare: (ctx: Context, command: Command<K>) => string | Action
}

export function visibilityCommand(b: Book, ids: readonly string[]): Command<'map.toggleVisibility'> {
  return {
    id: 'map.toggleVisibility',
    project: b.world.id,
    run: b.current,
    view: active(b).v.id,
    ids,
  }
}

function visibility({ b }: Context, target: Command<'map.toggleVisibility'>): string | Action {
  const { v, r } = active(b)
  const layers = layerList(v, r)
  let ids: readonly string[]
  if ('shortcut' in target) {
    if (!Number.isInteger(target.shortcut) || target.shortcut < 1 || target.shortcut > 9)
      return 'Клавиша зоны должна быть от 1 до 9'
    const matches = layers.filter((l) => l.kind === 'fog' && l.shortcut === target.shortcut)
    if (matches.length !== 1)
      return matches.length ? 'Проверьте совпадающие клавиши зон' : 'Назначьте клавишу в дереве карты'
    ids = [matches[0].id]
  } else {
    if (target.project !== b.world.id || target.run !== r.id || target.view !== v.id)
      return 'Изменился проект, партия или вид карты'
    ids = target.ids
  }
  const selected = new Set(ids)
  const items = [...layers, ...v.points].filter((item) => selected.has(item.id))
  if (!ids.length || items.length !== ids.length || new Set(items.map((x) => x.id)).size !== ids.length)
    return 'Объект карты отсутствует или выбран неоднозначно'
  const show = !items.every((item) => r.visible[item.id] ?? item.visible)
  const item = items[0]
  return () => {
    showPoints(ids, show)
    if (items.length === 1 && 'kind' in item && item.kind === 'fog')
      say(item.name + (show ? ' · открыто' : ' · закрыто'))
  }
}

export const commands: { readonly [K in Id]: Definition<K> } = {
  'project.save': {
    title: 'Сохранить', hint: 'Записать проект на устройстве', scope: 'master',
    save: 'now', history: 'none', screen: 'none',
    prepare: () => flush,
  },
  'history.undo': {
    title: 'Отменить', hint: 'Восстановить предыдущий снимок книги', scope: 'master',
    save: 'auto', history: 'pop', screen: 'reconcile',
    prepare: ({ modal }) => modal ? 'Закройте диалог' : canUndo() ? undo : 'Нет изменений для отмены',
  },
  'screen.hide': {
    title: 'Скрыть экран игроков', hint: 'Закрыть кадр и заглушить видео', scope: 'both',
    save: 'none', history: 'none', screen: 'hide',
    prepare: () => () => {
      hide()
      say('Экран игроков скрыт')
    },
  },
  'map.toggleVisibility': {
    title: 'Изменить видимость', hint: 'Показать или скрыть выбранные объекты карты', scope: 'master',
    save: 'auto', history: 'push', screen: 'sync',
    prepare: visibility,
  },
}

function prepare<K extends Id>(command: Command<K>, source: CommandWindow) {
  const definition: Definition<K> = commands[command.id]
  if (source === 'player' && definition.scope !== 'both') return 'Доступно только мастеру'
  return definition.prepare(get(), command)
}

export function unavailable(command: Command, source: CommandWindow = 'master') {
  const result = prepare(command, source)
  return typeof result === 'string' ? result : undefined
}

export async function execute(command: Command, source: CommandWindow = 'master'): Promise<CommandResult> {
  try {
    const action = prepare(command, source)
    if (typeof action === 'string') {
      say(action)
      return { status: 'unavailable', reason: action }
    }
    return (await action()) ?? { status: 'ok' }
  } catch (error) {
    const reason = 'Не удалось выполнить действие «' + (commands[command.id]?.title ?? command.id) + '»'
    console.error(command.id, error)
    say(reason)
    return { status: 'error', reason, error }
  }
}
