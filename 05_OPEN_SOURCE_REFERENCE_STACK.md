# GMS Foundation Kit 05 — Open Source Reference Stack
Дата: 25.12.2026. Статус: исследовательский каталог, не утверждённый стек и не разрешение на программирование.

> Это исходный список кандидатов. Актуальные решения по каждому направлению вынесены в [аудит](07_DONOR_AUDIT.md) и [проверку совместимости](08_STACK_AND_COMPATIBILITY.md). Предварительные пометки ниже не заменяют сверку конкретной версии.

## Философия
GMS — локальная студия живых миров НРИ. Цель — получить качественную, практически пригодную основу посредством композиции готовых решений, а не повторной разработки типовых механизмов. Мир первичен; окна — независимые представления; команды едины; приватность и сохранность блокируют приёмку. Сокращать объём, но не подменять природу инструмента. Вересковый мёд 2 января — практическая проверка, не повод рисковать стабильной версией.

Classic — исторический эксперимент без приоритета в вопросах удобства или устройства интерфейса. Оценивать конкретные действия и ограничения. То же относится к Studio и Next. Не наследовать ограничения ни одного донора. archive/classic, archive/26.19.1, main, experiment/base, experiment/next — источники для сравнительного аудита. В base проверить Electron, архивы, диагностику, сборку; в next — идентичность, транзакции, адреса, острова, тесты. Сверка исходников и ревизий приведена в [07](07_DONOR_AUDIT.md), совместимость и версии — в [08](08_STACK_AND_COMPATIBILITY.md). Статусы V/C ниже отражают только первоначальный поиск.

## Метод
I — интегрировать библиотеку через адаптер; A — адаптировать конкретный пример с соблюдением лицензии; R — изучать поведение/архитектуру, не копировать автоматически. Все кандидаты предварительные. Ссылки ведут к исходникам или документации; отсутствие проверки конкретной версии означает необходимость проверки до установки. Предпочитать бесплатные открытые пакеты, совместимые с GPL-3.0-only прежних GMS; AGPL, MPL, коммерческие расширения, лицензии ассетов и транзитивных зависимостей проверять отдельно. Не использовать платные функции как обязательные. Зафиксировать версию, SPDX, commit, источник заимствования и NOTICE. Не подключать несколько конкурирующих движков без причины.

## Круг 1: крупные компоненты
| Контракт | Кандидаты / источник | Использование и граница |
|---|---|---|
| T-01 | [Electron](https://github.com/electron/electron), [Tauri](https://github.com/tauri-apps/tauri) | I; Electron — кандидат для сравнения с Tauri по изоляции, работе офлайн и стоимости интеграции. Изоляция, IPC, монитор и Windows — проверить |
| UI-01 | [Dockview](https://github.com/dockview/dockview), [FlexLayout](https://github.com/caplin/FlexLayout) | I; split, docking, сериализация. ID экземпляра и его состояние принадлежат GMS. [Примеры Dockview](https://dockview.dev/examples/); часть Enterprise исключить |
| UI-02 | [Zustand](https://github.com/pmndrs/zustand), [Redux Toolkit](https://github.com/reduxjs/redux-toolkit) | I; подписки и UI-контекст, не источник истории |
| UI-03/05 | [Radix](https://github.com/radix-ui/primitives), [React Aria](https://github.com/adobe/react-spectrum), [Floating UI](https://github.com/floating-ui/floating-ui) | I; доступные меню, фокус, popover; общий chrome и T/N — GMS |
| UI-04/21 | [XState](https://github.com/statelyai/xstate) | I условно для жестов/состояний; семантика команд и транзакции собственные |
| UI-06 | [Zod](https://github.com/colinhacks/zod), JSON Schema | I; валидация настроек, не политика наследования |
| UI-07 | [React Arborist](https://github.com/jameskerr/react-arborist), [Headless Tree](https://github.com/lukasbach/headless-tree) | I; дерево ссылок, не владение сущностями |
| UI-08 | [Cytoscape.js](https://js.cytoscape.org/), [React Flow](https://reactflow.dev/), [Sigma](https://www.sigmajs.org/), [D3](https://d3js.org/) | I; Cytoscape первым для отношений, React Flow для конструкторов, Sigma для больших графов. Острова и смысл нитей — ядро |
| UI-09 | [TanStack Virtual](https://github.com/TanStack/virtual), [React Virtuoso](https://github.com/petyosi/react-virtuoso) | I; виртуализация выдачи, не модель каталога |
| UI-10/11 | [Tiptap](https://github.com/ueberdosis/tiptap), [BlockNote](https://github.com/TypeCellOS/BlockNote), [Lexical](https://github.com/meta/lexical) | I; Tiptap custom nodes/node views/mentions; BlockNote готовый UI, проверить непрерывное письмо и лицензии пакетов. Ссылки, transclusion, приватность и история — GMS |
| UI-12 | [JSON Forms](https://github.com/eclipsesource/jsonforms), [React Hook Form](https://github.com/react-hook-form/react-hook-form) | I; schema-driven формы, не полноценный конструктор |
| UI-13/14/15/19 | [Konva](https://konvajs.org/), [PixiJS](https://pixijs.com/), [Fabric](https://fabricjs.com/), [Paper.js](https://paperjs.org/) | I/A; Konva первым для 2D и карточек, примеры layers/transformer/free drawing/export. Координаты зоны, физические адреса, маска доступа — GMS |
| UI-15/16 | [dnd-kit](https://github.com/clauderic/dnd-kit), [Pragmatic DnD](https://github.com/atlassian/pragmatic-drag-and-drop), [React Grid Layout](https://github.com/react-grid-layout/react-grid-layout) | I; перенос между редакторами и виджеты; payload содержит ID и намерение, не копию сущности |
| UI-17 | [Tone.js](https://github.com/Tonejs/Tone.js), [Howler](https://github.com/goldfire/howler.js), [WaveSurfer](https://github.com/katspaugh/wavesurfer.js) | I; аудиограф, playback, waveform. Preview отдельно от эфира, gain отдельно от meter |
| UI-18 | Electron screen/BrowserWindow + собственная проекция | I/A; сравнить прежние GMS, Dungeon Revealer и его настольный вариант; отдельный безопасный payload, blackout после рестарта |
| UI-20 | [vis-timeline](https://github.com/visjs/vis-timeline), React Flow | I условно; Хроника и DAG — разные представления, история собственная |

## Круг 2: узкие механизмы
Обозначение V — документация/README просмотрены в этом круге; C — кандидат для дальнейшей проверки, не подтверждённый тестом.
| Задача | Источник | Как использовать / проверка |
|---|---|---|
| V Гексагональная сетка | [Honeycomb](https://github.com/flauwekeul/honeycomb) | I; обе ориентации, преобразование координат, границы; пример examples/a-star-path-finding как дополнительный ориентир |
| V Пространственный индекс | [RBush](https://mourner.github.io/rbush/) | I при измеренной необходимости; запрос видимой области и кандидатов hit-test; точная геометрия отдельно |
| V Кисть | [perfect-freehand](https://github.com/steveruizok/perfect-freehand) | I; контур из точек, давление; хранить исходный жест отдельно; не считать контур системой приватности |
| V Булева геометрия | [polygon-clipping](https://github.com/mfogel/polygon-clipping) | I; union/difference для маски и ластика, тесты дыр, самопересечений и краёв |
| V Кроп портрета | [react-image-crop](https://github.com/dominictobias/react-image-crop) | I; процентный crop, клавиатура; исходник неизменен, тест вертикального PNG |
| C Альтернативный кроп | [react-easy-crop](https://github.com/ValentinH/react-easy-crop) | I; круг, зум, вращение; сравнить с предыдущим, не ставить оба |
| V Поиск | [MiniSearch](https://github.com/lucaong/minisearch) | I; локальный fuzzy/prefix, boost рабочего набора; проверить русский язык, теги AND/OR отдельно |
| V Палитра команд | [cmdk](https://github.com/dip/cmdk) | I; выдача из реестра команд, предусловия и контекст GMS |
| V Хоткеи | [react-hotkeys-hook](https://github.com/JohannesKlauss/react-hotkeys-hook) | I; scopes, проверить ввод текста и фокус двух окон |
| V Визуальный конструктор | [Puck](https://github.com/puckeditor/puck) | I/A; MIT, собственные React-компоненты, config/data/render. Прототип конструктора листов и Пульта; шаблон не владеет значениями |
| C Иконки | [Lucide](https://github.com/lucide-icons/lucide) | I; единый словарь, подписи и доступность |
| C Цвет | [react-colorful](https://github.com/omgovich/react-colorful) | I; компактный picker стиля, не семантика доступа |
| C Числовые поля | [React Aria NumberField](https://react-spectrum.adobe.com/react-aria/NumberField.html) | I; HP, координаты, масштаб, локаль; произвольный урон/лечение одной командой |
| C Позиционирование | [Floating UI](https://floating-ui.com/) | I; picker у курсора, flip/shift/size, кнопки не уходят за край |
| C Мозаика | [Masonic](https://github.com/jaredLunde/masonic) | I условно; виртуализированная галерея, сравнить с обычной сеткой |
| C Графовая раскладка | [ELK.js](https://github.com/kieler/elkjs), [cytoscape-fcose](https://github.com/iVis-at-Bilkent/cytoscape.js-fcose) | I условно; иерархия/force-directed; не сбрасывать камеры и позиции на правке текста |
| C Миниатюры | [sharp](https://github.com/lovell/sharp) | I условно; worker, cache, EXIF, Windows native packaging |
| C Экспорт DOM | [html-to-image](https://github.com/bubkoo/html-to-image) | I условно; сравнить с Konva export, шрифты, прозрачность, DPI |
| C Тип файлов | [file-type](https://github.com/sindresorhus/file-type) | I; сигнатуры, не доверять расширению; ограничения размера |
| C Аудиометры | Web Audio AnalyserNode | I; измерение сигнала, dBFS, отдельный gain; проверить реальное устройство |
| C Сжатие | [fflate](https://github.com/101arrowz/fflate), [yauzl](https://github.com/thejoshwolfe/yauzl) | I условно; сначала аудит ZIP из base; защита traversal, zip bombs, staging |
| C Хранилище | [SQLite](https://sqlite.org/), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | I условно; транзакции, миграции, backup; сравнить с текущим форматом и проверить ABI Electron |
| C Патчи | [Immer](https://github.com/immerjs/immer) | I условно; forward/inverse patches, не заменяет DAG и доменные команды |
| C Валидация | [Ajv](https://github.com/ajv-validator/ajv) | I; JSON Schema на границе импорта, отдельно ссылки и история |
| C Property-based tests | [fast-check](https://github.com/dubzzz/fast-check) | I; случайные переносы, графы, undo, целостность |
| C E2E | [Playwright](https://github.com/microsoft/playwright), [Vitest](https://github.com/vitest-dev/vitest) | I; использовать существующие тесты; физический монитор проверять вручную |
| C Кубы | [RPG Dice Roller](https://github.com/dice-roller/rpg-dice-roller) | I условно; парсер выражений; правила способностей и журнал GMS |

## Приложения-доноры
| Источник | Роль |
|---|---|
| [Dungeon Revealer](https://github.com/dungeon-revealer/dungeon-revealer) | R/A после проверки лицензии: раскрытие карты, заметки, токены, отдельный игрок |
| [MapTool](https://github.com/RPTools/maptool) | R: слои, токены, локальная игра; иной стек |
| [Dungeoneering](https://github.com/luiscastilho/dungeoneering) | R: локальная очная игра, компактная карта; GPL-3.0 |
| [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt) | R: локальные файлы, карта рядом с заметками, отдельный игрок; AGPL-3.0 |
| [Cauldron](https://www.cauldron-vtt.net/) | R: лёгкий универсальный VTT |
| [Open-VTT](https://github.com/Khazlor/Open-VTT) | R: Godot, библиотека предметов и сетка |
| [CozyVTT](https://cozyvtt.com/) | R: нарративная игра, атмосфера; AGPL-3.0 |
| [Tableloom](https://github.com/daeken/Tableloom) | R: модули правил и приватность; зрелость и лицензия не проверены |
| [TagSpaces](https://github.com/tagspaces/tagspaces) | R: локальный каталог, теги, галереи; AGPL требует проверки |
| [Excalidraw](https://github.com/excalidraw/excalidraw) | R/A: инструменты холста, жесты, экспорт |
| [Blender](https://github.com/blender/blender), [Godot](https://github.com/godotengine/godot) | R: композиция редакторов, контекст, слои, инспектор; не переносить весь движок |
| [VS Code](https://github.com/microsoft/vscode) | R: команды, палитра, focus, view state; лицензии исходников и дистрибутива различать |
| [Logseq](https://github.com/logseq/logseq), [AFFiNE](https://github.com/toeverything/AFFiNE) | C/R: ссылки, блоки, локальная база знаний; проверить актуальные лицензии и архитектуру |
| [OBS Studio](https://github.com/obsproject/obs-studio) | R: preview/program, микшер, blackout |

## Композиция и приёмка
Предварительный минимальный стек для проверки: Electron + React/TS + Dockview + Radix + Tiptap + Cytoscape + Konva. Остальное добавлять по доказанной необходимости. Puck — отдельный spike, не обязательная зависимость. Не смешивать состояние библиотеки с доменным состоянием. Adapter -> command registry -> transaction -> world/history -> query/projection -> view. Хранить editor instance ID отдельно от layout slot; независимые камеры, фильтры и курсор. Публичная проекция строится по разрешениям, не из DOM мастера.

После отдельного разрешения на реализацию по каждой выбранной зависимости найти официальный пример и точный commit, проверить лицензию и Windows/offline, выполнить минимальный интеграционный spike, записать ограничения и решение adopt/adapt/reference/reject. Проверять AC-01..09 и UI-AC-01..10 из Foundation Kit. Не выдавать демо за интеграцию. Приоритет: сохранение черновика, безопасный экран игроков, карты/точки/HP, затем связность Полотна и Паутины, шаблоны и история. Стабильный игровой путь сохранять независимо от эксперимента. Не выпускать релиз.

## Ограничения исходного каталога до проверки в 07–08
Второй круг подтвердил описания Dockview, FlexLayout, BlockNote, Puck, MiniSearch, Honeycomb, RBush, perfect-freehand, polygon-clipping, react-image-crop, cmdk, react-hotkeys-hook и перечисленных новых VTT по публичным страницам. Остальные C — инженерные кандидаты, не проверенные реализации. Не проведены запуск демо, сравнение производительности, аудит исходников Classic, проверка всех лицензий и совместимости версий. Это каталог для принятия решений, а не готовый lockfile.
