import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'
import { z } from 'zod'
import type { FileInfo } from '../src/host'

export const MiB = 1024 * 1024
export const fileLimit = 64 * MiB
export const keySchema = z.string().regex(/^[0-9a-f]{64}$/)
export const fileName = z.string().min(1).max(255).regex(/^[^/\\\x00-\x1f]+$/)
export const fileSchema = z.strictObject({
  key: keySchema, name: fileName, size: z.int().positive().max(fileLimit), mime: z.string().min(1).max(80),
})
export const digest = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')

function dimensions(width: number, height: number) {
  if (width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 32 * MiB)
    throw new Error('Изображение пусто или превышает 32 Мп либо 16384 px по стороне')
  return { width, height }
}
const damaged = () => new Error('Изображение повреждено или формат не поддерживается')

export function pngSize(b: Buffer) {
  if (b.length < 45 || b.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      b.readUInt32BE(8) !== 13 || b.toString('latin1', 12, 16) !== 'IHDR') throw damaged()
  const size = dimensions(b.readUInt32BE(16), b.readUInt32BE(20))
  let hasPixels = false
  for (let i = 8; i + 12 <= b.length;) {
    const end = i + 12 + b.readUInt32BE(i)
    if (end > b.length || crc32(b.subarray(i + 4, end - 4)) !== b.readUInt32BE(end - 4)) throw damaged()
    const chunk = b.toString('latin1', i + 4, i + 8)
    if (chunk === 'IDAT') hasPixels = true
    if (chunk === 'IEND') {
      if (!hasPixels || end !== b.length || end !== i + 12) throw damaged()
      return size
    }
    i = end
  }
  throw damaged()
}

function jpegSize(b: Buffer) {
  if (b.readUInt16BE(b.length - 2) !== 0xffd9) throw damaged()
  for (let i = 2; i + 9 < b.length;) {
    if (b[i++] !== 0xff) throw damaged()
    while (b[i] === 0xff) i++
    const tag = b[i++]
    if (tag === 0xda || i + 8 > b.length) throw damaged()
    const length = b.readUInt16BE(i)
    if (length < 2 || i + length > b.length) throw damaged()
    if ([0xc0, 0xc1, 0xc2].includes(tag)) return dimensions(b.readUInt16BE(i + 5), b.readUInt16BE(i + 3))
    i += length
  }
  throw damaged()
}

function webpSize(b: Buffer) {
  if (b.length < 30 || b.readUInt32LE(4) + 8 !== b.length) throw damaged()
  switch (b.toString('latin1', 12, 16)) {
    case 'VP8X': return dimensions(1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3))
    case 'VP8 ': return dimensions(b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383)
    case 'VP8L': return dimensions((b.readUInt32LE(21) & 16383) + 1, ((b.readUInt32LE(21) >>> 14) & 16383) + 1)
    default: throw damaged()
  }
}

export type DecodeMedia = (data: Uint8Array, mime: string) => Promise<boolean>

// The sandboxed decoder must also accept an image before it is registered.
export async function inspectFile(name: string, b: Buffer, decode: DecodeMedia): Promise<FileInfo> {
  fileName.parse(name)
  if (!b.length || b.length > fileLimit) throw new Error('Пустой файл или превышен предел 64 МиБ')
  const sig = (text: string, at = 0) => b.toString('latin1', at, at + text.length) === text
  let mime: string
  if (sig('\x89PNG')) {
    pngSize(b)
    mime = 'image/png'
  } else if (sig('\xff\xd8\xff')) {
    jpegSize(b)
    mime = 'image/jpeg'
  } else if (sig('RIFF') && sig('WEBP', 8)) {
    webpSize(b)
    mime = 'image/webp'
  } else if ((sig('GIF87a') || sig('GIF89a')) && b.length >= 14 && b.at(-1) === 0x3b) {
    dimensions(b.readUInt16LE(6), b.readUInt16LE(8))
    mime = 'image/gif'
  } else if (sig('RIFF') && sig('WAVE', 8) && b.length >= 44 && b.readUInt32LE(4) + 8 <= b.length) {
    mime = 'audio/wav'
  } else if (b.length > 42 && sig('fLaC')) mime = 'audio/flac'
  else if (b.length > 32 && sig('OggS') && (b.indexOf('OpusHead', 27) === 28 || b.indexOf('vorbis', 27) === 29)) mime = 'audio/ogg'
  else if (b.length > 32 && sig('ftyp', 4) && /\.m4a$/i.test(name)) mime = 'audio/mp4'
  else if (b.length > 32 && (sig('ID3') || (b[0] === 255 && (b[1] & 0xe6) === 0xe2))) mime = 'audio/mpeg'
  else if (sig('%PDF-') && b.subarray(-1024).includes('%%EOF')) mime = 'application/pdf'
  else if (/\.(txt|md|markdown)$/i.test(name) && !b.includes(0)) {
    new TextDecoder('utf-8', {fatal:true}).decode(b)
    mime = /\.txt$/i.test(name) ? 'text/plain' : 'text/markdown'
  } else throw new Error('Формат файла не распознан. Используйте PNG, JPEG, WebP, GIF, MP3, Ogg, WAV, FLAC, M4A, PDF или текст UTF-8')
  if ((mime.startsWith('image/') || mime.startsWith('audio/')) && !await decode(b, mime))
    throw new Error('Не удалось декодировать медиафайл')
  return { name, key: digest(b), mime, size: b.length }
}
