# Game Master Screen · Ширма мастера

**26.24.5** · Windows x64 · Studio · GPL-3.0-only
[Отчёт 05.1](docs/GMS_05_1_REPORT.md) · [Журнал](docs/GMS_05_1_CHECKPOINT.md) · [Матрица](docs/GMS_05_1_MATRIX.md) · [Ручная приёмка](docs/GMS_05_1_ACCEPTANCE.md) · [Интерфейс](docs/UI_ARCHITECTURE.md) · [План 05.2](docs/GMS_05_2.md)


[Сборка Windows 26.24.5 для проверки](https://github.com/OleksGubanov/game-master-screen/actions/runs/51647429838/artifacts/17793039514) · хранение в Actions до 29 декабря 2026, 20:56 по Киеву.

Локальное приложение для очных настольных игр. Мастер работает со сценарием, картами, персонажами и звуком. На необязательный второй экран можно отправить отдельный кадр для игроков.

[Руководство мастера](docs/QUICKSTART.md) · [Известные проблемы](docs/KNOWN_ISSUES.md) · [План развития](docs/ROADMAP.md)

![Рабочее место мастера](docs/screens/studio.jpg)

## Запуск из исходников

Используйте версии Node.js и npm из [package.json](package.json).

```sh
npm ci
npx install-electron
npm start
```

`npm test` проверяет TypeScript, собирает Studio и запускает тесты Node. `npm run build` создаёт установщик и переносимый ZIP в `dist`. Номер исходного кода не означает, что релиз опубликован. Автоматической публикации нет.

## Документация

| Вопрос | Действующий документ |
| --- | --- |
| Какие задачи решаем к игре и после неё | [Направление продукта](docs/PRODUCT_DIRECTION.md) · [Этапы](docs/ROADMAP.md) |
| Как импортировать файлы и проверить связи | [Библиотека ресурсов](docs/ASSET_MANAGER.md) |
| Где меняется поведение | [Архитектура](docs/ARCHITECTURE.md) |
| Что хранится в проекте | [Модель данных и формат](docs/DATA_MODEL.md) |
| Как вызываются действия | [Команды и план миграции](docs/COMMANDS.md) |
| Как проектировать интерфейс | [Дизайн и UX](docs/DESIGN.md) |
| Почему приняты эти решения | [Архитектурные решения](docs/DECISIONS.md) |
| Как проверить изменение | [Тестирование](docs/TESTING.md) |
| Как готовится модульный переход | [Аудит Studio](docs/MAIN_AUDIT.md) · [Карта модулей](docs/MODULE_MAP.md) · [Каталог переиспользования](docs/REUSE_CATALOG.md) · [Инвентаризация веток](docs/BRANCH_INVENTORY.md) |
| Как внести изменение | [Разработка](CONTRIBUTING.md) · [Модульные ветки](docs/BRANCHING.md) · [Версии](VERSIONING.md) · [Правила для агентов](AGENTS.md) |

[Лицензия](LICENSE)
