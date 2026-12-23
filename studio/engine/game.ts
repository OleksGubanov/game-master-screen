import { active, clamp, type Book, type Pos, type Actor } from '../data/model'

// Commands receive a draft of the project. No dependence on a renderer or a player window.
export function damage(book: Book, actor: Actor, delta: number) {
  const { r } = active(book)
  r.hp[actor.id] = clamp((r.hp[actor.id] ?? actor.hp) + delta, 0, actor.hp)
}
export function combat(book: Book) {
  const { party, r } = active(book)
  if (r.turn && party.some((x) => x.id === r.turn)) {
    r.turn = ''
    r.round = 0
    r.initiative = {}
    return
  }
  if (party.length === 0) return
  party.forEach((a) => {
    r.initiative[a.id] = 1 + Math.floor(Math.random() * 20) + a.bonus
  })
  r.turn = active(book).party[0].id
  r.round = 1
}
export function nextTurn(book: Book) {
  const { party, r } = active(book)
  if (!r.turn || !party.length) return
  const i = (party.findIndex((a) => a.id === r.turn) + 1) % party.length
  r.turn = party[i].id
  if (i === 0) r.round++
}
export function membership(book: Book, id: string, author: boolean) {
  const { s, r } = active(book)
  const ids = author ? s.actors : (r.cast?.[s.id] ?? s.actors)
  const next = ids.includes(id) ? ids.filter((a) => a !== id) : [...ids, id]
  if (author) {
    s.actors = next
    if (r.cast) delete r.cast[s.id]
  } else {
    ;(r.cast ??= {})[s.id] = next
  }
  if (!next.includes(r.turn)) {
    r.turn = ''
    r.round = 0
    r.initiative = {}
  }
}
export function moveToken(book: Book, id: string, pos: Pos, author: boolean) {
  const { v, r } = active(book)
  const point = v.points.find((p) => p.id === id)
  if (!point) return
  if (author) {
    point.x = pos.x
    point.y = pos.y
    delete r.positions[id]
  } else if (point.actor) r.positions[id] = pos
}
