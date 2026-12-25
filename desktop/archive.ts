import { crc32, inflateRawSync } from 'node:zlib'
import { zipSync, type Zippable } from 'fflate'
import { z } from 'zod'
import { digest, fileLimit, keySchema, MiB } from './media'

export const projectName = z.string().trim().min(1).max(180).regex(/^[^\x00-\x1f]+$/)
export const projectLimit = 32 * MiB
export const payloadLimit = 256 * MiB
export const archiveLimit = payloadLimit + 2 * MiB
const manifestLimit = 1 * MiB
const countLimit = 4096
const manifest = z.strictObject({
  format: z.literal('GMS.Foundation'), version: z.literal(1), name: projectName,
  revision: z.int().nonnegative(), projectHash: keySchema,
  files: z.array(keySchema).max(countLimit),
})

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Неверный формат, объём или контрольная сумма архива GMS')
}
export function checkBudget(projectBytes: number, count: number, mediaSize: number) {
  if (projectBytes > projectLimit || count > countLimit || projectBytes + mediaSize > payloadLimit)
    throw new Error('Превышен объём проекта. До 32 МиБ данных и 4096 ресурсов, всего до 256 МиБ')
}

export function pack(name: string, revision: number, json: string, files: Map<string, Buffer>): Buffer {
  const data = Buffer.from(json)
  checkBudget(data.length, files.size, Array.from(files.values()).reduce((acc, f) => acc + f.length, 0))
  const meta = manifest.parse({format:'GMS.Foundation', version:1, name, revision, projectHash:digest(data), files:[...files.keys()]})
  const entries: Zippable = { 'manifest.json': Buffer.from(JSON.stringify(meta)), 'project.json': data }
  for (const [key, bytes] of files) entries['media/' + key] = [bytes, {level:0}]
  return Buffer.from(zipSync(entries, {level:6,mtime:new Date()}).buffer as ArrayBuffer)
}

// Accept only the ZIP subset written by pack. Nothing is extracted to a pathname.
// Check both directories before inflation, including duplicate or overlapping entries.
function readEntries(b: Buffer) {
  const eocd = b.length - 22
  check(eocd > 0 && b.length <= archiveLimit && b.readUInt32LE(eocd) === 0x06054b50)
  const count = b.readUInt16LE(eocd + 10)
  const start = b.readUInt32LE(eocd + 16)
  check(count >= 2 && count <= countLimit + 2 && b.readUInt16LE(eocd + 8) === count &&
    b.readUInt32LE(eocd + 4) === 0 && b.readUInt16LE(eocd + 20) === 0 &&
    start + b.readUInt32LE(eocd + 12) === eocd)
  let pos = start, local = 0, total = 0
  const directory = new Map<string, { body: Buffer, method: number, length: number, crc: number }>()
  for (let i = 0; i < count; i++) {
    check(pos + 46 <= eocd && b.readUInt32LE(pos) === 0x02014b50 &&
      b.readUInt32LE(pos + 42) === local && local + 30 <= start && b.readUInt32LE(local) === 0x04034b50)
    const nameLength = b.readUInt16LE(pos + 28)
    check(nameLength <= 70 && b.readUInt32LE(pos + 30) === 0 && b.readUInt16LE(pos + 34) === 0 &&
      b.readUInt32LE(pos + 38) === 0 && (b.readUInt16LE(pos + 8) & ~6) === 0)
    const header = b.subarray(pos + 6, pos + 32)
    const bytes = b.subarray(pos + 46, pos + 46 + nameLength)
    check(header.equals(b.subarray(local + 4, local + 30)) && bytes.equals(b.subarray(local + 30, local + 30 + nameLength)))
    const name = bytes.toString('latin1')
    check(/^(manifest\.json|project\.json|media\/[0-9a-f]{64})$/.test(name) && !directory.has(name))
    const method = b.readUInt16LE(pos + 10), crc = b.readUInt32LE(pos + 16)
    const compressed = b.readUInt32LE(pos + 20), length = b.readUInt32LE(pos + 24)
    const max = name === 'project.json' ? projectLimit : name === 'manifest.json' ? manifestLimit : fileLimit
    check((method === 0 || method === 8) && compressed > 0 && length > 0 && length <= max)
    if (name !== 'manifest.json') total += length
    local += 30 + nameLength
    check(total <= payloadLimit && local + compressed <= start)
    directory.set(name, { body:b.subarray(local, local + compressed), method, length, crc })
    local += compressed
    pos += 46 + nameLength
  }
  check(pos === eocd && local === start)
  const entries = new Map<string, Buffer>()
  for (const [name, { body, method, length, crc }] of directory) {
    const data = method === 8 ? inflateRawSync(body, { maxOutputLength:length }) : body
    check(data.length === length && crc32(data) === crc)
    entries.set(name, data)
  }
  return entries
}

export function unpack(b: Buffer) {
  const entries = readEntries(b)
  const decode = (name: string) => JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(entries.get(name)))
  const meta = manifest.parse(decode('manifest.json'))
  const payload = entries.get('project.json')
  check(payload && digest(payload) === meta.projectHash && entries.size === meta.files.length + 2)
  const files = new Map<string, Buffer>()
  for (const key of meta.files) {
    const file = entries.get('media/' + key)
    check(file && !files.has(key) && digest(file) === key)
    files.set(key, file)
  }
  return { name:meta.name, data:decode('project.json') as unknown, files }
}
