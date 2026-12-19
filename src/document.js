'use strict'

// Файл приключения принадлежит главному процессу. Интерфейс не задаёт путь записи.
const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

const { maxSize: limit } = require('./storage')
function checkName(file) {
  if (path.extname(file).toLowerCase() !== '.gmadv' || !path.isAbsolute(file))
    throw Error('Выберите файл .gmadv')
}

async function revision(file) {
  try {
    const s = await fs.lstat(file, { bigint: true })
    if (!s.isFile() || s.size >= limit) throw Error('Нужен обычный файл меньше 512 МиБ')
    return [s.ino, s.size, s.mtimeNs].join('/')
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

async function readDocument(file) {
  checkName(file)
  const version = await revision(file)
  if (!version) throw Error('Приключение перемещено или удалено')
  const bytes = await fs.readFile(file)
  if (await revision(file) !== version) throw Error('Файл изменился при чтении')
  return { bytes, version }
}

async function saveDocument(file, bytes, expected, backup) {
  checkName(file)
  if (!(bytes instanceof Uint8Array) || bytes.length < 22 || bytes.length >= limit ||
      Buffer.from(bytes.buffer, bytes.byteOffset, 4).readUInt32LE() !== 0x04034b50)
    throw Error('Некорректный пакет приключения')
  const tmp = path.join(path.dirname(file), '.' + randomUUID() + '.tmp')
  const handle = await fs.open(tmp, 'wx')
  try {
    try {
      await handle.writeFile(bytes)
      await handle.sync()
    } finally {
      await handle.close()
    }
    if (!(await fs.readFile(tmp)).equals(bytes)) throw Error('Ошибка проверки записи')
    if (await revision(file) !== expected)
      throw Error('Файл изменён на диске. Выберите «Сохранить как…»')
    if (expected && backup) {
      const previous = await readDocument(file)
      if (previous.version !== expected) throw Error('Файл изменён на диске')
      if (previous.bytes.equals(bytes)) return expected
      await backup(file, previous.bytes)
      if (await revision(file) !== expected) throw Error('Файл изменён во время сохранения')
    }
    await fs.rename(tmp, file)
    return await revision(file)
  } finally {
    await fs.rm(tmp, { force: true })
  }
}

module.exports = { readDocument, saveDocument, revision }
