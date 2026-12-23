import { silence } from './engine/audio'
import { execute, type CommandWindow } from './engine/commands'
import { get, open, say, update } from './engine/session'

// A board owns its unfinished gesture and tool state. Only one pane receives a key.
type MapHandler = (code: string) => (() => void) | undefined
const maps = new WeakMap<Element, MapHandler>()
export function registerMap(canvas: HTMLElement, handle: MapHandler) {
  const pane = canvas.closest('.pane')
  if (!pane) return
  maps.set(pane, handle)
  return () => {
    maps.delete(pane)
  }
}

function journal() {
  const field = document.querySelector<HTMLTextAreaElement>('.composer textarea')
  if (field) field.focus()
  else {
    open('journal')
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('dialog textarea')?.focus())
  }
}

function route(e: KeyboardEvent, source: CommandWindow, fullscreen?: () => void) {
  const { altKey, ctrlKey, shiftKey, metaKey, code } = e
  const alt = altKey && !ctrlKey && !shiftKey && !metaKey
  const ctrl = ctrlKey && !altKey && !shiftKey && !metaKey
  const plain = !altKey && !ctrlKey && !shiftKey && !metaKey
  // Suppress browser defaults on repeats without repeating a command.
  const once = (run: () => void) => {
    if (!e.repeat) run()
    return true
  }
  if (alt && code === 'KeyH') return once(() => execute({ id: 'screen.hide' }, source))
  if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return false
  if (source === 'player') {
    if (alt && code === 'Enter' && fullscreen) return once(fullscreen)
    return false
  }
  if (ctrl && code === 'KeyS') return once(() => execute({ id: 'project.save' }))
  if (alt && code === 'KeyM') return once(() => {
    silence()
    update({ videoAudio: false })
    say('Звуки сцены остановлены')
  })
  const { modal, edit, max } = get()
  if (modal || document.querySelector('dialog[open]')) return false
  if (plain && code === 'F1') return once(() => open('help'))
  const focus = document.activeElement
  const fields = 'input,textarea,select,[contenteditable]'
  if (focus?.closest(fields) || (e.target as Element)?.closest?.(fields)) return false

  const gesture = document.querySelector('.canvas[data-gesture]')?.closest('.pane')
  if (plain) {
    const pane = gesture ?? focus?.closest('[data-area="map"]') ??
      document.querySelector('[data-area="map"]:hover')
    const action = pane && maps.get(pane)?.(code)
    if (action) return once(action)
  }
  if (gesture) return false
  if ((ctrl && code === 'KeyY') || (ctrlKey && shiftKey && !metaKey && !altKey && code === 'KeyZ'))
    return once(() => execute({ id: 'history.redo' }))
  if (ctrl && code === 'KeyZ') return once(() => execute({ id: 'history.undo' }))
  if (alt && /^Digit[1-9]$/.test(code))
    return once(() => execute({ id: 'map.toggleVisibility', shortcut: Number(code.slice(-1)) }))
  if (alt && code === 'KeyT') return once(() => open('outline'))
  if (alt && code === 'KeyJ') return once(journal)
  if (plain && code === 'F2') return once(() => update({ edit: !edit }))
  if (plain && code === 'Escape' && max) return once(() => update({ max: '' }))
  return false
}

export function installShortcuts(w: Window, source: CommandWindow, fullscreen?: () => void) {
  w.addEventListener('keydown', (e) => {
    if (!route(e, source, fullscreen)) return
    e.preventDefault()
    e.stopPropagation()
  }, true)
}
