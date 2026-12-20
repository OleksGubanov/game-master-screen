'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

const maxSize = 512 * 1024 * 1024
const maxRecent = 10
const maxCopies = 3

function profileMode(args, marker) {
  if (args.includes('--system-profile')) return false
  if (args.includes('--portable')) return true
  if (marker === null) return false
  if (!['portable', 'system'].includes(marker.trim())) throw Error('Проверьте portable.ini')
  return marker.trim() === 'portable'
}

// Переименовываем только полностью записанный файл в той же директории.
async function replace(file, data) {
  const tmp = path.join(path.dirname(file), '.' + randomUUID() + '.tmp')
  const handle = await fs.open(tmp, 'wx')
  try {
    try {
      await handle.writeFile(data)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(tmp, file)
  } finally {
    await fs.rm(tmp, { force: true })
  }
}

function sameFile(a, b) {
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

function storage(root) {
  const index = path.join(root, 'Документы.json')
  const copies = path.join(root, 'Резервные копии')
  const copyPath = id => {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Неизвестная копия')
    return path.join(copies, id + '.gmadv')
  }

  async function read() {
    try {
      const state = JSON.parse(await fs.readFile(index, 'utf8'))
      if (!Array.isArray(state.recent) || !Array.isArray(state.backups)) throw Error('Ошибка списка документов')
      return state
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
      return { recent: [], backups: [] }
    }
  }

  // Открытие, правка и очистка списка могут идти подряд из разных окон.
  let tail = Promise.resolve()
  function change(edit) {
    const operation = tail.then(async () => {
      const state = await read()
      const expired = await edit(state)
      await replace(index, JSON.stringify(state))
      for (const item of expired || []) await fs.rm(copyPath(item.id), { force: true }).catch(() => {})
    })
    tail = operation.catch(() => {})
    return operation
  }
  async function remember(file) {
    const id = randomUUID()
    await change(state => {
      state.recent = [{ id, file, time: Date.now() },
        ...state.recent.filter(item => !sameFile(item.file, file))].slice(0, maxRecent)
    })
    return id
  }
  function forget(id) {
    return change(state => {
      state.recent = state.recent.filter(item => id !== 'all' && item.id !== id)
    })
  }
  function backup(file, bytes) {
    return change(async state => {
      const id = randomUUID()
      await fs.mkdir(copies, { recursive: true })
      await replace(copyPath(id), bytes)
      state.backups.unshift({ id, file, time: Date.now(), size: bytes.length })
      const expired = state.backups.filter(item => sameFile(item.file, file)).slice(maxCopies)
      state.backups = state.backups.filter(item => !expired.includes(item))
      return expired
    })
  }
  async function lookup(id, type) {
    await tail
    const item = (await read())[type].find(item => item.id === id)
    if (!item) throw Error('Список изменился. Откройте его заново.')
    return type === 'recent' ? item.file : copyPath(item.id)
  }
  async function list() {
    await tail
    const state = await read()
    for (const item of [...state.recent, ...state.backups]) item.name = path.basename(item.file)
    return state
  }
  return { remember, forget, backup, lookup, list }
}

module.exports = { storage, profileMode, replace, maxSize }
