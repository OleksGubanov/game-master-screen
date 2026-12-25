# GMS Interface Lab · 0.1.0

Экспериментальный рабочий стол для Windows x64. [Сборки](https://github.com/OleksGubanov/game-master-screen/actions?query=branch%3Aexperiment%2Finterface-lab) · [Приёмка и снимки](docs/interface-lab/ACCEPTANCE.md) · [Управление](docs/interface-lab/INTERACTION_SPEC.md)

Войдите в GitHub, откройте успешный запуск и скачайте артефакт GMS-Interface-Lab-0.1.0-win-x64. Распакуйте весь ZIP и запустите GMS.exe. Сборка без подписи. Профиль остаётся в %APPDATA%/GMS-Interface-Lab.

![Рабочая область](docs/interface-lab/first.jpg)

Начните с кнопки «Справа» или откройте «Пример». F2 меняет редактор. Переносите область за название. Меню доступно правой кнопкой по заголовку. Ctrl+Z отменяет изменение раскладки.

[Проектирование](docs/interface-lab/DESIGN_PRINCIPLES.md) · [Архитектура](docs/interface-lab/ARCHITECTURE.md) · [Компоненты](docs/interface-lab/COMPONENT_SYSTEM.md) · [Расширение](docs/interface-lab/EXTENDING.md)

Для разработки установите Node 24, выполните npm install и npm start. Для упаковки выполните npm run dist:win в чистой копии. GitHub Actions архивирует содержимое portable напрямую. GPL-3.0-only.
