import { surface } from './render.mjs'

self.onmessage = ({ data: { map, light, hour, source, overlay } }) => {
  try {
    const sources = new Map([[map.terrain.source, source]])
    const { r, shade, mask, covered, lit } = surface(map, light, hour, sources, overlay)
    const shadeImage = shade.transferToImageBitmap()
    const maskImage = mask.transferToImageBitmap()
    self.postMessage({ r, shade: shadeImage, mask: maskImage, covered, lit, overlay }, [
      r.z.buffer,
      covered.buffer,
      shadeImage,
      maskImage,
    ])
  } catch {
    self.postMessage(null)
  } finally {
    source?.close()
  }
}
