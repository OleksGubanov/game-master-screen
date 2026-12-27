# Подключение Object Cards 26.8.0

## Разделение ответственности

Хост предоставляет контейнер, стабильный ID экземпляра, границы, политику доступа, проект и сигналы жизненного цикла. Окна, размещение и разделители принадлежат ему. Модуль отвечает за содержимое. Геометрией автономного стенда управляет SDK в [spatial-host.mjs](../spatial-host.mjs). Прежние сценарии остались в [demo-host.mjs](../demo-host.mjs), пример загрузки без единого элемента демо в [tests/embedded.mjs](../tests/embedded.mjs).

Публичные входы [core.mjs](../core.mjs) и [src/workspace.mjs](../src/workspace.mjs). Сверено с [предложением Workspace API](https://github.com/OleksGubanov/game-master-screen/blob/module/workspace-api/docs/WORKSPACE_API.md), [Dock Context](https://github.com/OleksGubanov/game-master-screen/blob/module/dock-context/docs/DOCK_CONTEXT.md) и [Renderer SpatialDock 26.8.4](https://github.com/OleksGubanov/SpatialDock/blob/baa50b24d81683b4b13ec3b5059d466947878d99/docs/API.md). Фактического подключения к GMS нет.

| typeId | Контекст | Первоначальный режим | Допустимые режимы |
| --- | --- | --- | --- |
| gms.cards.workspace | node | viewer | viewer, exporter, editor, journal, design |
| gms.cards.library | card-resource | views | views, nodes, templates, definitions, presets |
| gms.cards.classification | tag | Граф | Граф, Дерево, Список, Наборы |

Регистрация поддерживает несколько экземпляров на поверхности gm. Границы начального режима публикует `dockSizes`. В CSS-пикселях просмотр требует 260 × 280, редактор 340 × 360, конструктор 400 × 400, журнал 300 × 280, экспортёр 360 × 400, библиотека 300 × 320, классификация 360 × 360. Это ориентиры для хоста. В 180 × 200 проверяется поведение при сжатии, часть действий требует прокрутки. После смены режима хост может пересмотреть размер. Старый registerCards с viewer и editor оставлен для ранее сохранённых интеграций. registerObjectCards теперь вызывает registerDockType три раза. Интеграция, ожидающая единственную регистрацию, должна хранить дескрипторы по typeId.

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

spatialContents({store,host,initial,surface}) возвращает массив contents с id, name, category, create и dispose, а также handle(node) для доступа к жизненному циклу. Фабрика initial получает areaId, instanceId, typeId. Результат может задавать target, view, shared, mode и стабильный dockId. Без dockId используется instanceId. Возвращаемый узел предназначен для безопасной области содержимого. Хост решает, как использовать safeRect, safeInsets и sd:resize. Изменения контейнера учитываются CSS и ResizeObserver. В другом документе нужно загрузить модуль заново. Перемещение DOM между документами не поддерживается. В стенде DockCore сериализует раскладки v2. DockRenderer монтирует три типа. Пример связывает область и тип с dockId в пределах раскладки. Временный instanceId может измениться. beforeRemove проверяет черновики до закрытия. SDK может удерживать отсоединённое содержимое для Undo. После окончательного dispose отписываются обработчики. В тестах отдельно проверены [реальный SDK](../tests/spatial-browser.mjs) и [контрактный хост](../tests/embedded.mjs).

## Каталоги и переходы

В initial можно передать graphScope со значением project для нового дока классификации. Так делает демонстрационная раскладка organize. В других раскладках стартовая область графа — окружение выбранного тега. Восстановленный контекст имеет приоритет. Параметр URL layout принадлежит стенду SpatialDock и указывает стартовую раскладку. В stack открыты карточка, библиотека и классификация. В organize открыты только два каталога, без неявного назначения вида объекту.

В capture библиотеки catalogs хранит по разделам поиск, сортировку, фильтр, избранные ID, сетку, масштаб и прокрутку. Для назначения вида используется явный recipient. У классификации tagCache хранит параметры представлений, в том числе область графа, положение, поиск и свёрнутые ветви. lastTag и lastPack хранят выбор раздельно. Черновик формы блокирует потерю ввода при закрытии. Завершайте временные формы перед перезагрузкой.

При переходе по ссылке открывается явно выбранный вид цели или первый её собственный вид. Активный вид источника не назначается цели. Стек возврата в доке до 32 переходов действует в памяти. Выбор образца и его переходы ограничены окном предпросмотра. Доступ к целям проверяется заново.

## Состояние и разрешения

- Производственный источник истины для предметной модели один Store. Хост отвечает за запись подтверждённых изменений. Связка workbench и projectFile переносит рабочее место и пресеты отдельно от данных Store. История отмены, фокус и временные формы существуют в памяти.
- Состояние карточки хранится по проекту, рабочей области и экземпляру. Сохраняются источник, вид, исходный владелец локального вида, образец, режим, кадры, вкладки, последние позиции прокрутки и масштабы. В демо host.preferences обслуживает отдельные черновики объекта и конструктора, параметры каталогов, журнал, кадры и камеру графа. Для прежнего хоста без адаптера сохраняется резервный путь localStorage и sessionStorage. Черновики в памяти при ошибке квоты требуют сохранения до переключения сценария.
- В демо текущая раскладка сохраняется отдельно для каждого сценария. Именованная раскладка содержит геометрию и контексты, без снимка данных. Сценарий не заменяет проект. Последний док сохраняется. В низкой или узкой области доступны прокрутка или переключение активного экземпляра.
- Следование привязано к ID источника. Цикл запрещён. Закрепление отменяет подписку. Блокируются автоматические переходы с черновиком и открытым редактором. Для прежней пары без followId совместимость применяется только при единственном соседе.
- host.assets.read(file) возвращает локальную строку изображения. list() даёт записи id, name, thumbnail. select(id) возвращает data URL или запись с image. host.showImage управляет просмотром. Настройте host.pngClipboard.writePng для собственного буфера, output для хранилища настроек, uiScale и zoomModifier для управления.
- Инструменты ориентированы на мастера. host.allowed фильтрует выбор узлов, а Store.permit ограничивает запись. На экран игрока передавайте только [разрешённый кадр](OBJECT_CARDS_ARCHITECTURE.md#публичный-кадр). Регистрации доков требуют поверхности gm.
