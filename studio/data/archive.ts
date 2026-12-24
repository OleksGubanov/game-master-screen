import {unzipSync} from 'fflate'
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
function crc(data: Uint8Array) {
  let n = -1
  for (const v of data) n = crcTable[(n ^ v) & 255] ^ (n >>> 8)
  return ~n >>> 0
}
export class ImportError extends Error {}
export function fail(message = 'Повреждённый или неподдерживаемый ZIP'): never {
  throw new ImportError(message)
}
export function parts(path: string) {
  const list = path.replaceAll('\\', '/').replace(/\/$/, '').split('/')
  if (
    list.length > 100 ||
    list.some((p) => !p.trim() || p === '.' || p === '..' || /[:\x00-\x1f]/.test(p))
  )
    fail('Недопустимый путь в архиве')
  return list
}
export function readZip(data: Uint8Array, budget = 760 * 1024 ** 2,project=false) {
  const limit=project?5000:2500
  // Standard single-volume ZIP only. fflate does not check entry CRCs.
  const d = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const u32 = (i: number) => d.getUint32(i, true),
    u16 = (i: number) => d.getUint16(i, true)
  let end = data.length - 22
  while (end >= 0 && end >= data.length - 65557 && u32(end) !== 0x06054b50) end--
  if (
    end < 0 ||
    end < data.length - 65557 ||
    end + 22 + u16(end + 20) !== data.length ||
    u32(end + 4) !== 0 ||
    u16(end + 10) > limit
  )
    fail()
  let offset = u32(end + 16),
    size = 0
  const checks = new Map<string, number>()
  const result = unzipSync(data, {
    filter(entry) {
      if (
        offset + 46 > end ||
        u32(offset) !== 0x02014b50 ||
        u16(offset + 8) & 1 ||
        ![0, 8].includes(entry.compression)
      )
        fail()
      if (!entry.compression && entry.size !== entry.originalSize) fail()
      const name = entry.name
      parts(name)
      if (checks.has(name) || name in Object.prototype || (!project && (name === 'format' || /\.gmsdesk$/i.test(name))))
        fail('Повтор имени или проект GMS. Для проекта используйте «Открыть копию»')
      if ((size += entry.originalSize) > budget || checks.size >= limit)
        fail('Превышен лимит распаковки')
      checks.set(name, u32(offset + 16))
      offset += 46 + u16(offset + 28) + u16(offset + 30) + u16(offset + 32)
      return true
    },
  })
  if (offset !== end || !checks.size) fail()
  for (const [name, sum] of checks) if (!result[name] || crc(result[name]) !== sum) fail()
  return { result, size }
}
