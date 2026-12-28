// Only the already masked, composited public image crosses this boundary.
// A rectangle names its exact confirmed base, never a map or game object.
export function fullFrame({ width, height, data }) {
  return { width, height, x: 0, y: 0, w: width, h: height, base: 0, bytes: data.buffer }
}

export function changedRegion(next, previous, base) {
  const { width, height } = next
  if (!previous || !base || previous.width !== width || previous.height !== height) return next
  const a = new Uint32Array(previous.bytes),
    b = new Uint32Array(next.bytes)
  let left = width,
    right = -1,
    top = height,
    bottom = -1
  for (let y = 0, start = 0; y < height; y++, start += width) {
    let x = 0
    while (x < width && a[start + x] === b[start + x]) x++
    if (x === width) continue
    left = Math.min(left, x)
    x = width - 1
    while (x > right && a[start + x] === b[start + x]) x--
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = y
  }
  // Even an unchanged projection receives a real render acknowledgement.
  if (right < 0) left = right = top = bottom = 0
  const w = right - left + 1,
    h = bottom - top + 1
  if (w * h >= width * height * 0.75) return next
  const out = new Uint32Array(w * h)
  for (let y = 0; y < h; y++) {
    const from = (y + top) * width + left
    out.set(b.subarray(from, from + w), y * w)
  }
  return { width, height, x: left, y: top, w, h, base, bytes: out.buffer }
}

export const rasterOf = (scene) =>
  scene?.layers.length === 1 && scene.layers[0].type === 'pixels' ? scene.layers[0].value : null

// A missing, expired or differently sized base must never be patched.
export function paintFrame(frame, canvas, revision) {
  const { width, height, w, h, x, y, base, bytes } = frame
  if (base && (!canvas || revision !== base || canvas.width !== width || canvas.height !== height))
    throw Error('Предыдущий кадр недоступен')
  if (!canvas || canvas.width !== width || canvas.height !== height) {
    canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
  }
  const pixels = new ImageData(new Uint8ClampedArray(bytes), w, h)
  canvas.getContext('2d', { alpha: false }).putImageData(pixels, x, y)
  return canvas
}
