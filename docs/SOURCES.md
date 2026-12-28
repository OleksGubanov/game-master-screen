# Источники GMS Unified

Снимки веток OleksGubanov/game-master-screen и OleksGubanov/SpatialDock. Корень создан через git worktree add --orphan. База совместимости взята из contracts/pins.json стенда Presentation.

| Компонент | Ветка | Версия | Коммит | Вход | Лицензия |
|---|---|---|---|---|---|
| cards | feature/object-cards | 26.8.0 | d3ef6d14e6577552685a2762d318bf965f8fc4b3 | core.mjs, src/workspace.mjs | private |
| dock | main | 26.8.4 | baa50b24d81683b4b13ec3b5059d466947878d99 | src/core/index.ts, src/renderer/index.ts | private |
| map | feature/map-workspace | 26.2.0 | 01786a44cb0361cd2d675d50ddeb7c36da030969 | modules/map/src/index.mjs | GPL-3.0-only |
| scenario | feature/scenario-workspace | 26.1.0 | 8cecc85ab3a4e5677f84890c5766ceceab574575 | modules/scenario/src/index.mjs | GPL-3.0-only |
| presentation | feature/presentation-workspace | 26.1.0 | 51177558cab5c721ce959d8477a988c727d4fa7f | modules/presentation/src/index.mjs, desktop/main.mjs | GPL-3.0-only |
| philosophy | docs/philosophy | docs | dd6464c05a7d9faf1ce5526357915f5fa859de30 | GMS_PHILOSOPHY.md | GPL-3.0 |

HEAD всех веток GMS совпали с матрицей. У SpatialDock HEAD 435b051c9305fa6f8471f374ef65707bdc8f0b74. Используется проверенный код baa50b24. У Cards и SpatialDock в корне отсутствует отдельная лицензия на распространение. Это внутренняя проверочная сборка владельца. Публичное распространение требует подтверждения прав. Номер первой независимой сборки по схеме ГГ.Номер.Исправление — 26.1.0.

## Интеграционная сборка 26.2.0

Таблица и contracts/pins.json фиксируют происхождение кода. В ветке experiment/unified-mvp поверх базы ab8017ae внесены локальные изменения Desktop, Presentation, Map, Object Cards и Scenario. Версии исходных модулей и формат gms.unified 1 сохранены. Новый пульт и операции библиотеки входят в крупное обновление Unified по схеме ГГ.Номер.Исправление. Для сравнения поведения использованы архивы Classic, 26.19.1, Studio 26.24.5, experiment-consolidation и experiment-spatialdock. Исходные ветки не менялись.

## Вересковый мёд · 26.3.0

Новая ветка создана от c47caa4b6d3d73be560a090b79c5e34b4ba988ee. Зафиксированные выше версии отражают происхождение модулей. Изменения карты, показа, библиотеки и настольных действий находятся в этой ветке. Новых разрешений на сторонние компоненты это описание не предоставляет.

Восемь звуков окружения и эффектов в desktop/heather/sounds созданы для этого шаблона с помощью Sound. Фоны подготовлены для циклического воспроизведения, уровни выровнены, аудио кодировано в Ogg Vorbis. Записей реальной игровой группы, чужих музыкальных произведений и исходных файлов пользователей в демонстрационном проекте нет.
