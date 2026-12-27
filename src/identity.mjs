import { identity, validImage, ensure } from '../core.mjs'
import { el, div, input, form, notice } from './ui.mjs'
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
  clear.onclick = () => {
    file.value = ''
    state.image = undefined
  }
  file.onchange = async () => {
    if (!file.files.length) return
    state.loading = true
    try {
      state.image = await assets.read(file.files[0])
      notice('Изображение готово')
    } catch (err) {
      file.value = ''
      notice(err.message)
    } finally {
      state.loading = false
    }
  }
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
