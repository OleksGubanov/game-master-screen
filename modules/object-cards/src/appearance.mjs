import { identity } from './model.mjs'
export function appearance(n) {
  const a = identity(n).appearance
  return { icon: a?.icon || '◈', image: a?.image }
}
