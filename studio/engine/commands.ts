import { prepareBoard, type BoardEdit } from './board'
import { removing } from './history'
import { usage, prepareResource, type ResourceEdit } from './resources'
import { active, allowed, type Book, type Composition } from '../data/model'
import { layerList } from './layers'
import { compose, hasMap, project, refresh, still, type Frame } from './frame'
import { damage, membership, moveToken } from './game'
import { log } from './diagnostics'
import {
  change,
  pauseScreen,
  publish,
  resultText,
  reveal,
  canRedo,
  redo,
  locked,
  busy,
  switchBook,
  canUndo,
  flush,
  get,
  hide,
  say,
  showPoints,
  undo,
} from './session'

import { unpack } from '../data/io'

type Location = { project: string; run: string; view: string }
type Target = Location & { ids: readonly string[] }
type Source =
  'current' | 'map' | 'reserve' | { plan: Composition } | { asset: string } | { roll: string }
let output: { open: () => void; close: () => void } | undefined
export function bindOutput(adapter: NonNullable<typeof output>) {
  output = adapter
}
export const locationOf = (b: Book): Location => ({
  project: b.world.id,
  run: b.current,
  view: active(b).v.id,
})
export const sendFrame = (b: Book, source: Source) =>
  execute({ id: 'screen.publish', ...locationOf(b), source })

type ResourceId = ResourceEdit['id']
type BoardId = BoardEdit['id']
type ParametersById = {
  [K in BoardId]: Location & Omit<Extract<BoardEdit, { id: K }>, 'id'>
} & {
  [K in ResourceId]: Location & Omit<Extract<ResourceEdit, { id: K }>, 'id'>
} & {
  'actor.adjustHP': Location & { actor: string; delta: number }
  'scene.setMember': Location & { actor: string; include: boolean; author: boolean }
  'map.moveToken': Location & { point: string; x: number; y: number; author: boolean }
  'screen.publish': Location & { source: Source }
  'screen.connect': {}
  'screen.disconnect': {}
  'screen.reveal': {}
  'screen.pause': { value: boolean }
  'project.import': { file: File }
  'history.redo': {}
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
  history: 'push' | 'pop' | 'redo' | 'reset' | 'none'
  screen: 'window' | 'publish' | 'sync' | 'reconcile' | 'hide' | 'none'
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
    ids = target.ids
  }
  const selected = new Set(ids)
  const items = [...layers, ...v.points.filter((p) => !r.removed?.[p.id])].filter((item) =>
    selected.has(item.id),
  )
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

function historyAction(ctx: Context, forward: boolean): string | Action {
  if (ctx.modal) return 'Закройте диалог'
  if (!(forward ? canRedo() : canUndo()))
    return forward ? 'Нет изменений для повтора' : 'Нет изменений для отмены'
  for (const a of removing(forward)) {
    const blocked = usage(ctx, a, true)[0]
    if (blocked) return 'Сначала освободите ресурс · ' + blocked
  }
  return forward ? redo : undo
}

function resource<K extends ResourceId>(
  title: string,
  history: 'push' | 'none' = 'push',
): Definition<K> {
  return {
    title,
    hint: title + ' в текущем проекте',
    scope: 'master',
    save: 'auto',
    history,
    screen: 'reconcile',
    prepare: (ctx, cmd) => {
      const mutation = prepareResource(ctx, cmd as ResourceEdit)
      if (typeof mutation === 'string') return mutation
      return () => change(mutation, history === 'push')
    },
  }
}
export function organize(b: Book, edit: ResourceEdit) {
  return execute({ ...locationOf(b), ...edit })
}

function board<K extends BoardId>(title: string, history: 'push' | 'none' = 'push'): Definition<K> {
  return {
    title,
    hint: title + ' на текущей карте',
    scope: 'master',
    save: 'auto',
    history,
    screen: 'sync',
    prepare: ({ b, edit }, cmd) => {
      const editCmd = cmd as BoardEdit
      const mutation = prepareBoard(b, edit, editCmd)
      if (typeof mutation === 'string') return mutation
      const previous =
        editCmd.id === 'map.saveLayer' &&
        layerList(active(b).v, active(b).r).find((l) => l.id === editCmd.layer.id)
      const rename =
        previous &&
        editCmd.id === 'map.saveLayer' &&
        previous.name !== editCmd.layer.name &&
        previous.path === editCmd.layer.path
      return () => change(mutation, history === 'push' && !rename)
    },
  }
}
export const onBoard = (b: Book, cmd: BoardEdit) => execute({ ...locationOf(b), ...cmd })
export const commands: { readonly [K in Id]: Definition<K> } = {
  'map.placeActor': board('Поставить персонажа'),
  'map.savePoint': board('Сохранить объект'),
  'map.removePoint': board('Убрать с карты'),
  'map.saveLayer': board('Сохранить контур'),
  'map.removeLayer': board('Удалить контур'),
  'map.grid': board('Настроить сетку'),
  'map.labels': board('Подписи фигур'),
  'map.follow': board('Передавать мой вид'),
  'map.rename': board('Название карты', 'none'),
  'map.newView': board('Создать вид'),
  'map.addTag': board('Тег карты'),
  'actor.conditions': board('Состояние персонажа'),
  'asset.import': resource('Импортировать ресурсы'),
  'asset.access': resource('Изменить доступ'),
  'asset.newView': resource('Создать вид из изображения'),
  'asset.toggleCue': resource('Назначить звук сцены'),
  'asset.route': resource('Назначить канал'),
  'asset.move': resource('Переместить ресурсы'),
  'asset.rename': resource('Изменить название файла', 'none'),
  'asset.tag': resource('Изменить теги выделения'),
  'asset.delete': resource('Удалить свободные ресурсы'),
  'asset.link': resource('Назначить ресурс'),
  'category.save': resource('Сохранить категорию'),
  'folder.remove': resource('Удалить дерево или перенести содержимое'),
  'folder.save': resource('Сохранить папку'),
  'tag.save': resource('Сохранить тег'),
  'definition.delete': resource('Удалить определение или пустую папку'),
  'shelf.save': resource('Настроить представление', 'none'),
  'actor.adjustHP': {
    title: 'Изменить здоровье',
    hint: 'Изменить хиты персонажа в партии',
    scope: 'master',
    save: 'auto',
    history: 'push',
    screen: 'sync',
    prepare: ({ b }, cmd) => {
      const actor = b.world.actors.find((a) => a.id === cmd.actor)
      if (!actor || !Number.isSafeInteger(cmd.delta) || !cmd.delta)
        return 'Проверьте героя и изменение хитов'
      return () => change((book) => damage(book, actor, cmd.delta))
    },
  },
  'scene.setMember': {
    title: 'Состав сцены',
    hint: 'Включить или исключить участника',
    scope: 'master',
    save: 'auto',
    history: 'push',
    screen: 'sync',
    prepare: ({ b, edit }, cmd) => {
      const { s, r } = active(b)
      if (cmd.author !== edit || !b.world.actors.some((a) => a.id === cmd.actor))
        return 'Состав недоступен'
      const members = edit ? s.actors : (r.cast?.[s.id] ?? s.actors)
      if (members.includes(cmd.actor) === cmd.include) return 'Состав уже изменён'
      return () => change((book) => membership(book, cmd.actor, edit))
    },
  },
  'map.moveToken': {
    title: 'Переместить фигуру',
    hint: 'Завершить перенос на текущей карте',
    scope: 'master',
    save: 'auto',
    history: 'push',
    screen: 'sync',
    prepare: ({ b, edit }, cmd) => {
      const { v, party } = active(b)
      const point = v.points.find((p) => p.id === cmd.point)
      if (
        !point ||
        active(b).r.removed?.[cmd.point] ||
        cmd.author !== edit ||
        (!edit && point.actor && !party.some((a) => a.id === point.actor))
      )
        return 'Цель или режим изменились'
      if (![cmd.x, cmd.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)) return 'Точка вне карты'
      return () => change((book) => moveToken(book, cmd.point, { x: cmd.x, y: cmd.y }, edit))
    },
  },
  'screen.connect': {
    title: 'Открыть экран',
    hint: 'Подключить скрытое окно или перейти к открытому',
    scope: 'master',
    save: 'none',
    history: 'none',
    screen: 'window',
    prepare: () => (output ? output.open : 'Окно показа недоступно'),
  },
  'screen.disconnect': {
    title: 'Отключить экран',
    hint: 'Скрыть и закрыть окно игроков',
    scope: 'master',
    save: 'none',
    history: 'none',
    screen: 'hide',
    prepare: ({ connected }) => (connected && output ? output.close : 'Экран уже отключён'),
  },
  'screen.reveal': {
    title: 'Вернуть кадр',
    hint: 'Проверить источник и снять шторку',
    scope: 'master',
    save: 'none',
    history: 'none',
    screen: 'publish',
    prepare: ({ b, curtain, air }) =>
      curtain && air && refresh(b, air) ? reveal : 'Нет скрытого доступного кадра',
  },
  'screen.pause': {
    title: 'Пауза',
    hint: 'Приостановить или продолжить показ',
    scope: 'master',
    save: 'none',
    history: 'none',
    screen: 'reconcile',
    prepare: ({ air, curtain, paused }, cmd) =>
      !curtain && air && (air.kind === 'map' || air.kind === 'video') && paused !== cmd.value
        ? pauseScreen
        : 'Пауза недоступна',
  },
  'screen.publish': {
    title: 'Показать',
    hint: 'Проверить публичный источник перед отправкой',
    scope: 'master',
    save: 'none',
    history: 'none',
    screen: 'publish',
    prepare: ({ b, reserve, curtain, air }, cmd) => {
      const { v, r } = active(b)
      const source = cmd.source
      if ((source === 'map' || source === 'current') && !v.image) return 'Выберите фон карты'
      if (source === 'current' && curtain && hasMap(air, v.id) && air && refresh(b, air)) return reveal
      let frame: Frame | undefined
      if (source === 'reserve') frame = reserve
      else if (source === 'current' || source === 'map') frame = project(b)
      else if ('plan' in source) frame = compose(b, source.plan)
      else if ('roll' in source) {
        const roll = r.rolls.find((x) => x.id === source.roll)
        if (roll) frame = still('text', resultText(roll))
      } else {
        const a = allowed(b.world, source.asset)
        if (a?.src && a.kind !== 'audio') frame = still(a.kind, a.name, a.src, a.id)
      }
      if (!frame || !refresh(b, frame)) return 'Кадр недоступен. Проверьте источник'
      const selected = frame
      return () => publish(selected)
    },
  },
  'project.import': {
    title: 'Открыть копию',
    hint: 'Проверить архив и записать отдельный проект',
    scope: 'master',
    save: 'now',
    history: 'reset',
    screen: 'hide',
    prepare: (_, { file }) =>
      busy()
        ? 'Дождитесь смены проекта'
        : !file
          ? 'Выберите архив'
          : async () => {
              const result = await switchBook(() => unpack(file))
              if (result.status === 'ok') say('Импортирована отдельная копия')
              return result
            },
  },
  'history.redo': {
    title: 'Повторить',
    hint: 'Повторить отменённое изменение',
    scope: 'master',
    save: 'auto',
    history: 'redo',
    screen: 'reconcile',
    prepare: (ctx) => historyAction(ctx, true),
  },
  'project.save': {
    title: 'Сохранить',
    hint: 'Записать проект на устройстве',
    scope: 'master',
    save: 'now',
    history: 'none',
    screen: 'none',
    prepare: () => (locked() ? 'Дождитесь окончания записи проекта' : flush),
  },
  'history.undo': {
    title: 'Отменить',
    hint: 'Отменить последнее изменение',
    scope: 'master',
    save: 'auto',
    history: 'pop',
    screen: 'reconcile',
    prepare: (ctx) => historyAction(ctx, false),
  },
  'screen.hide': {
    title: 'Скрыть экран игроков',
    hint: 'Закрыть кадр и заглушить видео',
    scope: 'both',
    save: 'none',
    history: 'none',
    screen: 'hide',
    prepare: () => () => {
      hide()
      say('Экран игроков скрыт')
    },
  },
  'map.toggleVisibility': {
    title: 'Изменить видимость',
    hint: 'Показать или скрыть выбранные объекты карты',
    scope: 'master',
    save: 'auto',
    history: 'push',
    screen: 'sync',
    prepare: visibility,
  },
}

function prepare<K extends Id>(command: Command<K>, source: CommandWindow) {
  const definition: Definition<K> = commands[command.id]
  if (source === 'player' && definition.scope !== 'both') return 'Доступно только мастеру'
  if (definition.save === 'auto' && locked()) return 'Дождитесь окончания записи'
  const ctx = get()
  if ('project' in command) {
    const here = locationOf(ctx.b)
    if (command.project !== here.project || command.run !== here.run || command.view !== here.view)
      return 'Изменился проект, партия или вид карты'
  }
  return definition.prepare(ctx, command)
}

export function unavailable(command: Command, source: CommandWindow = 'master') {
  const result = prepare(command, source)
  return typeof result === 'string' ? result : undefined
}

export async function execute(
  command: Command,
  source: CommandWindow = 'master',
): Promise<CommandResult> {
  try {
    const action = prepare(command, source)
    if (typeof action === 'string') {
      log('command', command.id, 'unavailable')
      say(action)
      return { status: 'unavailable', reason: action }
    }
    const before = get().revision
    const pending = action()
    const result = pending ? await pending : { status: 'ok' as const }
    // Synchronous commands own their revision. A later confirmation belongs
    // to the renderer. An async save or import must not claim an intervening frame.
    const revision = !pending && get().revision !== before ? get().revision : undefined
    log(
      'command',
      command.id,
      result.status === 'ok' ? 'applied' : result.status,
      result.status === 'error' ? result.error : undefined,
      revision,
    )
    return result
  } catch (error) {
    const reason = 'Не удалось выполнить действие «' + (commands[command.id]?.title ?? command.id) + '»'
    log('command', Object.hasOwn(commands, command.id) ? command.id : 'unknown', 'error', error)
    console.error(command.id, error)
    say(reason)
    return { status: 'error', reason, error }
  }
}
