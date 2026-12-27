import { DockRenderer } from '../../../.deps/dock/dist/renderer/index.js'
import { contentRegistry, uid } from '../../../.deps/cards/core.mjs'
import { spatialContents } from '../../../.deps/cards/src/workspace.mjs'
import {
  scenarioContent,
  scenarioType,
  initialContext,
  scenarioWorld,
  transfer,
} from '../src/index.mjs'
import { catalogType, layout } from './project.mjs'
import { resources } from './fixtures.mjs'
import { el, button, icon, glyph } from '../shared/dom.mjs'

function modal(title) {
  const dialog = el('dialog', 'host-dialog')
  const close = button('Закрыть окно', 'X', () => dialog.requestClose())
  dialog.append(el('header', 'host-head', title, close))
  document.body.append(dialog)
  dialog.onclose = () => dialog.remove()
  dialog.showModal()
  return dialog
}

// Real Object Cards registered via its public 26.6.0 DOM adapter. Its own
// editor owns this form, its draft and the Save command.
function showCard(store, id, world, alertUser) {
  const dialog = modal('Карточка объекта')
  const host = {
    docks: [],
    tools: contentRegistry(),
    workspace: 'scenario',
    allowed: (n) => !!world.resolve({ target: n.id, kind: 'node' }),
  }
  const bridge = spatialContents({ store, host, initial: () => ({ target: id, mode: 'editor' }) })
  const tool = bridge.contents.find((c) => c.id === 'gms.cards.workspace')
  const surface = el('div', 'card-surface')
  surface.dataset.theme = 'light'
  dialog.append(surface)
  try {
    const node = tool.create({ doc: document, areaId: 'card', instanceId: 'card-' + id })
    surface.append(node)
    const handle = bridge.handle(node)
    handle.updateContext({ ...handle.captureState(), target: id, content: 'editor' })
    const hint = el('div', 'card-note', 'Ctrl+S сохраняет карточку в мире')
    dialog.append(hint)
    dialog.oncancel = (e) => {
      if (!handle.canClose()) {
        e.preventDefault()
        hint.textContent =
          'Есть правки. Сохраните карточку (Ctrl+S) или отмените изменения в редакторе.'
        hint.classList.add('danger')
      }
    }
    dialog.addEventListener('close', () => tool.dispose(node), { once: true })
  } catch (e) {
    dialog.close()
    alertUser('Не удалось открыть редактор карточки. ' + e.message)
  }
}

export function startHost(project, change, alertUser) {
  const { store, contexts, core } = project
  const mounted = new WeakMap()
  const world = scenarioWorld(store, {
    resources,
    canProject: () => true,
    navigate({ kind, id }) {
      if (kind === 'node') return showCard(store, id, world, alertUser)
      const item =
        kind === 'relations'
          ? world.resolve({ kind: 'node', target: id })
          : resources.resolve(kind, id)
      const dialog = modal(item.name)
      const surface = el('div', 'fixture')
      if (item.thumbnail) {
        const img = el('img')
        img.src = item.thumbnail
        img.alt = item.name
        surface.append(img)
      }
      surface.append(
        el('p', '', kind === 'relations' ? 'Отношения · учебная подстановка' : item.summary),
        el('small', '', 'ID · ' + id),
      )
      dialog.append(surface)
    },
  })
  const first = () => world.list().find((n) => n.kind === 'scene')?.id
  const scenario = scenarioContent({
    world,
    changed: change,
    cover: first(),
    contextFor: (areaId) => (contexts[areaId] ??= initialContext(first())),
  })
  const catalog = {
    id: catalogType,
    name: 'Библиотека',
    icon: () => icon('LibraryBig'),
    category: 'Подготовка',
    create() {
      const box = el('div', 'host-catalog')
      function redraw() {
        box.replaceChildren(
          el('h2', '', 'Библиотека мира'),
          el('p', '', 'Перетащите объект на полотно.'),
        )
        for (const item of world.list()) {
          const b = button(
            'Открыть · ' + item.name,
            glyph(item),
            () =>
              item.kind === 'scene'
                ? alertUser('Перетащите сцену в текст или откройте её в разделе «Полотна».')
                : world.open({ kind: item.kind, target: item.id }),
            item.name,
          )
          b.draggable = true
          b.ondragstart = (e) => transfer(e, { kind: item.kind, target: item.id }, item.name)
          box.append(b)
        }
      }
      redraw()
      mounted.set(box, { dispose: world.subscribe(redraw) })
      return box
    },
    dispose(root) {
      mounted.get(root)?.dispose()
      mounted.delete(root)
    },
  }
  const renderer = new DockRenderer(document.getElementById('layout'), core, {
    contents: [scenario, catalog],
    theme: 'light',
    openWindow: false,
    onError: alertUser,
    canCommand: (t) => !['attach', 'detach', 'newWindow', 'copy'].includes(t),
    controllerPositions: { expanded: { align: 'center', side: 'top' } },
    appearance: { sizes: { radius: 6, notchRadius: 7, notchDepth: 30, gutter: 6 } },
    onSplit: () => scenarioType,
  })
  let last = core.serialize()
  const offCore = core.subscribe(() => {
    const json = core.serialize()
    if (last !== json) {
      last = json
      change()
    }
  })
  const offStore = store.subscribe(null, () => change())
  function active() {
    const areas = core.layout.areas
    return (
      areas.find((a) => a.id === renderer.activeId) ?? areas.find((a) => !a.collapsed) ?? areas[0]
    )
  }
  return {
    history: (redo) => renderer.run({ type: redo ? 'redo' : 'undo' }),
    add() {
      const area = active()
      if (!area.content && !area.child)
        return renderer.run({ type: 'replaceContentReference', id: area.id, content: scenarioType })
      const { left, right, top, bottom } = area.rect
      return renderer.run({
        type: 'split',
        id: area.id,
        newId: uid(),
        side: right - left >= 640 || bottom - top < 540 ? 'right' : 'bottom',
        content: scenarioType,
      })
    },
    reopen() {
      const present = new Set()
      function collect(layout) {
        for (const a of layout.areas) {
          present.add(a.id)
          if (a.child) collect(a.child)
        }
      }
      collect(core.layout)
      const closed = Object.entries(contexts).filter(([id]) => !present.has(id))
      if (!closed.length) return alertUser('Нет закрытых доков сценария')
      const dialog = modal('Вернуть закрытый док')
      const choices = el('div', 'host-catalog')
      for (const [id, context] of closed) {
        const title =
          world.resolve({ kind: 'scene', target: context.target })?.name ?? 'Полотно недоступно'
        const draft = context.pages[context.target]?.[context.mode]?.draft
        choices.append(
          button(
            title,
            'BookOpen',
            () => {
              const area = active()
              const ok = renderer.run({
                type: 'split',
                id: area.id,
                newId: id,
                side: 'right',
                content: scenarioType,
              }).ok
              if (ok) dialog.close()
            },
            title + ' · ' + (draft ? 'с черновиком · ' : '') + id.slice(0, 6),
          ),
        )
      }
      dialog.append(choices)
    },
    nest() {
      renderer.run({ type: 'nest', id: active().id, layout: layout(uid()) })
    },
    text() {
      const id = contexts[active().id]?.target
      if (!id) return alertUser('Сначала откройте полотно')
      const dialog = modal('Текст для игроков · предпросмотр')
      dialog.append(
        el(
          'div',
          'fixture',
          el('p', '', 'Локальный просмотр. Публикация не выполняется.'),
          el('pre', '', world.project(id).text || 'Нет разрешённых фрагментов.'),
        ),
      )
    },
    destroy() {
      offCore()
      offStore()
      renderer.destroy()
    },
  }
}
