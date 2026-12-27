import { byKey, designation, textParts } from './model.mjs'
import { validImage } from './functions.mjs'

// This runs in the GM process. Grants and world IDs never cross the boundary.
// A grant names a concrete occurrence, not every field of the same type.
export function publicFrame(store, grant, renditions) {
  const node = store.get('nodes', grant?.id)
  if (!node || node.secret || grant.allowed !== true) return null
  const label = designation(node, { audience: 'public', label: grant.label ?? '' })
  const fields = []
  const link = (ref) => {
    if (!ref || ref.secret) return ''
    const visible = grant.links?.find((x) => x.id === ref.id && x.target === ref.target)
    const target = visible && store.get('nodes', ref.target)
    return target && !target.secret && typeof visible.label === 'string' ? visible.label : ''
  }
  for (const input of grant.fields ?? []) {
    const b = node.blocks.find((x) => x.id === input.block)
    if (!b || b.secret) continue
    const owner = input.record === undefined ? b : b.records?.find((x) => x.id === input.record)
    if (!owner || owner.secret) continue
    const f = byKey(owner, input.key)
    if (!f || f.secret || f.unknown || f.value === null) continue
    let value
    if (['integer', 'number', 'text', 'date', 'boolean'].includes(f.type)) value = f.value
    if (f.type === 'node') value = link(f.value) || undefined
    if (f.type === 'rich' || (f.type === 'text' && f.links))
      value = (f.type === 'rich' ? f.value : textParts(f))
        .map((part) =>
          typeof part === 'string'
            ? part
            : part.secret
              ? ''
              : part.kind === 'text'
                ? part.text
                : link(part),
        )
        .join('')
    if (['number', 'string', 'boolean'].includes(typeof value))
      fields.push({ label: typeof input.label === 'string' ? input.label : '', value })
  }
  const images = []
  for (const { block, picture } of grant.images ?? []) {
    const b = node.blocks.find((x) => x.id === block && x.kind === 'images')
    const item = b?.images.find((x) => x.id === picture)
    // The GM host supplies pixels freshly encoded for this immutable picture.
    // Original files may contain embedded comments, GPS and EXIF metadata.
    if (item && !item.secret && !b.secret) {
      const clean = renditions?.get(item)
      if (validImage(clean) && clean.startsWith('data:image/png;')) images.push(clean)
    }
  }
  return { label, fields, images }
}

// Send explicit snapshots only. A changed source invalidates the previous
// snapshot, even on Undo. New access always requires a new publish call.
export function publicSource(store, send, renditions) {
  let off = [],
    sequence = 0,
    closed = false
  function clear() {
    for (const stop of off) stop()
    off = []
  }
  function revoke() {
    if (closed) return
    clear()
    send({ sequence: ++sequence, frame: null })
  }
  return {
    publish(grant) {
      if (closed) return
      clear()
      let frame
      try {
        frame = publicFrame(store, grant, renditions)
        if (!frame) return revoke()
        const ids = new Set([grant.id, ...(grant.links ?? []).map((x) => x.target)])
        for (const id of ids) off.push(store.subscribe(id, revoke))
      } catch {
        return revoke()
      }
      send({ sequence: ++sequence, frame })
    },
    revoke,
    dispose() {
      revoke()
      closed = true
    },
  }
}
export function publicReceiver(render) {
  let latest = 0
  return ({ sequence, frame }) => {
    if (!Number.isSafeInteger(sequence) || sequence <= latest) return false
    latest = sequence
    render(frame)
    return true
  }
}
