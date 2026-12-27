import { identity, validImage, ensure } from '../core.mjs'
import { el, div, input, form, notice, menu, btn } from './ui.mjs'
export { appearance } from './appearance.mjs'
export function avatar(p, a, small = false) {
  const icon = el(p, 'span', small ? 'avatar mini' : 'avatar')
  icon.setAttribute('aria-hidden', 'true')
  if (validImage(a?.image)) {
    const img = el(icon, 'img')
    img.alt = ''
    img.src = a.image
  } else icon.textContent = a?.icon || '◈'
  return icon
}
export const localImages = {
  async read(file) {
    ensure(file.size <= 550000, 'Выберите изображение до 550 КБ')
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    ensure(validImage(data), 'Поддерживаются PNG, JPEG, GIF и WebP')
    const image = new Image()
    image.src = data
    await image.decode()
    ensure(image.width <= 4096 && image.height <= 4096, 'Размер до 4096 пикселей')
    return data
  },
}
export function imageControl(p, data, assets = localImages) {
  const row = div(p, 'line')
  const file = input(row, '', 'Изображение')
  file.type = 'file'
  file.accept = 'image/png,image/jpeg,image/webp,image/gif'
  const clear = el(row, 'button', 'small', 'Убрать')
  clear.type = 'button'
  const state = { image: data?.image }
  const preview = div(p, 'crop-sample')
  const img = el(preview, 'img')
  function display() {
    preview.hidden = !state.image
    if (state.image) img.src = state.image
  }
  display()
  if (assets.list && assets.select)
    btn(
      p,
      'Из каталога хоста',
      async (_, a) => {
        const rows = await assets.list()
        if (!a.isConnected) return
        if (!rows.length) return notice('В каталоге хоста нет изображений')
        menu(
          a,
          rows.map((x) => [
            x.name,
            async () => {
              const result = await assets.select(x.id)
              if (!result || !p.isConnected) return
              const image = typeof result === 'string' ? result : result.image
              ensure(validImage(image), 'Адаптер не вернул поддерживаемое изображение')
              state.image = image
              display()
              p.dispatchEvent(new Event('input', { bubbles: true }))
            },
          ]),
        )
      },
      'small',
    )
  clear.onclick = () => {
    file.value = ''
    state.image = undefined
    display()
    p.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const url = input(p, '', 'Адрес картинки или вставьте файл из буфера')
  async function load(get) {
    if (state.loading) return
    state.loading = true
    try {
      state.image = await assets.read(await get())
      display()
      p.dispatchEvent(new Event('input', { bubbles: true }))
      url.dataset.ready = 'true'
      notice('Изображение готово')
      url.value = ''
    } catch (err) {
      notice('Не удалось загрузить. Проверьте формат и доступ к файлу. ' + err.message)
    } finally {
      state.loading = false
    }
  }
  file.onchange = () => {
    if (file.files.length) load(() => file.files[0])
  }
  url.onpaste = (e) => {
    const file = e.clipboardData.files[0]
    if (file) {
      e.preventDefault()
      load(() => file)
    }
  }
  const download = el(p, 'button', 'small', 'Загрузить по адресу')
  download.type = 'button'
  download.onclick = () =>
    load(async () => {
      const target = new URL(url.value)
      ensure(['https:', 'http:'].includes(target.protocol), 'Поддерживаются HTTP и HTTPS')
      const res = await fetch(target, { credentials: 'omit', signal: AbortSignal.timeout(12000) })
      ensure(
        res.ok && Number(res.headers.get('content-length')) <= 550000,
        'Проверьте размер и доступ',
      )
      return res.blob()
    })
  return () => {
    ensure(!state.loading, 'Дождитесь загрузки')
    return state.image
  }
}
export function identityForm(d, anchor) {
  const b = identity(d.model)
  form(
    anchor,
    'Облик узла',
    (p) => {
      const icon = input(p, b.appearance?.icon, 'Значок или эмодзи')
      icon.maxLength = 12
      return { icon, image: imageControl(p, b.appearance, d.assets) }
    },
    ({ icon, image }) => {
      const next = { icon: icon.value, image: image() }
      d.edit(() => (b.appearance = next))
    },
  )
}

// Re-encode pixels on the GM side. Only an explicit grant can send this PNG.
export async function publicPicture(item, renditions) {
  ensure(!item.secret && validImage(item.image), 'Изображение недоступно')
  const image = new Image()
  image.src = item.image
  await image.decode()
  const scale = Math.min(1, 360 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(scale * image.width))
  canvas.height = Math.max(1, Math.round(scale * image.height))
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  const png = canvas.toDataURL('image/png')
  ensure(validImage(png), 'Не удалось подготовить изображение')
  renditions.set(item, png)
}
