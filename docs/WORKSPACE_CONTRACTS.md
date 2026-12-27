# Контекст и рабочая область · 26.4.0

Сверено с [Workspace API](https://github.com/OleksGubanov/game-master-screen/blob/module/workspace-api/docs/WORKSPACE_API.md), [Dock Context](https://github.com/OleksGubanov/game-master-screen/blob/module/dock-context/docs/DOCK_CONTEXT.md) и [SpatialDock](https://github.com/OleksGubanov/SpatialDock/blob/main/docs/API.md) 26.5.0. Первые два документа описывают предложения. В репозитории нет прямого подключения хоста GMS.

Реестр registerCards(workspace, factory) передаёт два типа gms.cards.viewer и gms.cards.editor с множественными экземплярами, поверхностью gm и контекстом node. Хост предоставляет фабрику, область монтирования, доступ к проекту и сигнал завершения. Фабрика возвращает логический док с root, render, adapter и необязательным dispose. Адаптер возвращает операции mount, updateContext, captureState, restoreState, canClose и dispose. При отмене сигнала отписки и очистка идемпотентны.

Существующий contextAdapter проверяет projectId, workspace, dock и права чтения. Контекст включает kind, target, content, view, shared, scale, pinned и follow. В демонстрации рабочая область имеет ключ demo. Внешняя геометрия остаётся у SpatialDock. Временные кадры, вкладки, величины и прокрутка держатся в доке. Черновик хранится отдельно в sessionStorage, подтверждённые данные в IndexedDB. В контексте нет DOM, текста заметок и копий объекта.

Для связанной пары A передаёт выбор панели B при активном follow. Закрепление прекращает следование. Объект с черновиком или активным встроенным редактором пропускает автоматическое переключение. Собственный визуализатор B остаётся выбранным. В остальных случаях панели работают независимо. Адаптер для зрителей требует отдельного хранилища с фильтрацией доступа на стороне хоста.
