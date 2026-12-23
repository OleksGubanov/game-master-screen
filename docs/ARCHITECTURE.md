# Архитектура Game Master Screen

**26.20.0** · Единственный клиент Studio. [Решения](DECISIONS.md) · [Модель данных](DATA_MODEL.md) · [Действия](COMMANDS.md)

## Запуск и границы

[Сборщик](../studio/build.mjs) встраивает React, CSS, шрифты, демоматериалы и лицензии в HTML через esbuild. Он создаёт манифест с версией корневого пакета и копирует Electron main, preload и LICENSE в `dist/studio`. Один каталог используют Electron при запуске и electron-builder для NSIS и ZIP. [Маркер ZIP](../portable.cjs) выбирает профиль, код приложения совпадает.

[main.cjs](../studio/main.cjs) выбирает профиль до ready, создаёт BrowserWindow мастера и разрешает дочернее окно только для about:blank. Включены sandbox и contextIsolation, интеграция Node в странице отключена. [preload.cjs](../studio/preload.cjs) предоставляет studioOutput.list / move / full. Обработчики проверяют отправителя, при перемещении ещё и ID дисплея. Системный полноэкранный режим обслуживается в main. При закрытии мастера закрывается окно игроков.

## Путь действия

```mermaid
flowchart TD
  UI["Мастер · React"] --> S["session · change / update"]
  UI --> G["game и layers"]
  G --> B["Черновик Book в change"]
  B --> S
  S --> I["io · save"]
  I --> DB["IndexedDB и каталог"]
  S --> F["frame · project / refresh"]
  F --> D["display · Projection"]
  D --> P["Окно игроков"]
  S --> A["audio · Web Audio"]
```

[main.tsx](../studio/main.tsx) после init монтирует приложение, диалоги, горячие клавиши и Projection. [layout](../studio/ui/layout.tsx) связывает дерево разбиений с 11 типами областей и пятью инструментами. [parts](../studio/ui/parts.tsx) содержит общие элементы. У React нет отдельного хранилища для каждого окна.

[session](../studio/engine/session.ts) держит один снимок и оповещает всех подписчиков useSyncExternalStore. Вызов change через Immer меняет Book, при необходимости запоминает прежний снимок и применяет микшер, затем планирует запись. update заменяет поля сеанса. Представления также вызывают эти функции напрямую. Пересчёт эфира зависит от обработчика. [Риски такого разделения](KNOWN_ISSUES.md).

| Область | Фактические границы |
| --- | --- |
| Сценарий и игра | [story](../studio/ui/story.tsx) ведёт чтение, сцены и журнал. [party](../studio/ui/party.tsx) изменяет состав и бой через [game](../studio/engine/game.ts). [tools](../studio/ui/tools.tsx) обслуживает броски, часы и быстрый звук |
| Карта | [map](../studio/ui/map.tsx) объединяет камеру, жесты и формы. [outline](../studio/ui/outline.tsx) меняет объекты и группы. [layers](../studio/engine/layers.ts) вычисляет маски, [shapes](../studio/ui/shapes.tsx) рисует геометрию |
| Файлы и музыка | [library](../studio/ui/library.tsx) и [music](../studio/ui/music.tsx) вызывают io напрямую. [audio](../studio/engine/audio.ts) управляет очередью, эффектами, GainNode и AnalyserNode. Громкость видео регулирует display |
| Показ | [frame](../studio/engine/frame.ts) вычисляет публичные данные. [display](../studio/ui/display.tsx) открывает окно, копирует стили и выводит React-портал. [composer](../studio/ui/composer.tsx) строит макет, Mosaic использует отрисовку display для листьев без plan. Эти два модуля импортируют друг друга |

Эфир, запас и история живут в процессе отображения мастера. Между окнами нет очереди IPC с подтверждениями кадров. Смена сцены оставляет эфир. При sync обновляется только соответствующая текущему виду карта без паузы. При повторной публикации refresh заново ищет источник, проверяет права и маски. Затем publish заменяет эфир и сдвигает историю. Подключение окна само по себе не подтверждает, что зритель видит нужный кадр.
