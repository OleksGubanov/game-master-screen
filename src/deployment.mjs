import { popup, el, div, btn, notice, close } from './ui.mjs'
export const version = '26.8.0'
const build = document.querySelector('meta[name=nexus-build]').content
let installer
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installer = event
})
window.addEventListener('appinstalled', () => {
  installer = null
  notice('GMS Object Cards установлен')
})
export function installEntry() {
  return (
    installer && [
      'Установить GMS Object Cards',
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
  el(panel, 'h3', '', 'GMS Object Cards ' + version)
  div(panel, 'muted', build === 'local' ? 'Локальный запуск' : 'Сборка ' + build)
  for (const [title, detail] of [
    [
      'Два дока',
      'Нажмите имя справа и выберите Мирона. Нанесите урон и сравните его здоровье в обоих доках. На узком экране переключайтесь списком активных доков.',
    ],
    [
      'Мои виды',
      'В конструкторе откройте меню справа и выберите «Сделать вид общим». Сохраните дискетой. На другом объекте откройте библиотеку рядом с видом.',
    ],
    [
      'Карточки и изображения',
      'Нажмите название сценария в верхней полосе. Выберите «Один встроенный док». В меню режима есть библиотека карточек и классификация. Изображения добавляются в режиме «Данные». Кнопка копирования сразу отправляет PNG в буфер. Особый размер для вида можно сохранить в экспортёре.',
    ],
    [
      'Общий лист',
      'Выберите «Общий лист отряда» в двух доках. В редакторе измените его схему и сохраните. Для личной версии выберите «Отделить от общего вида».',
    ],
    [
      'Карточка',
      'Карандаш открывает поле или запись журнала. Enter подтверждает одну строку, Ctrl+Enter подтверждает запись, Esc отменяет. Величина урона хранится отдельно у каждого счётчика.',
    ],
    [
      'Текст',
      'В описании или текстовом поле выделите фразу и нажмите Ctrl+K. В карточке нажмите правой кнопкой по выделению. Щелчок по ссылке откроет объект, стрелка вернёт к исходному тексту. В форматируемом тексте доступны Ctrl+B, Ctrl+I, Ctrl+U.',
    ],
    [
      'Библиотека и классификация',
      'В SpatialDock выберите «Каталоги рядом». В библиотеке нажмите глаз у вида и выберите пример объекта. В классификации переключайте граф, дерево, список и наборы. Для применения вида к карточке выберите раскладку «Библиотека и теги».',
    ],
    [
      'Редактирование',
      'Измените имя в редакторе данных и нажмите Ctrl+S. Карточка читает сохранённые данные.',
    ],
    [
      'Компоновка',
      'Откройте «Конструктор» и потяните за шесть точек к краю блока. Esc отменит жест. В меню блока выберите «Настроить блок» для работы с полями.',
    ],
    [
      'Шаблоны и ссылки',
      'Через меню узла в редакторе данных создайте героя D&D. В тексте события выделите фразу и нажмите ПКМ, чтобы связать её с узлом.',
    ],
    [
      'Хранение',
      'Данные остаются в этом браузере. Экспортируйте JSON перед очисткой браузера или переносом на другой адрес. Инструменты предназначены для мастера.',
    ],
    [
      'Установка',
      'Для отдельного окна выберите «Установить GMS Object Cards» в меню проекта, если браузер предлагает установку. Сохраните работу и нажмите «Обновить» в последнем открытом окне. Также можно закрыть все окна и открыть приложение снова.',
    ],
  ]) {
    el(panel, 'strong', '', title)
    div(panel, '', detail)
  }
  div(
    panel,
    'muted',
    location.protocol === 'file:'
      ? 'Автономный HTML · данные хранятся в этом браузере'
      : navigator.serviceWorker?.controller
        ? 'Автономный режим готов'
        : 'Для первого запуска нужен интернет',
  )
  btn(panel, 'Закрыть', () => close(), 'primary')
}
export async function enableOffline(canReload) {
  if (build === 'local' || !('serviceWorker' in navigator)) return
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', {
      scope: './',
      updateViaCache: 'none',
    })
    const hint = () => {
      if (document.querySelector('.apply-update')) return
      const update = btn(
        document.querySelector('#top'),
        'Обновить',
        () => {
          if (!canReload()) return notice('Завершите ввод и сохраните изменения')
          if (!reg.waiting) return location.reload()
          document.body.inert = true
          const channel = new MessageChannel()
          const release = () => {
            document.body.inert = false
            navigator.serviceWorker.removeEventListener('controllerchange', refresh)
            channel.port1.close()
            clearTimeout(timeout)
          }
          const refresh = () => {
            release()
            if (canReload()) location.reload()
            else notice('Завершите ввод перед перезагрузкой')
          }
          const timeout = setTimeout(() => {
            release()
            notice('Обновление отложено. Повторите позже.')
          }, 8000)
          channel.port1.onmessage = () => {
            release()
            notice('Закройте другие окна карточек и повторите')
          }
          navigator.serviceWorker.addEventListener('controllerchange', refresh)
          reg.waiting.postMessage('apply-update', [channel.port2])
        },
        'primary apply-update',
      )
      document.querySelector('.storage').after(update)
      notice('Доступна новая версия карточек')
    }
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
