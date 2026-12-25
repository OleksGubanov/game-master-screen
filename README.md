# GMS Next · экспериментальная основа

Ветка `experiment/base` даёт следующему разработчику запускаемую оболочку и задание на первый эксперимент. При старте открывается одно окно с названием и идентификатором эксперимента. Редакторы и хранение миров предстоит реализовать.

Исходная точка — [main · 1cd4259451ada145345ff77ba1b4538c6e55149c](https://github.com/OleksGubanov/game-master-screen/commit/1cd4259451ada145345ff77ba1b4538c6e55149c). Рабочий GMS остаётся в `main`. У эксперимента отдельные данные, имена пакетов и техническая версия.

## Запуск

Нужны Node.js **24.18.0** и npm **11.16.0**. В чистой рабочей копии выполните из корня репозитория

```sh
git switch experiment/base
npm ci
npx --no-install install-electron
npm start
```

Для первого запуска нужен доступ к загрузке Electron. При повторном запуске достаточно `npm start`.

| Команда | Результат |
| --- | --- |
| `npm run build` | Собранное приложение в `dist/app` |
| `npm test` | Строгая проверка TypeScript и сборка без запуска окна |
| `npm run smoke` | Короткий запуск Electron с временным профилем и автоматическим закрытием |
| `npm run dist:win` | NSIS и переносимый ZIP для Windows x64 в `dist`, публикация отключена |

Профиль по умолчанию в Windows — `%APPDATA%\gms-next-base`. Для отдельного варианта задайте свой `gmsExperiment` в [package.json](package.json) или переменную `GMS_EXPERIMENT` **до сборки**. Пример для PowerShell

```powershell
$env:GMS_EXPERIMENT = "astra"
npm start
```

## С чего начать

1. [Правила работы](AGENTS.md) определяют границы эксперимента.
2. [Философия](docs/PHILOSOPHY.md) объясняет замысел автора.
3. [Техническая основа](docs/TECHNICAL_BASE.md) описывает доступный код, профили и сборку.
4. [Архитектура](docs/ARCHITECTURE.md) предлагает модель мира и контракты подсистем.
5. [Объём первого эксперимента](docs/EXPERIMENT_SCOPE.md) задаёт работу Astra и проверку за игровым столом.

Автор проекта — **OleksGubanov**. [GPL-3.0-only](LICENSE).
