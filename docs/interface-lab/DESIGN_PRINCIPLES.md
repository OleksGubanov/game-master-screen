# Выбор взаимодействия

Откройте [три эскиза](variants.html) в браузере. Это сравнение стоимости действий до прототипа. Числа означают клики или законченные жесты, без учёта времени на поиск.

|Вариант|Разделение и граница|Палитра|Сжатие и таймер|Композиция|
|---|---|---|---|---|
|A, постоянные команды|1 клик, много кнопок|Длинный список, 2 клика|Текст теряется под кнопками, остаётся полная полоса|Постоянные ручки удобны только при настройке|
|B, заголовок 30 px|1 жест из угла либо 2 клика, полоса 4 px|Группы и поиск, 2 клика|Время остаётся в заголовке, боковая полоса поворачивается|1 клик открывает настройку всей композиции|
|C, скрытые команды|Вызов меню и выбор границы|Каскад, 3 действия|Иконки экономят место, два таймера трудно отличить|Контекстные команды сложно обнаружить|

Выбран B. Плату за одну строку оправдывают постоянно видимые название и точка захвата. Длинное перемещение дублируется меню для разделения. Пример открывается отдельно, первый запуск сохраняет одну пустую область. Цвет выделяет текущую рамку и основное действие.

## Источники

|Технический механизм|Источник|Применение|
|---|---|---|
|Area splitting, joining, toggle maximize|[Blender Areas](https://docs.blender.org/manual/en/latest/interface/window_system/areas.html)|Угол делит, граница меняет размер, максимум сохраняет дерево. При объединении содержимое соседней ветви остаётся во вкладках.|
|Dock options menu|[Godot](https://docs.godotengine.org/en/stable/tutorials/editor/customizing_editor.html)|Редкие действия в меню заголовка.|
|Panel docking|[Unreal Editor](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-interface-and-navigation)|Подсветка при переносе и укладка у края.|
|Icon-only toolbar|[DaVinci Resolve 18, с. 52](https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_18_Reference_Manual.pdf#page=52)|Масштаб поверх изображения.|
|Studio Mode, Preview/Program|[OBS Studio](https://obsproject.com/kb/obs-studio-overview)|Публичное окно получает только демонстрационную иллюстрацию.|
|Tab groups|[Obsidian](https://obsidian.md/help/tabs)|Несколько состояний занимают одну рамку.|
|Splitter layout|[Qt Designer](https://doc.qt.io/qt-6.12/designer-layouts.html)|Одна граница обслуживает двух детей.|
|Size container queries|[MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_size_and_style_queries)|Локальные пороги и единицы cqw/cqh.|

## Доноры GMS

Изученные срезы и точки сравнения в этом репозитории.

- archive/classic, src/main.js. Выделенное окно ведущего и дочернее окно. Для лаборатории выбрана отдельная сессия показа.
- archive/26.19.1, docs/FUSION-26.19.md и studio/ui/layout.tsx. Разделение профилей и захват области.
- main, Studio 26.24.5, docs/UI_ARCHITECTURE.md и studio/ui/layout.tsx. Дерево разбиений и левая точка выбора редактора. Команды конкретного инструмента остаются в теле.
- experiment/next, src/main.tsx и README. Потеря локального черновика при смене типа послужила причиной хранить состояние экземпляра вне React-представления и дать отмену замены.
- experiment/foundation-implementation, src/main.tsx и scripts/build.mjs. Отдельная поставка Electron, сборка esbuild, шрифт Golos.
- 3ac04bd, src/ui/workbench.tsx. Dockview и регистрация панелей. Для строгой пары смежных размеров и вертикального сворачивания в Lab хватает дерева из двух детей.
- 2eb06db, docs/workspace и src/ui/workbench.tsx. Независимая проекция, единый реестр, повторное использование механики панелей внутри. Из scripts/windows.mjs перенесены загрузка Electron, сверка SHA-256, проверки MZ/PE/x64, переименование exe и подстановка приложения. Финальную упаковку выполняет upload-artifact. Сохранена LICENSE. Остальная реализация лаборатории самостоятельна.
