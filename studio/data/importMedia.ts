import { unzipSync } from 'fflate'
import { media } from './io'
import type { Asset } from './model'

const MB = 1024 ** 2
const types: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  opus: 'audio/ogg',
  webm: 'video/webm',
  mp4: 'video/mp4',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
}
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
function fail(message = 'Повреждённый или неподдерживаемый ZIP'): never {
  throw new ImportError(message)
}
function parts(path: string) {
  const list = path.replaceAll('\\', '/').replace(/\/$/, '').split('/')
  if (
    list.length > 100 ||
    list.some((p) => !p.trim() || p === '.' || p === '..' || /[:\x00-\x1f]/.test(p))
  )
    fail('Недопустимый путь в архиве')
  return list
}
export function readZip(data: Uint8Array, budget = 256 * MB) {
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
    u16(end + 10) > 2500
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
      if (checks.has(name) || name in Object.prototype || name === 'format' || /\.gmsdesk$/i.test(name))
        fail('Повтор имени или проект GMS. Для проекта используйте «Открыть копию»')
      if ((size += entry.originalSize) > budget || entry.originalSize > 128 * MB || checks.size >= 2500)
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
export type InputFile = { file: File; path?: string }
export async function fromDrop(dt: DataTransfer) {
  const found: InputFile[] = []
  const roots = Array.from(dt.items)
    .map((x) => x.webkitGetAsEntry())
    .filter((x) => !!x)
  if (!roots.length) return Array.from(dt.files, (file) => ({ file }))
  async function visit(entry: FileSystemEntry) {
    if (found.length >= 2500) fail('Не более 2500 файлов')
    if (entry.isFile) {
      const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))
      found.push({ file, path: entry.fullPath.slice(1) })
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))
        if (!batch.length) break
        for (const child of batch) await visit(child)
      }
    }
  }
  for (const root of roots) await visit(root)
  return found
}
export async function readBatch(input: InputFile[], accept: Asset['kind'][], fallback = '') {
  const files: Asset[] = [],
    paths: string[] = [],
    pending: { file: File; folder: string }[] = []
  let skipped = 0,
    total = 0,
    count = 0
  function add(f: File, path: string) {
    if (++count > 2500) fail('Не более 2500 записей')
    const route = parts(path)
    if (path.endsWith('/')) {
      paths.push(route.join(' / '))
      return
    }
    const name = route.pop()!
    const type =
      types[name.split('.').at(-1)!.toLowerCase()] ||
      (/^(audio|video)\/[a-z0-9.+-]+$/i.test(f.type) || /^image\/(gif|jpeg|webp|png)$/i.test(f.type)
        ? f.type
        : '')
    if (typeof type !== 'string' || !accept.includes(type.split('/')[0] as Asset['kind']) || !f.size) {
      skipped++
      return
    }
    pending.push({ file: new File([f], name, { type }), folder: route.join(' / ') || fallback })
  }
  if (input.length > 2500) fail('Не более 2500 файлов')
  for (const { file, path } of input) {
    const relative = path || file.webkitRelativePath || file.name
    if (/\.gmsdesk$/i.test(file.name)) fail('Откройте проект через «Проекты → Открыть копию»')
    if (file.size > 256 * MB) fail('Слишком большой файл')
    if (/\.zip$/i.test(file.name)) {
      const { result, size } = readZip(new Uint8Array(await file.arrayBuffer()), 256 * MB - total)
      total += size
      const prefix = relative.slice(0, relative.lastIndexOf('/') + 1)
      for (const [name, bytes] of Object.entries(result))
        add(new File([new Uint8Array(bytes)], name), prefix + name)
    } else {
      total += file.size
      if (total > 256 * MB || file.size > 128 * MB)
        fail('Лимит 128 МиБ на файл и 256 МиБ за один импорт')
      add(file, relative)
    }
  }
  if (!pending.length && !paths.length) fail('Нет подходящих файлов')
  try {
    for (const { file, folder } of pending) files.push(await media(file, folder))
    return { files, paths, skipped }
  } catch (e) {
    revoke(files)
    throw e
  }
}
export function revoke(files: Asset[]) {
  for (const a of files) if (a.binary) URL.revokeObjectURL(a.src)
}
