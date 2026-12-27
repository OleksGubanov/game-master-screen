import {
  createElement,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  TextQuote,
  List,
  ListOrdered,
  Link2,
  Search,
  Plus,
  PanelLeft,
  ChevronDown,
  ChevronUp,
  Minus,
  X,
  NotebookPen,
  BookOpen,
  LibraryBig,
  FileText,
  Map,
  Image,
  UserRound,
  GripVertical,
  Trash2,
  MoveUp,
  MoveDown,
  ArrowUpRight,
  Unlink,
  UserRoundPlus,
  Check,
  Pencil,
  Eye,
  ListTree,
  StickyNote,
  BookMarked,
  Rows3,
  Network,
  TriangleAlert,
  FilePlus2,
  Copy,
  Folder,
  Save,
  CloudCheck,
  Download,
  Upload,
  Columns2,
  RotateCcw,
  Layers,
  RefreshCw,
} from 'lucide'
const icons = {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  TextQuote,
  List,
  ListOrdered,
  Link2,
  Search,
  Plus,
  PanelLeft,
  ChevronDown,
  ChevronUp,
  Minus,
  X,
  NotebookPen,
  BookOpen,
  LibraryBig,
  FileText,
  Map,
  Image,
  UserRound,
  GripVertical,
  Trash2,
  MoveUp,
  MoveDown,
  ArrowUpRight,
  Unlink,
  UserRoundPlus,
  Check,
  Pencil,
  Eye,
  ListTree,
  StickyNote,
  BookMarked,
  Rows3,
  Network,
  TriangleAlert,
  FilePlus2,
  Copy,
  Folder,
  Save,
  CloudCheck,
  Download,
  Upload,
  Columns2,
  RotateCcw,
  Layers,
  RefreshCw,
}
export const icon = (name, size = 17) =>
  createElement(icons[name], {
    width: size,
    height: size,
    'stroke-width': 1.8,
    'aria-hidden': true,
  })
export function el(tag, cls = '', ...kids) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  n.append(...kids.filter((x) => x != null))
  return n
}
export function button(title, symbol, action, text = '', cls = '') {
  const b = el('button', cls, symbol ? icon(symbol) : null, text)
  b.type = 'button'
  b.title = title
  b.setAttribute('aria-label', title)
  b.onclick = action
  return b
}
export function input(title, value = '', placeholder = '') {
  const field = el('input')
  field.value = value
  field.setAttribute('aria-label', title)
  field.placeholder = placeholder
  return field
}
export function select(title, values, initial) {
  const field = el('select')
  field.setAttribute('aria-label', title)
  field.title = title
  for (const [key, label] of Object.entries(values)) field.add(new Option(label, key))
  field.value = initial
  return field
}
export function label(text, control) {
  return el('label', 'sc-label', text, control)
}
export const glyph = (item) =>
  ({ scene: 'BookOpen', map: 'Map', media: 'Image', node: 'UserRound' })[item.kind]
