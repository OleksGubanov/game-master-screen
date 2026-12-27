# Подключение Object Cards 26.6.0

## Разделение ответственности

Хост предоставляет контейнер, стабильный ID экземпляра, границы, политику доступа, проект и сигналы жизненного цикла. Окна, размещение и разделители принадлежат ему. Модуль отвечает за содержимое. Пример потребителя находится в [demo-host.mjs](../demo-host.mjs), пример загрузки без единого элемента демо в [tests/embedded.mjs](../tests/embedded.mjs).

Публичные входы [core.mjs](../core.mjs) и [src/workspace.mjs](../src/workspace.mjs). Сверено с [предложением Workspace API](https://github.com/OleksGubanov/game-master-screen/blob/module/workspace-api/docs/WORKSPACE_API.md), [Dock Context](https://github.com/OleksGubanov/game-master-screen/blob/module/dock-context/docs/DOCK_CONTEXT.md) и [Renderer SpatialDock 26.8.3](https://github.com/OleksGubanov/SpatialDock/blob/215236bc0f2631e4089202084872e1887e318d06/docs/API.md). Фактического подключения к GMS нет.

| typeId | Контекст | Первоначальный режим | Допустимые режимы |
| --- | --- | --- | --- |
| gms.cards.workspace | node | viewer | viewer, exporter, editor, journal, design |
| gms.cards.library | card-resource | views | views, templates, definitions, presets |
| gms.cards.classification | tag | Граф | Граф, Дерево, Список, Наборы |

Регистрация поддерживает несколько экземпляров на поверхности gm. Минимальная рабочая область 180 × 200. Старый registerCards с viewer и editor оставлен для ранее сохранённых интеграций. registerObjectCards теперь вызывает registerDockType три раза. Интеграция, ожидающая единственную регистрацию, должна хранить дескрипторы по typeId.

## Пример одного дока

Подключите style.css. Хост задаёт размер контейнера. Для самостоятельного потребителя используйте сетку с minmax(0,1fr) по обеим осям. В коде ниже store, container, target и view переданы приложением. view можно опустить.

```js
import { contentRegistry } from './core.mjs'
import { registerObjectCards, createWorkspaceDock } from './src/workspace.mjs'

const types = new Map()
const host = { workspace: 'master', docks: [], tools: contentRegistry() }
const registry = registerObjectCards({
  registerDockType(type) {
    types.set(type.typeId, type)
    return { dispose: () => types.delete(type.typeId) }
  }
}, (tool, scope) => {
  const dock = createWorkspaceDock(tool, scope)
  host.docks.push(dock)
  scope.signal.addEventListener('abort', () => {
    const index = host.docks.indexOf(dock)
    if (index >= 0) host.docks.splice(index, 1)
  }, { once: true })
  return dock
})
const lifetime = new AbortController()
const api = types.get('gms.cards.workspace').factory({
  id: 'right-panel', host, store, target, view, surface: 'gm',
  signal: lifetime.signal, container
})
api.mount()
const state = api.captureState()
function closePanel() {
  if (!api.canClose()) return false
  lifetime.abort()
  registry.dispose()
  return true
}
```

Передача updateContext проверяет проект, workspace, dock, kind, доступ к цели и закрепление. Для выбора чужого объекта передавайте только конверт и target. Вид в этом случае сохраняется. Для восстановления сохранённого контекста служит restoreState. Вызывайте canClose перед заменой типа или выгрузкой документа. dispose и abort идемпотентны. Состояние конструктора совместимо с editor и design=true. Черновики и содержимое объектов не передаются в конверте.

## SpatialDock

spatialContents({store,host,initial,surface}) возвращает массив contents с id, name, category, create и dispose, а также handle(node) для доступа к жизненному циклу. Фабрика initial получает areaId, instanceId, typeId. Результат может задавать target, view, shared и mode. Возвращаемый узел предназначен для безопасной области содержимого. Хост решает, как использовать safeRect, safeInsets и sd:resize. Изменения контейнера учитываются CSS и ResizeObserver. В другом документе нужно загрузить модуль заново. Перемещение DOM между документами не поддерживается. Приёмка использовала имитацию контракта Renderer в одном документе без загрузки пакета SpatialDock.

## Состояние и разрешения

- Производственный источник истины для предметной модели один Store. Хост отвечает за запись подтверждённых изменений. JSON проекта содержит данные, но локальные пресеты, история отмены, временные формы и геометрия хоста в него не входят.
- Состояние карточки хранится по проекту, рабочей области и экземпляру. Сохраняются источник, вид, исходный владелец локального вида, образец, режим, кадры, вкладки, последние позиции прокрутки и масштабы. Отдельные черновики объекта и конструктора переживают переключения в sessionStorage текущей вкладки. Черновики в памяти при ошибке квоты требуют сохранения до переключения сценария.
- В демо текущая раскладка сохраняется отдельно для каждого сценария. Именованная раскладка содержит геометрию и контексты, без снимка данных. Сценарий не заменяет проект. Последний док сохраняется. В низкой или узкой области доступны прокрутка или переключение активного экземпляра.
- Следование привязано к ID источника. Цикл запрещён. Закрепление отменяет подписку. Блокируются автоматические переходы с черновиком и открытым редактором. Для прежней пары без followId совместимость применяется только при единственном соседе.
- host.assets.read(file) возвращает локальную строку изображения. list() даёт записи id, name, thumbnail. select(id) возвращает data URL или запись с image. host.showImage управляет просмотром. Настройте host.pngClipboard.writePng для собственного буфера, output для хранилища настроек, uiScale и zoomModifier для управления.
- Инструменты ориентированы на мастера. host.allowed фильтрует выбор узлов, а Store.permit ограничивает запись. Для зрителя хост обязан заранее отфильтровать Store вместе с метаданными и связями. Скрытие кнопок и readOnly сами по себе не защищают закрытые сведения.
