import { popup, el, div, btn, notice, close } from './ui.mjs'
export const version = '0.2.1'
const build = document.querySelector('meta[name=nexus-build]').content
let installer
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installer = event
})
window.addEventListener('appinstalled', () => {
  installer = null
  notice('Nexus установлен')
})
export function installEntry() {
  return (
    installer && [
      'Установить Nexus',
      async () => {
        const event = installer
        installer = null
        await event.prompt()
      },
    ]
  )
}
export function about(anchor) {
  const { panel } = popup(anchor, 'guide')
  el(panel, 'h3', '', 'Nexus ' + version)
  div(panel, 'muted', build === 'local' ? 'Локальный запуск' : 'Сборка ' + build)
  for (const [title, detail] of [
    [
      'Два дока',
      'Нажмите имя справа и выберите Мирона. Нанесите урон и сравните его здоровье в обоих доках. На узком экране переключайтесь кнопками A и B.',
    ],
    [
      'Редактирование',
      'Измените имя слева. «Просмотр» покажет черновик. Ctrl+S сохранит его. Viewer читает сохранённые данные.',
    ],
    [
      'Компоновка',
      'Откройте «Схема» и потяните за шесть точек к краю блока. Esc отменит жест. В меню блока выберите «Настроить блок» для работы с полями.',
    ],
    [
      'Шаблоны и ссылки',
      'Через ＋ рядом с именем создайте героя D&D. В тексте события выделите фразу и нажмите ПКМ, чтобы связать её с узлом.',
    ],
    [
      'Хранение',
      'Данные остаются в этом браузере. Экспортируйте JSON перед очисткой браузера или переносом на другой адрес. Оба дока предназначены для мастера.',
    ],
    [
      'Установка',
      'Для отдельного окна выберите «Установить Nexus» в меню проекта, если браузер предлагает установку. Обновления применяются после закрытия всех окон демо.',
    ],
  ]) {
    el(panel, 'strong', '', title)
    div(panel, '', detail)
  }
  div(
    panel,
    'muted',
    navigator.serviceWorker?.controller
      ? 'Автономный режим готов'
      : 'Для первого запуска нужен интернет',
  )
  btn(panel, 'Закрыть', () => close(), 'primary')
}
export async function enableOffline() {
  if (build === 'local' || !('serviceWorker' in navigator)) return
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', {
      scope: './',
      updateViaCache: 'none',
    })
    const hint = () =>
      notice('Есть обновление. Сохраните изменения и закройте все окна Nexus, затем откройте снова.')
    if (reg.waiting) hint()
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) hint()
      })
    })
  } catch {
    notice('Автономный режим недоступен. Можно работать онлайн.')
  }
}
