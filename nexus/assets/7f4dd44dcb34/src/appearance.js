import { identity } from './model.js'
export function appearance(n) {
  const a = identity(n).appearance
  return { icon: a?.icon || '◈', image: a?.image }
}
