import { readZip, ImportError } from './archive'

self.onmessage = async ({ data: { file, budget } }) => {
  try {
    const result = readZip(new Uint8Array(await file.arrayBuffer()), budget)
    const buffers = Object.values(result.result).map(a => a.buffer as ArrayBuffer)
    self.postMessage(result, { transfer: [...new Set(buffers)] })
  } catch (error) {
    self.postMessage({ error: error instanceof ImportError ? error.message : 'Повреждённый ZIP' })
  }
}
