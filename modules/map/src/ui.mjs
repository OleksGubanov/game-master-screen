import {
  createElement,
  Map as MapIcon,
  MousePointer2,
  Hand,
  Ruler,
  Focus,
  Plus,
  Minus,
  ChevronDown,
  Undo2,
  Redo2,
  Layers3,
  Users,
  MapPin,
  Sun,
  Eye,
  EyeOff,
  PenLine,
  CloudFog,
  Mountain,
  Monitor,
  Upload,
  Download,
  DoorOpen,
  Settings2,
  PanelRightClose,
  PanelRightOpen,
  Compass,
  Trash2,
  Check,
  UserRound,
  Grid2X2,
  ArrowRight,
  X,
  Shield,
  Copy,
  Link,
  RotateCcw,
  Maximize2,
  SquareStack,
  FileJson,
  Move,
  Image,
  BookOpen,
  HelpCircle,
  Lock,
  Unlock,
  Crosshair,
  Save,
  RefreshCw,
  FilePlus2,
  ZoomIn,
  LayoutPanelLeft,
  Circle,
  Square,
  Slash,
  Type,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from 'lucide'
const icons = {
  Map: MapIcon,
  MousePointer2,
  Hand,
  Ruler,
  Focus,
  Plus,
  Minus,
  ChevronDown,
  Undo2,
  Redo2,
  Layers3,
  Users,
  MapPin,
  Sun,
  Eye,
  EyeOff,
  PenLine,
  CloudFog,
  Mountain,
  Monitor,
  Upload,
  Download,
  DoorOpen,
  Settings2,
  PanelRightClose,
  PanelRightOpen,
  Compass,
  Trash2,
  Check,
  UserRound,
  Grid2X2,
  ArrowRight,
  X,
  Shield,
  Copy,
  Link,
  RotateCcw,
  Maximize2,
  SquareStack,
  FileJson,
  Move,
  Image,
  BookOpen,
  HelpCircle,
  Lock,
  Unlock,
  Crosshair,
  Save,
  RefreshCw,
  FilePlus2,
  ZoomIn,
  LayoutPanelLeft,
  Circle,
  Square,
  Slash,
  Type,
  GripVertical,
  ArrowUp,
  ArrowDown,
}
export function el(parent, tag = 'div', cls = '', text) {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  parent?.append(e)
  return e
}
export function icon(p, name, size = 17) {
  const node = createElement(icons[name], {
    width: size,
    height: size,
    'stroke-width': 1.85,
    'aria-hidden': true,
  })
  p.append(node)
  return node
}
export function toast(value) {
  const target = document.querySelector('#notice')
  target.textContent = value instanceof Error ? value.message : value
  target.hidden = false
  clearTimeout(target.timer)
  target.timer = setTimeout(() => (target.hidden = true), 3700)
}
export function attempt(fn) {
  try {
    const result = fn()
    result?.catch?.(toast)
  } catch (e) {
    toast(e)
  }
}
export function button(p, title, symbol, fn, label = '', cls = '') {
  const b = el(p, 'button', 'mw-btn ' + cls)
  b.type = 'button'
  b.title = title
  b.setAttribute('aria-label', title)
  if (symbol) icon(b, symbol)
  if (label) el(b, 'span', '', label)
  b.onclick = (e) => attempt(() => fn(e, b))
  return b
}
export const action = (p, label, symbol, fn, cls) => button(p, label, symbol, fn, label, cls)
export const row = (p, cls = '') => el(p, 'div', 'mw-row ' + cls)
export const section = (p, title) => el(p, 'h3', 'mw-heading', title)
export const hint = (p, text) => el(p, 'p', 'mw-hint', text)
function control(p, title, tag) {
  const l = el(p, 'label', 'mw-field')
  el(l, 'span', '', title)
  const f = el(l, tag)
  f.setAttribute('aria-label', title)
  return f
}
export function input(p, title, value, onchange, min = -100000, max = 100000) {
  const f = control(p, title, 'input'),
    num = typeof value === 'number'
  f.type = num ? 'number' : 'text'
  if (num) {
    f.min = min
    f.max = max
    f.step = 'any'
  } else f.maxLength = 500
  f.value = value
  f.onchange = () =>
    attempt(() => {
      if (!f.checkValidity() || (num && !Number.isFinite(f.valueAsNumber))) {
        f.value = value
        throw Error('Диапазон от ' + min + ' до ' + max)
      }
      onchange(num ? f.valueAsNumber : f.value)
    })
  return f
}
export function check(p, title, value, fn) {
  const l = el(p, 'label', 'mw-check'),
    f = el(l, 'input')
  f.type = 'checkbox'
  f.checked = !!value
  el(l, 'span', '', title)
  f.onchange = () => attempt(() => fn(f.checked))
  return f
}
export function select(p, title, current, items, fn) {
  const f = control(p, title, 'select')
  for (const [value, name] of items) f.add(new Option(name, value))
  f.value = current ?? ''
  f.onchange = () => attempt(() => fn(f.value))
  return f
}
export function file(p, title, fn, accept = 'image/png,image/jpeg,image/webp') {
  const field = el(p, 'input')
  field.type = 'file'
  field.accept = accept
  field.hidden = true
  field.onchange = () =>
    attempt(() => {
      const f = field.files[0]
      field.value = ''
      if (f) return fn(f)
    })
  return action(p, title, 'Upload', () => field.click())
}
export function decode(url) {
  return new Promise((resolve, reject) => {
    const img = new globalThis.Image()
    img.onload = () =>
      img.width * img.height > 36000000 || img.width / img.height > 50 || img.height / img.width > 50
        ? reject(Error('Проверьте размер растра'))
        : resolve(img)
    img.onerror = () => reject(Error('Не удалось прочитать растр'))
    img.src = url
  })
}
export async function readMedia(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 25000000)
    throw Error('PNG, JPEG или WebP до 25 МБ')
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  return { url, img: await decode(url) }
}
// Electron has no window.prompt. Keep input in the private host document.
export function ask(title, value = '') {
  return new Promise((resolve) => {
    const box = el(document.body, 'dialog', 'mw-ask'),
      form = el(box, 'form')
    form.method = 'dialog'
    const field = control(form, title, 'input')
    field.maxLength = 200
    field.value = value
    const line = row(form)
    action(line, 'Отмена', null, () => box.close())
    const ok = el(line, 'button', 'mw-btn primary', 'Готово')
    ok.type = 'submit'
    ok.value = 'ok'
    box.onclose = () => {
      box.remove()
      resolve(box.returnValue === 'ok' ? field.value.trim() : null)
    }
    box.showModal()
    field.select()
  })
}
