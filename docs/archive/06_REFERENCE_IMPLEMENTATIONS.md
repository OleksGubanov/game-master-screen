# GMS Foundation Kit 06 — Reference Implementations
25.12.2026. Дополнение к [05_OPEN_SOURCE_REFERENCE_STACK.md](05_OPEN_SOURCE_REFERENCE_STACK.md). Исследование, не утверждение стека. Classic, Studio, Next и внешние проекты — равноправные источники удачных и неудачных решений, не обязательные эталоны.

## Проверенные публичные примеры (по документации, без запуска)
| Задача | Источник | Конкретное применение / ограничение |
|---|---|---|
| Окна | https://dockview.dev/docs/overview/introduction/ ; https://github.com/dockview/dockview | DockviewReact, addPanel, toJSON/fromJSON, split/group/popout. MIT кроме Enterprise. Два экземпляра одного редактора, независимый контекст и восстановление. Electron popout отдельно проверить; полноценный Electron-донор не найден |
| Полотно | https://tiptap.dev/docs/ui-components/templates/simple-editor ; https://template.tiptap.dev/preview/templates/simple | MIT-шаблон, CLI add simple-editor, components/tiptap-templates/simple/simple-editor; готовые toolbar, форматирование, find/replace. Заменить placeholder upload на GMS asset service |
| Сущности в тексте | https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views/react | Node.create, addNodeView, ReactNodeViewRenderer, NodeViewWrapper, getPos, data-drag-handle. Хранить ID ссылки, читать сущность из ядра; не копировать HP в документ. Тест курсора, undo, двух окон |
| Карточки | https://konvajs.org/docs/sandbox/Canvas_Editor.html | Рабочий React-пример Stage/Layer/Transformer, selection, undo/redo, PNG. Адаптировать после проверки лицензии примера |
| Графический редактор | https://github.com/iyulab/canvas-kit ; https://iyulab.github.io/canvas-kit | core/designer/viewer, независимый TS engine. Кандидат на адаптацию, лицензия и зрелость не проверены. Viewer не является границей приватности |
| Слои | https://github.com/Coomfu/konva-layer-editor | MIT по README/странице; Konva+dnd-kit, reorder, hide, multiselect, crop, transform. Малый проект, проверить исходники и тесты |
| Очный VTT | https://github.com/nloyau/dnd-map-app | React/Konva/WebSocket, GM/player, HDMI, fog, area effects. Референс; лицензия не проверена |
| Показ | https://github.com/dungeon-revealer/dungeon-revealer | Reveal/Shroud, Alt временный move, LIVE, Stop Sharing, Send. Не наследовать Ctrl+S=публикация: сохранение отдельно |
| Стены/свет | https://github.com/Sausagerolls/tabletop-forge | React/Konva, двери, LOS, токены, HP, инвентарь по README. Серверный D&D-специфичный проект, лицензия не проверена |
| Конструктор | https://puckeditor.com/docs/editor/overview ; https://github.com/puckeditor/puck | MIT core, config.components, fields, render, Puck/Render, nested layout, permissions. Шаблон хранит bindings, не значения персонажа |
| Формы | https://github.com/jishnusinha/react-formbuilder | Малый прототип palette/canvas/inspector/preview, dnd-kit, Zustand, JSON export. Только R до проверки лицензии |
| Undo | https://tldraw.dev/sdk-features/history | R: marks, batching, diffs, record/ignore/preserveRedoStack. Не подключать SDK без лицензионной проверки. Отдельно доменная история |
| Ветки | https://github.com/mhuebert/CodeCap | R: визуальный undo tree, snapshots, fork from past. Старый эксперимент, не зависимость |
| История | https://github.com/ersinkoc/StateKeeper | C: заявлены snapshot/command/patch, branching, persistence. Проверить реализацию и лицензию, не заменять ядро автоматически |
| Патчи | https://github.com/klad-app/klad/blob/main/docs/DESIGN.md | R: обратимые патчи, проверка ожидаемого состояния перед undo, отказ без мутации при конфликте |
| Видимость | https://github.com/byronknoll/visibility-polygon-js | visibility_polygon.js, public domain по README; вычисление полигона видимости по отрезкам. Проверить вырожденные случаи; не механизм авторизации |
| Настройки | https://github.com/sindresorhus/electron-store | Атомарная запись небольшого JSON, не база мира, не поддерживает одновременную запись двух процессов. Main-only, sandbox не отключать |

## Проверка собственных доноров через GitHub
Прочитаны package.json пяти веток: archive/classic (26.18.0), archive/26.19.1, main (26.24.5), archive/experiment-base и archive/experiment-next (0.0.1). Все GPL-3.0-only. Classic: Electron, electron-builder, playwright-core, src/main.js, index.html, node tests. Остальные уже содержат React, TS, esbuild, Immer, Zod, fflate, lucide-react, локальные шрифты. Не вводить альтернативы этим зависимостям без доказанной причины. Base и Next используют отдельные gmsExperiment, scripts/build.mjs, tests/smoke.cjs, scripts/windows.cjs; Next добавляет tests/world.cjs. Это подтверждение manifest, не запуск.

Прочитаны строки 1–65 следующих файлов archive/experiment-next:
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/model.ts : Zod discriminated union, UUID, zone/map separation; роли/теги строки, canvas blocks только id/target, fog rectangles — не принимать как окончательную модель.
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/commands.ts : add/create, options canvas/tree/resource, автоматическое создание пары zone/map — конфликт с открытой кардинальностью, не закреплять.
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/history.ts : enablePatches, produceWithPatches, before/after, seq, time, session, seal nonempty; snapshot parent/first/last, nature plan/play. Не доказана DAG/retcon/валидация импорта.
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/space.ts : move(id,dest,expected), проверка устаревшего адреса, границ, контейнера, приватность при переходе. Кандидат на адаптацию после проверки циклов, атомарности, нескольких карт.
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/queries.ts : address/route, защита циклов, indexEdges, начало islands. address/mapOf линейный поиск, не считать оптимизированным индексом.
- https://github.com/OleksGubanov/game-master-screen/blob/experiment/next/src/world/frame.ts : отдельный PublicFrame, mask runs, фильтрация токенов. Отправка background исходника и fog отдельно потенциально раскрывает скрытые пиксели при инспекции payload; проверять модель угроз. Не переносить без теста закрытого прохода, отсутствующих ссылок, границ маски и fail-closed.
Classic UI исходники пока не изучены; не утверждать удобство отдельных реализаций без проверки.

## Предлагаемые интеграционные контракты
1. Dockview layout хранит slot/panel ID, GMS хранит editor instance ID, camera, focus, filter, cursor; две карты одного мира.
2. Tiptap документ хранит ссылки на ID, NodeView подписывается на query; изменение HP вызывает доменную команду. Сохранение черновика до snapshot; не перезаписывать документ при внешнем обновлении HP.
3. Konva gesture preview локален, pointer-up вызывает move; click-place и DnD дают одинаковый результат и историю. Один слой визуализации не является правилом доступа.
4. Puck template содержит component type и binding; значения живут в world; два персонажа используют один шаблон.
5. PublicFrame строится в доверенной части, отдельный IPC канал; preview не публикует, restart blackout, подтверждение фактического кадра.
6. Undo редактирования, журнал доменных команд, снимки и ветки — отдельные механизмы. Не использовать историю каждого UI-движка как историю мира.

## Порядок проверки
Сначала base/Classic донорский аудит, затем совместный spike Dockview+Tiptap+Konva на одном world store; после него Cytoscape, Puck и узкие механизмы по необходимости. Минимальный fixture: два окна, персонаж в тексте и на карте, перенос предмета, закрытый проход, секретная карточка, Ctrl+S/restart, ветвление. Проверить Windows и физический второй монитор. Не устанавливать всё подряд, не выпускать релиз.

## Границы
Публичные README и документация просмотрены, не запущены демо, не проверены все лицензии, версии, точные upstream commits и интеграционные тесты. В собственном репозитории прочитаны manifest и ограниченные диапазоны шести файлов Next, не полный аудит Classic/Studio/base. Следующий шаг — адресный аудит файлов и проверка выбранных связок, а не расширение списка ради количества.
