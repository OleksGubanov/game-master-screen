# Scenario Workspace 26.1.0 · порядок работы

Задание [Astra](SCENARIO_ASTRA.md) и [спецификация](SCENARIO_WORKSPACE_SPECIFICATION.md) относятся только к feature/scenario-workspace. База dd6464c05a7d9faf1ce5526357915f5fa859de30 совпадает с docs/philosophy. AGENTS.md регулирует исходную философию. Её тексты, планы и навигация остаются неизменными. В этой ветке реализация живёт в modules/scenario, зависимости по SHA вне исходников, документация в docs. Самостоятельная нумерация по образцу Map, первый пакет 26.1.0, без изменения версии Studio, публикации и тегов.

Применены [решения](../Decisions/Accepted.md), [сценарий](../Modules/Scenario.md), [ссылки](../World/References.md), [действия](../Design/Context_Actions.md), [контекст](../Architecture/Workspace_Context.md), [владение](../Architecture/Data_Ownership.md). [Заключение](../Debates/2026-12-27_Object_Cards_Independent_Review.md) учтено как рекомендация. Правила main прочитаны на 8bb426906f729acd9b131745b17d4b39864d81a3 (AGENTS, CONTRIBUTING, VERSIONING, docs/BRANCHING, MODULE_ENGINEERING, ROADMAP, DESIGN, COMMANDS). Новый потребитель использует публичные входы. Изменения контрактов других модулей не требуются. Сначала проверяем ядро без DOM, затем реальный хост, браузер, перенос и сбои. При смене ревизий повторяем тесты потребителя и проверяем миграцию на копии.

## Аудит до реализации

Пути в таблице относительны к указанной ревизии. Воспроизведение через `git show <SHA>:<путь>` после fetch. Это анализ исходников, отдельно от результатов тестов.

| Источник и SHA | Доказательство | Решение |
| --- | --- | --- |
| feature/object-cards 92758f84ab6b2bc63403b564ef4c0ae684c5a115 | core.mjs, src/model.mjs (node, block, references, проверка rich), src/store.mjs (transact, permit, reverse, replay, subscribe), src/definitions.mjs (prepareDefinitions), core.test.mjs строки 73–161. src/storage.mjs сохраняет таблицы отдельно от контекста. | **reuse** Store 26.6.0 и публичный вход src/workspace.mjs. **adapt** составную команду. Общий стек data затрагивает последние правки других авторов, локальная отмена требует адресной компенсации. Не импортировать приватный DOM. |
| feature/map-workspace 2ffb9d3f1926074c0e46e03d4abc37e1dd044187 | contracts/pins.json, scripts/deps.mjs, modules/map/src/world.mjs (openStore, rootId), storage.mjs (проверка ревизии и backup в одной транзакции), tests/slice.test.mjs | **reuse** фиксацию зависимостей. **adapt** запись и техническую категорию. **reject** вторую модель координат и редактор карты. |
| archive/experiment-consolidation 2eb06dbaeab6f2d9530354d0bbfe6436de46d536 | package.json 0.3.0, src/explore/note.tsx (findText, importFiles), nodes.tsx (EntityRef), sync.ts (broadcast), tests/explore.test.cjs. src/canvas/model.ts описывает zone/map/card. desktop/storage.ts использует node:sqlite. | **adapt** Tiptap, атомы, перенос фактических шагов между схемами и поиск. **reject** заимствование Canvas карты, React-хоста, SQLite и передачи произвольного HTML. |
| archive/experiment-foundation-implementation 454c43116606b8cc17421be6e7c51822e990205b | src/explore/note.tsx, nodes.tsx, sync.ts, tests/explore.test.cjs AC-03 и UI-10 (повторяющийся текст). См. git diff с 0.3.0 по src/explore. | **adapt** тест курсора. **reject** параллельную модель World и независимую отмену Tiptap при создании узла. |
| archive/experiment-spatialdock 4518a6f646b38c0726061d4aa4d647815c4dcecf | package.json 0.4.1 и vendor/spatialdock-26.4.0-f1209b1ddeb6b96f32a33f82e76437625b9f759a.tgz, src/workspace/Host.tsx, adapter.ts, tests/docks.cjs | **adapt** жизненный цикл create/dispose и проверки через публичные действия. **reject** устаревший SDK 26.4.0. |
| OleksGubanov/SpatialDock baa50b24d81683b4b13ec3b5059d466947878d99 | STABLE.md на 435b051c9305fa6f8471f374ef65707bdc8f0b74 закрепляет 26.8.4. src/core/index.ts, src/renderer/index.ts создаёт instanceId заново, tests/integration.mjs | **reuse** неизменённые core, renderer и themes. Контекст привязывается к сохраняемому пути области и типу содержимого. |
| feature/nexus-kit 2afb924ac14af7cc63b978c6c37ded87c99ec337 | src/references.mjs (resolve, plain, normalize), src/store.mjs, core.test.mjs | **reject** старый Store и вывод fallback для исчезнувшего узла. **adapt** разграничение вхождения и цели, MIME перетаскивания. |
| archive/nexus-design-2026-12-27 60a03c1832f52d2bea2bd94809803f8cba8e86a3 | git diff с архивом 0.4.1 меняет только docs/nexus/ARCHITECTURE.md | **reject** как отдельную реализацию. |

Архивы Foundation, Consolidation, SpatialDock-эксперимент и Map указывают GPL-3.0-only. LICENSE взята из Map. В пакетах Object Cards, Nexus Kit и отдельном SpatialDock нет собственной лицензии в корне, они private. Использование здесь ограничено разработкой для владельца, права внешнего распространения требуют уточнения. Tiptap и ProseMirror под MIT, Lucide под ISC и MIT. Шрифты Golos Text и Lora используют SIL OFL. Версии npm фиксируются lock-файлом. Тексты лицензий включены в HTML и NOTICES.txt.

При повторной сверке feature/map-workspace обновилась до f252ec310c14d8e3aec0107cb6b5e16ce189f360. В modules/map/src/index.mjs появился публичный вход. Версии Object Cards и SpatialDock в contracts/pins.json совпали. Взяли этот SHA для проверки через project, state, move, tokens, openStore без зависимости редактора от пакета Map. Встроенная политика openStore запрещает прямое удаление узла. Для отмены последнего неизменённого создания задействована штатная отмена Store с проверкой транзакции. Если состояние уже изменилось и политика запрещает необходимое удаление, команда отклоняется целиком. В демо сохранены подстановки ресурсов.

## Маршрут

- [Модуль и запуск](../modules/scenario/README.md)
- [Контракт и хранение](API.md)
- [Проверка и ограничения](ACCEPTANCE.md)
