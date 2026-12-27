import { identity } from './model.js'
const symbols = { person: '♟', place: '⌖', item: '◆', quest: '⚑', event: '◷' }
export function appearance(n) {
  const a = identity(n).appearance
  return { icon: a?.icon || symbols[n.category] || '◈', image: a?.image }
}
