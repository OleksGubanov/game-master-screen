# Контекст и рабочая область · 26.5.0

Сверено с [Workspace API](https://github.com/OleksGubanov/game-master-screen/blob/module/workspace-api/docs/WORKSPACE_API.md), [Dock Context](https://github.com/OleksGubanov/game-master-screen/blob/module/dock-context/docs/DOCK_CONTEXT.md) и [SpatialDock](https://github.com/OleksGubanov/SpatialDock/blob/main/docs/API.md) 26.5.0. Первые два документа описывают предложения. В репозитории нет прямого подключения хоста GMS.

Публичный вход src/workspace.mjs предоставляет Dock, registerObjectCards, каталоги, команды PNG, выбор ресурсов и масштаб. Функция registerObjectCards(workspace, factory) регистрирует один тип gms.cards.workspace с начальным режимом viewer. Для старых раскладок функция registerCards(workspace, factory) по-прежнему регистрирует два типа gms.cards.viewer и gms.cards.editor с множественными экземплярами, поверхностью gm и контекстом node. Хост предоставляет фабрику, область монтирования, доступ к проекту и сигнал завершения. Фабрика возвращает логический док с root, render, adapter и необязательным dispose. Адаптер возвращает операции mount, updateContext, captureState, restoreState, canClose и dispose. При отмене сигнала отписки и очистка идемпотентны.

Существующий contextAdapter проверяет projectId, workspace, dock и права чтения. Контекст включает kind, target, content, view, shared, scale, pinned и follow. В демонстрации рабочая область имеет ключ demo. Внешняя геометрия остаётся у SpatialDock. Выбранный кадр, вкладки, последние 60 позиций прокрутки, вид, исходный владелец локального вида, масштабы и флаги панелей восстанавливаются по экземпляру. Величины действий остаются временными. Черновик хранится отдельно в sessionStorage, подтверждённые данные в IndexedDB. В контексте нет DOM, текста заметок и копий объекта.

Для связанной пары A передаёт выбор панели B при активном follow. Закрепление прекращает следование. Объект с черновиком или активным встроенным редактором пропускает автоматическое переключение. Собственный визуализатор B остаётся выбранным. В остальных случаях панели работают независимо. Адаптер для зрителей требует отдельного хранилища с фильтрацией доступа на стороне хоста.

## Хост библиотеки

Создайте экземпляр через `new Dock(id, store, targetId, initialMode, host)`. В host передайте контейнер, массив docks и tools из contentRegistry(). Добавьте экземпляр в массив, вызовите render(), при завершении вызовите dispose(). Общий Store соблюдает права через permit. Для внешней поверхности нужен заранее отфильтрованный Store. Регистрация поддерживает только gm.

- host.workspace задаёт область восстановления. Старые ключи demo оставлены без изменений. host.allowed ограничивает доступность узлов. Для проверки закрытия используйте adapter.deactivate().dirty.
- host.assets.read(file) отвечает за загрузку. Дополнительные list() и select(id) позволяют показать каталог доступных изображений. host.showImage(record, frame) получает запрос просмотра. Демо использует полноэкранный режим браузера.
- host.output можно получить через preferences(storage, projectId). Допустим собственный адаптер с read, put, clear, presets, savePreset и remove. host.pngClipboard.writePng(blob) заменяет системную запись. Внутренний буфер ссылок хранится отдельно.
- host.uiScale задаёт размер инструментов, host.zoomModifier задаёт имя модификатора события колеса. Переключение setMode принимает viewer, exporter, editor, journal, design. Совместимое состояние конструктора хранится как editor с design=true. Геометрию и окна задаёт хост.
