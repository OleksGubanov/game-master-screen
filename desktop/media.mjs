import { ensure } from '../modules/object-cards/core.mjs'
import { readMedia } from '../modules/map/src/ui.mjs'

export const accept = {
  image: 'image/png,image/jpeg,image/webp',
  audio: '.mp3,.ogg,.wav,.flac,.m4a,.opus',
  video: 'video/mp4,video/webm',
  text: '.txt,.md',
}
export const labels = { image: 'Изображение', video: 'Видео', audio: 'Звук', text: 'Документ' }
export const formatOf = (files, a, key) =>
  files[key]
    ? 'image'
    : a.audio[key]
      ? 'audio'
      : a.texts[key]
        ? 'text'
        : a.videos[key]
          ? 'video'
          : undefined
const soundType = { mp3: 'mpeg', ogg: 'ogg', opus: 'ogg', wav: 'wav', flac: 'flac', m4a: 'mp4' }

function readURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

export function checkAudio(url) {
  return new Promise((resolve, reject) => {
    const audio = new Audio()
    const timer = setTimeout(() => finish(false), 12000)
    function finish(ok) {
      clearTimeout(timer)
      audio.onerror = audio.onloadeddata = null
      audio.removeAttribute('src')
      audio.load()
      if (ok) resolve()
      else reject(Error('Не удалось прочитать звук'))
    }
    audio.preload = 'auto'
    audio.muted = true
    audio.onloadeddata = () => finish(Number.isFinite(audio.duration) && audio.duration > 0)
    audio.onerror = () => finish(false)
    audio.src = url
  })
}

export async function readAsset(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  ensure(file.size > 0 && file.name.length <= 500, 'Пустой файл или слишком длинное имя')
  if (file.type.startsWith('image/')) return { type: 'image', ...(await readMedia(file)) }
  if (Object.hasOwn(soundType, ext)) {
    ensure(file.size <= 50000000, 'Звук до 50 МБ')
    const url = await readURL(file.slice(0, file.size, 'audio/' + soundType[ext]))
    await checkAudio(url)
    return { type: 'audio', url }
  }
  if (['txt', 'md'].includes(ext)) {
    ensure(file.size <= 16004, 'Для раздатки используйте фрагмент до 4000 символов')
    const text = new TextDecoder('utf-8', { fatal: true })
      .decode(await file.arrayBuffer())
      .replace(/\r\n?/g, '\n')
      .trim()
    ensure(
      text && text.length <= 4000 && !text.includes('\0'),
      'Текст UTF-8, от 1 до 4000 символов',
    )
    return { type: 'text', text }
  }
  ensure(
    ['video/webm', 'video/mp4'].includes(file.type) && file.size <= 75000000,
    'PNG, JPEG, WebP, звук, TXT/MD, WebM или MP4 до 75 МБ',
  )
  return { type: 'video', url: await readURL(file) }
}

// Limit peak decoder memory, preserve selection order and report every error.
export async function importBatch(files, load, progress = () => {}) {
  const added = [],
    errors = []
  for (const file of Array.from(files)) {
    progress(added.length + errors.length + 1, files.length, file.name)
    try {
      added.push(await load(file))
    } catch (error) {
      errors.push(file.name + ' · ' + error.message)
    }
  }
  return { added, errors }
}
