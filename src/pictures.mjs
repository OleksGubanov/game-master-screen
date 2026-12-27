import { block, ensure, uid } from '../core.mjs'
import { btn, input, div, el, form, menu, attempt, context } from './ui.mjs'
import { choices, tagItems, pickTag } from './tag-editor.mjs'
import { imageControl } from './identity.mjs'
export function images(label = 'Изображения', singleImage = false) {
  return { ...block(label, [], 'images'), images: [], singleImage }
}
export function pictureOptions(d, a, item, update) {
  const modes = [
    ['single', 'Один кадр'],
    ['gallery', 'Галерея'],
    ['grid', 'Сетка'],
    ['states', 'Состояния'],
  ]
  menu(a, [
    ...modes.map(([key, title]) => [title, () => update(() => (item.display = key))]),
    ['По тегу…', () => pickTag(d.store, a, (id) => update(() => (item.imageTag = id)))],
    ['Все изображения', () => update(() => delete item.imageTag)],
    ...[
      ['contain', 'Вписать'],
      ['cover', 'Заполнить'],
      ['crop', 'Кадрировать'],
    ].map(([fit, name]) => [name, () => update(() => (item.fit = fit))]),
    ...['1 / 1', '3 / 4', '2 / 3', '16 / 9'].map((r) => [r, () => update(() => (item.ratio = r))]),
  ])
}
function editPicture(d, a, b, pic) {
  form(
    a,
    'Изображение',
    (p) => {
      const read = imageControl(p, pic, d.assets)
      const name = input(p, pic?.name, 'Название'),
        desc = input(p, pic?.description, 'Описание')
      const tags = choices(p, 'Теги', tagItems(d.store), pic?.tags ?? [])
      const range = (label, v) => {
        div(p, 'muted', label)
        const i = input(p, v ?? 50, label)
        i.type = 'range'
        return i
      }
      const x = range('Фокус по ширине', pic?.x),
        y = range('Фокус по высоте', pic?.y)
      const zoom = range('Увеличение при кадрировании', pic?.zoom ?? 100)
      zoom.min = 100
      zoom.max = 300
      zoom.value = pic?.zoom ?? 100
      const img = p.querySelector('.crop-sample img')
      function update() {
        img.style.objectPosition = img.style.transformOrigin = x.value + '% ' + y.value + '%'
        img.style.transform = 'scale(' + zoom.value / 100 + ')'
      }
      for (const i of [x, y, zoom]) i.oninput = update
      update()
      return () => {
        const image = read()
        ensure(image, 'Выберите изображение')
        const entry = {
          id: pic?.id ?? uid(),
          image,
          name: name.value,
          description: desc.value,
          tags: tags(),
          x: +x.value,
          y: +y.value,
          zoom: +zoom.value,
        }
        d.edit(() => {
          if (pic) Object.assign(pic, entry)
          else b.images.push(entry)
        })
      }
    },
    (run) => run(),
    'Сохранить изображение',
  )
}
export function pictures(d, p, b, item, editable, mode) {
  const list = b.images.filter((i) => editable || !item.imageTag || i.tags.includes(item.imageTag))
  if (editable && (!b.singleImage || !list.length))
    btn(p, '＋ Изображение', (_, a) => editPicture(d, a, b), 'small')
  if (!list.length) return div(p, 'muted', 'Нет изображений')
  d.frames ??= new Map()
  const key = [d.target, b.id, item.id].join('/')
  const current =
    list.find((i) => i.id === d.frames.get(key)) ?? list.find((i) => i.id === b.active) ?? list[0]
  const showAll = editable || ['grid', 'gallery'].includes(item.display)
  const pick = (i) => {
    d.frames.set(key, i.id)
    d.render()
  }
  if (!editable && !d.static && list.length > 1 && item.display !== 'grid') {
    const line = div(p, 'line wrap')
    for (const [j, i] of list.entries())
      btn(
        line,
        i.name || 'Кадр ' + (j + 1),
        () => pick(i),
        i === current ? 'active small' : 'small',
      )
    if (mode !== 'read' && !d.editing && current.id !== b.active)
      btn(
        line,
        'Сохранить выбор',
        () => {
          d.store.transact(
            'picture.select',
            (tx) =>
              (tx.edit('nodes', d.target).blocks.find((x) => x.id === b.id).active = current.id),
          )
          d.frames.delete(key)
          d.render()
        },
        'small',
      )
  }
  const host = div(p, showAll ? 'pictures tiles' : 'pictures')
  for (const i of showAll ? list : [current]) {
    const cell = div(host),
      frame = div(cell, 'frame')
    frame.style.aspectRatio = item.ratio ?? '4 / 3'
    const img = el(frame, 'img')
    img.alt = i.name
    img.src = i.image
    img.style.objectFit = item.fit === 'crop' ? 'cover' : (item.fit ?? 'contain')
    img.style.objectPosition = img.style.transformOrigin = i.x + '% ' + i.y + '%'
    if (item.fit === 'crop') img.style.transform = 'scale(' + (i.zoom ?? 100) / 100 + ')'
    if (!d.static) {
      img.tabIndex = 0
      img.onclick = () =>
        attempt(() => (d.app.showImage ? d.app.showImage(i, frame) : frame.requestFullscreen()))
      context(img, (point) =>
        menu(
          img,
          [
            ['Во весь экран', () => img.click()],
            editable && ['Изменить изображение', () => editPicture(d, img, b, i)],
          ],
          point,
        ),
      )
      img.onkeydown = (e) => {
        if (e.key === 'Enter') img.click()
      }
    }
    if (i.name) el(cell, 'strong', '', i.name)
    if (i.description) div(cell, 'muted', i.description)
    if (editable) {
      const row = div(cell, 'line wrap')
      btn(row, 'Изменить', (_, a) => editPicture(d, a, b, i), 'small')
      btn(
        row,
        '←',
        () =>
          d.edit(() => {
            const j = b.images.indexOf(i)
            if (j > 0) b.images.splice(j - 1, 0, ...b.images.splice(j, 1))
          }),
        'small',
        'Раньше',
      )
      btn(
        row,
        b.active === i.id ? 'Основное' : 'Назначить',
        () => d.edit(() => (b.active = i.id)),
        'small',
      )
      btn(
        row,
        'Удалить',
        () => {
          if (confirm('Удалить изображение?'))
            d.edit(() => {
              b.images.splice(b.images.indexOf(i), 1)
              if (b.active === i.id) delete b.active
            })
        },
        'small danger',
      )
    }
  }
}
