# 4. Диалоги, раскладки, настройки и общие элементы

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Контейнеры и всплывающие элементы

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O309**<br>[O §9.5 L309][docO309]<br>[B §4.1 L81][docB81]<br>[B §4.2 L108][docB108]<br>[B §4.2 L129][docB129] | Неблокирующая настройка карты | INCORRECT<br>D09 | showModal блокирует проверку результата на карте, изменения уже применяются | [Map.tsx 499–506][codem499-506]<br>[elements.tsx 104–155][codee104-155]<br>M2 | Вынести в Свойства открытой карты | Поворачивать камеру во время настройки |
| **O311**<br>[O §9.5 L311][docO311]<br>[B §4.2 L125][docB125] | Контекстное редактирование карты | PARTIAL<br>D10 | Сетка в зоне, фон в листе, совместный доступ через диалог | [Sheet.tsx 54–84][codes54-84]<br>[Sheet.tsx 327–333][codes327-333]<br>[Map.tsx 499–506][codem499-506] | Единая вкладка проекции и зоны | Из одной цели настраиваются оба |
| **O313**<br>[O §9.5 L313][docO313]<br>[B §4.2 L106][docB106]<br>[B §4.2 L112][docB112] | Фон не увеличивает содержимое | INCORRECT<br>D09 | Лимит .sheet .preview отсутствует у Illustration в Dialog | [Sheet.tsx 193–204][codes193-204]<br>[editors.css 333–340][codez333-340]<br>M2 | Ограничение внутри компонента изображения | Обе пропорции вписываются без роста scrollWidth |
| **O315**<br>[O §9.5 L315][docO315] | Компактная миниатюра в настройках | MISSING<br>D09 | img наследует естественный размер | [Sheet.tsx 193–203][codes193-203] | Общий ограниченный предпросмотр | Изображение и действия видны одновременно |
| **O362**<br>[O §12 L362][docO362]<br>[B §4.2 L110][docB110] | Прежний импорт карты | UNVERIFIED<br>D09 | Найдены создание зоны и загрузка фона, самостоятельный прежний путь не опознан | [Map.tsx 462–469][codem462-469]<br>[store.ts 179–193][codea179-193] | Уточнить версию и вход, повторить отдельно | Записаны точный путь и размеры до и после |
| **O363**<br>[O §12 L363][docO363]<br>[B §4.2 L104][docB104] | Нет горизонтальной прокрутки | INCORRECT<br>D09 | 2419 пикселей внутри 428 | [main.css 266–288][codey266-288]<br>[editors.css 333–340][codez333-340]<br>M2 | Учитывать min-content потомков и пределы viewport | scrollWidth ≤ clientWidth для PNG и JPEG |
| **O364**<br>[O §12 L364][docO364]<br>[B §4.2 L102–103][docB102-103] | Устойчивые пропорции | INCORRECT<br>D09 | При JPEG доступно 428 × 679 при содержимом 531 × 2347 | [main.css 266–288][codey266-288]<br>M2 | Подобрать размер по задаче и области | Проверить узкую и широкую ориентацию в 1366 × 768 |
| **O365**<br>[O §12 L365][docO365]<br>[B §4.2 L105][docB105] | Изображение ограничено доступным местом | INCORRECT<br>D09 | JPEG показан 512 × 2048 | [Sheet.tsx 193–204][codes193-204]<br>[Map.tsx 499–506][codem499-506]<br>M2 | Применять contain независимо от родителя | Та же рамка в Свойствах, выборе и диалоге |
| **O366**<br>[O §12 L366][docO366]<br>[B §4.2 L107][docB107] | Доступ к действиям | INCORRECT<br>D09 | «Готово» вне видимой части внутри общего скролла | [elements.tsx 140–153][codee140-153]<br>[Map.tsx 499–506][codem499-506]<br>M2 | Развести прокрутку тела и постоянные действия | Действия достижимы сразу мышью и Tab |
| **O367**<br>[O §12 L367][docO367] | Размер выбора соразмерен выдаче | INCORRECT<br>D09 | Один результат оставил 438 × 556 из-за фиксированной высоты | [main.css 293–295][codey293-295]<br>M2 | Ограничить только максимум | Одна строка занимает высоту содержания, 500 прокручиваются |
| **O369**<br>[O §12 L369–371][docO369-371]<br>[B §4.2 L118][docB118]<br>[B §4.2 L127][docB127] | Общий Dialog | IMPLEMENTED | Один HTML dialog с обработкой закрытия | [elements.tsx 104–155][codee104-155] | Сохранить для действительно блокирующих решений | Esc закрывает верхний диалог |
| **B119**<br>[B §4.2 L119][docB119] | Общий Popup | MISSING<br>D09 | Временные формы используют модальный контейнер | [elements.tsx 104–155][codee104-155] | Ввести политику открытий по назначению | Выбор не блокирует соседнюю карту |
| **B120**<br>[B §4.2 L120][docB120] | Привязанный Popover | MISSING<br>D09 | Привязки к якорю нет | [elements.tsx 104–155][codee104-155]<br>[elements.tsx 487–508][codee487-508] | Общий слой привязки, фокус и закрытие | У края открывается внутрь рабочей области |
| **B121**<br>[B §4.2 L121][docB121] | Переиспользуемый Picker | IMPLEMENTED | Browse принимает доменный фильтр и callback | [elements.tsx 487–508][codee487-508] | Оставить контракт выбора | И у контейнера, и у изображения доступны только подходящие цели |
| **B122**<br>[B §4.2 L122][docB122] | ContextMenu как механизм | MISSING<br>D08 | Единой модели команд меню нет | [elements.tsx 284–292][codee284-292]<br>[Note.tsx 136–182][coden136-182] | Генерировать из возможностей цели | Одинаковая команда доступна на клавиатуре и ПКМ |
| **B123**<br>[B §4.2 L123][docB123] | ImagePreview | PARTIAL<br>D09 | Illustration используется несколько раз, миниатюра каталога отдельная, контекст влияет на размер | [Sheet.tsx 193–224][codes193-224]<br>[elements.tsx 445–464][codee445-464] | Один измеряемый примитив с вариантами | Одинаковая картинка не меняет геометрию родителя |
| **B124**<br>[B §4.2 L124][docB124] | ScrollContainer | PARTIAL<br>D09 | Общая .scroll есть, Dialog её правила не наследует | [main.css 221–226][codey221-226]<br>[main.css 266–298][codey266-298] | Задать ось, ограничения и место действий | Прокручивается только область длинного содержимого |

## Рабочие места и настройки

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O377**<br>[O §13 L377–379][docO377-379]<br>[B §4.10 L289–291][docB289-291] | Сброс в управлении рабочим местом | INCORRECT<br>D20 | Постоянная кнопка footer сбрасывает типы, размеры и split, оставляет камеры и цели | [Workspace.tsx 346–377][codew346-377] | Перенести в настройки и объяснить объём | В строке состояния нет сброса, настройки возвращают выбранный пресет |
| **O383**<br>[O §13 L383][docO383]<br>[B §4.1 L79][docB79] | Несколько рабочих пространств | MISSING<br>D07 | По ключу проекта хранится одна Layout | [layout.ts 27–54][codel27-54]<br>[storage.ts 50–56][coded50-56] | Идентификаторы рабочих пространств | Два набора областей одного мира переключаются без журнала |
| **O384**<br>[O §13 L384][docO384]<br>[B §4.10 L297][docB297]<br>[P §9 L96][docP96] | Именованные раскладки | MISSING<br>D07 | Только initialLayout и текущее значение | [layout.ts 27–54][codel27-54] | Снимок конфигурации с именем | Сохранить и открыть две схемы |
| **P96**<br>[P §9 L96][docP96]<br>[A §Компоновка и жесты L184][docA184] | Перенос UI отдельно от мира | MISSING<br>D07 | ZIP проекта UI не содержит, отдельного экспорта нет | [storage.ts 104–117][coded104-117] | Согласовать переносимый пресет | Чужая раскладка не переносит приватные ID |
| **O385**<br>[O §13 L385][docO385]<br>[B §4.1 L91–92][docB91-92]<br>[X §Редакторы и рабочее мест L7][docX7] | Изменение и запись размеров | IMPLEMENTED | Размеры в долях, движение разделителя обновляет Layout | [Workspace.tsx 212–271][codew212-271]<br>[storage.ts 50–56][coded50-56]<br>M10 | Сохранить доли и проверку указателем | После повторного открытия сохраняется соотношение с допуском округления |
| **O386**<br>[O §13 L386][docO386]<br>[P §9 L96][docP96] | Сворачивание по оси | IMPLEMENTED | 34 px в нужном направлении, доли остаются | [Workspace.tsx 136–155][codew136-155]<br>[Workspace.tsx 248–268][codew248-268]<br>[desk.css 233–250][codeu233-250]<br>M4 | Сохранить поведение | Стопка оставляет заголовок, ряд полоску |
| **O387**<br>[O §13 L387][docO387] | Восстановление состояния | PARTIAL<br>D07 | Сворачивание сохраняет поиск, объединение удаляет компонент Г | [Workspace.tsx 202–210][codew202-210]<br>[Workspace.tsx 266–276][codew266-276]<br>M4 | Хранить полезное состояние вне жизненного цикла React | Оба действия обратимы для поисковой строки |
| **O388**<br>[O §13 L388][docO388]<br>[B §4.10 L298][docB298]<br>[A §6 L160][docA160] | Настройки экземпляра | PARTIAL<br>D07 | Есть pin, compact, камеры, нет прокрутки, курсора и выбранного инструмента в сохранении | [layout.ts 17–27][codel17-27]<br>[Map.tsx 70–80][codem70-80] | Схема состояния на редактор и область | Два экземпляра восстанавливаются раздельно |
| **O389**<br>[O §13 L389][docO389]<br>[E §1 L16][docE16] | Переназначение типа | IMPLEMENTED | В каждой области доступен один из девяти типов | [Workspace.tsx 157–173][codew157-173]<br>M4 | Сохранить | Переключить карту в Дерево и обратно |
| **O390**<br>[O §13 L390][docO390]<br>[B §4.1 L93][docB93]<br>[B §4.1 L77][docB77] | T и N | PARTIAL<br>D08 | Работают над Картой вне ввода. В остальных окнах нет механизма контейнеров | [Workspace.tsx 380–415][codew380-415]<br>M4 | Область объявляет панели и текущие команды | T и N действуют только на поддерживающий контейнер, текст не перехватывается |
| **O391**<br>[O §13 L391][docO391]<br>[B §4.10 L295][docB295] | Глобальные предпочтения | MISSING<br>D20 | Общей модели настроек нет | [layout.ts 27–54][codel27-54] | Описать общие значения и сбросы | Сменить базовую плотность для двух миров |
| **B296**<br>[B §4.10 L296][docB296] | Настройки проекта | PARTIAL<br>D20 | Сетка задана в зонах, значений по умолчанию мира нет | [model.ts 44–61][codeb44-61]<br>[model.ts 111–119][codeb111-119] | Добавить настройки проекта отдельно от игровой даты | Новая карта получает масштаб проекта |
| **B299**<br>[B §4.10 L299][docB299] | Настройки типа редактора | PARTIAL<br>D20 | Параметры только конкретного окна и константы | [Map.tsx 70–84][codem70-84]<br>[layout.ts 17–27][codel17-27] | Профиль типа | Изменение профиля влияет на новые области |
| **B300**<br>[B §4.10 L300][docB300] | Настройки объекта | IMPLEMENTED | Поля зоны и фишки записываются командами | [space.ts 52–87][codep52-87]<br>[Sheet.tsx 54–85][codes54-85] | Сохранить | Две зоны могут иметь разную сетку |
| **B301**<br>[B §4.10 L301][docB301]<br>[A §Один ответ на «Где я?» L149][docA149]<br>[P §16 L156][docP156] | Наследование и переопределения | MISSING<br>D20 | privateToken и начальная раскладка жёсткие, нет поиска значения по уровням | [model.ts 11–18][codeb11-18]<br>[layout.ts 39–53][codel39-53] | Согласовать приоритеты, показывать источник | Сброс возвращает нижележащее значение |
| **O393**<br>[O §13 L393][docO393]<br>[A §Компоновка и жесты L184][docA184]<br>[B §4.10 L303][docB303] | Гибкая композиция | ARCHITECTURE_DEVIATION<br>D07 | Две фиксированные области и единственное деление справа | [Workspace.tsx 212–280][codew212-280]<br>[layout.ts 14–38][codel14-38] | Сохранив Pane, отделить структуру контейнеров | Разделить левую область без изменения Desk |

## Общие механизмы

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O487**<br>[O §17 L487][docO487]<br>[B §4.1 L78][docB78] | Кнопки | PARTIAL<br>D08 | Есть Btn с title и aria-label, рядом прямые button с отдельными правилами | [elements.tsx 75–87][codee75-87]<br>[elements.tsx 448–455][codee448-455]<br>[Workspace.tsx 357–368][codew357-368] | Общий контракт командной кнопки | Иконки получают имя и состояние доступности |
| **O488**<br>[O §17 L488][docO488]<br>[P §9 L98][docP98] | Меню с клавишей и действием | MISSING<br>D08 | Селекты и кнопки без общего источника команд | [Workspace.tsx 157–180][codew157-180]<br>[elements.tsx 75–87][codee75-87] | Связать подпись с назначением | Смена клавиши обновит меню |
| **O489**<br>[O §17 L489][docO489] | Единое контекстное поведение | PARTIAL<br>D08 | ПКМ палитры меняет список, текстовый чип не реагирует так же | [elements.tsx 283–293][codee283-293]<br>[Note.tsx 162–181][coden162-181]<br>M3 | Общее меню | Нет побочного эффекта без выбора |
| **O490**<br>[O §17 L490][docO490] | Ссылки во всех редакторах | PARTIAL<br>D05 | Общий NodeButton не охватывает текст и журнал | [Note.tsx 32–48][coden32-48]<br>[elements.tsx 257–294][codee257-294] | Одна модель и адаптеры | Совпадают команды, тип и имя |
| **O491**<br>[O §17 L491][docO491] | Общая политика попапов | PARTIAL<br>D09 | Общий блокирующий Dialog без классов задач | [elements.tsx 104–155][codee104-155]<br>M2 | Назначение и правила фокуса на уровне оболочки | Обычный перенос не создаёт модальное окно |
| **O492**<br>[O §17 L492][docO492] | Выбор объектов | PARTIAL<br>D09 | Picker общий, выбор ссылки метки перебирает весь мир собственным select | [elements.tsx 382–401][codee382-401]<br>[MapDialogs.tsx 30–45][codev30-45] | Общий источник и ограничения | Архив и фильтры работают согласованно |
| **O493**<br>[O §17 L493][docO493] | Одинаковое ограничение превью | INCORRECT<br>D09 | Параметры зависят от .sheet | [editors.css 333–340][codez333-340]<br>[Sheet.tsx 193–203][codes193-203]<br>M2 | Владение размером внутри превью | Перенос компонента не ломает размер |
| **O494**<br>[O §17 L494][docO494]<br>[B §4.1 L77][docB77] | Контекстные панели свойств | PARTIAL<br>D10 | Общий лист существует наряду со специальной нижней формой | [Sheet.tsx 281–342][codes281-342]<br>[Map.tsx 338–380][codem338-380] | Единый выбор цели и уровни детализации | Лист проекции доступен без нижней панели |
| **O495**<br>[O §17 L495][docO495] | Панели инструментов | PARTIAL<br>D08 | Разные наборы кнопок без единой модели варианта | [Map.tsx 182–206][codem182-206]<br>[Canvas.tsx 64–96][codec64-96] | Объявление доступных инструментов в редакторе | Новая группа получает подсказку и горячую клавишу |
| **O496**<br>[O §17 L496][docO496]<br>[B §4.1 L80][docB80] | Горячие клавиши | PARTIAL<br>D08 | Общая проверка ввода только в Workspace, Esc подписан в каждом Board | [Workspace.tsx 380–413][codew380-413]<br>[Map.tsx 90–103][codem90-103] | Маршрутизация по фокусу | Одно событие не сбрасывает чужой жест |
| **O497**<br>[O §17 L497][docO497]<br>[E §1 L18][docE18] | Строка состояния | PARTIAL<br>D08 | Статус сохранения динамичен, подсказка про перенос статична | [Workspace.tsx 346–379][codew346-379] | Привязать подсказку к команде | При вводе видны команды текста |
| **O498**<br>[O §17 L498][docO498]<br>[X §Ввод L19][docX19] | Подсказки | PARTIAL<br>D08 | Системный title не имеет общей политики задержки и клавиатурного доступа | [elements.tsx 75–87][codee75-87]<br>[Note.tsx 42–48][coden42-48] | Добавить описание при фокусе | Пояснение читается без мыши |
| **O499**<br>[O §17 L499][docO499] | Единая прокрутка | PARTIAL<br>D09 | У списков есть .scroll, диалог прокручивается целиком | [main.css 221–225][codey221-225]<br>[main.css 266–298][codey266-298] | Вынести контейнер тела | Длинная выдача не сдвигает действия |
| **O500**<br>[O §17 L500][docO500] | Общий базовый Drag & Drop | IMPLEMENTED | Одинаковый MIME для узла, проверяется ID текущего мира | [store.ts 299–315][codea299-315]<br>M3 · M5 · M6 | Сохранить совместимость внутри проекта | Тот же источник принимают карта, Пульт и текст |
| **O501**<br>[O §17 L501][docO501] | Выделение | PARTIAL<br>D07 | Общий ID есть, не различает элемент и представление | [store.ts 128–135][codea128-135]<br>[Canvas.tsx 158–165][codec158-165]<br>[Map.tsx 303–311][codem303-311] | Добавить источник и типизированную цель | Свойства отличают выбранное вхождение от узла |
| **O503**<br>[O §17 L503–505][docO503-505] | Доступность и расширяемость | PARTIAL<br>D08 | Btn маркирован, на SVG-точках и div-токенах только события мыши | [Map.tsx 236–315][codem236-315]<br>[elements.tsx 75–87][codee75-87] | Обеспечить клавиатурный эквивалент | Точку и токен можно выбрать и открыть с клавиатуры |

[docO309]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L309
[docB81]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L81
[docB108]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L108
[docB129]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L129
[codem499-506]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L499-L506
[codee104-155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L104-L155
[docO311]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L311
[docB125]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L125
[codes54-84]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L54-L84
[codes327-333]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L327-L333
[docO313]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L313
[docB106]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L106
[docB112]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L112
[codes193-204]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L193-L204
[codez333-340]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/editors.css#L333-L340
[docO315]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L315
[codes193-203]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L193-L203
[docO362]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L362
[docB110]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L110
[codem462-469]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L462-L469
[codea179-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L179-L193
[docO363]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L363
[docB104]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L104
[codey266-288]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/main.css#L266-L288
[docO364]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L364
[docB102-103]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L102-L103
[docO365]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L365
[docB105]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L105
[docO366]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L366
[docB107]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L107
[codee140-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L140-L153
[docO367]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L367
[codey293-295]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/main.css#L293-L295
[docO369-371]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L369-L371
[docB118]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L118
[docB127]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L127
[docB119]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L119
[docB120]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L120
[codee487-508]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L487-L508
[docB121]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L121
[docB122]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L122
[codee284-292]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L284-L292
[coden136-182]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L136-L182
[docB123]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L123
[codes193-224]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L193-L224
[codee445-464]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L445-L464
[docB124]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L124
[codey221-226]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/main.css#L221-L226
[codey266-298]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/main.css#L266-L298
[docO377-379]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L377-L379
[docB289-291]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L289-L291
[codew346-377]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L346-L377
[docO383]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L383
[docB79]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L79
[codel27-54]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L27-L54
[coded50-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L50-L56
[docO384]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L384
[docB297]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L297
[docP96]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L96
[docA184]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L184
[coded104-117]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L104-L117
[docO385]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L385
[docB91-92]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L91-L92
[docX7]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L7
[codew212-271]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L212-L271
[docO386]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L386
[codew136-155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L136-L155
[codew248-268]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L248-L268
[codeu233-250]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/desk.css#L233-L250
[docO387]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L387
[codew202-210]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L202-L210
[codew266-276]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L266-L276
[docO388]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L388
[docB298]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L298
[docA160]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L160
[codel17-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L17-L27
[codem70-80]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L70-L80
[docO389]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L389
[docE16]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L16
[codew157-173]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L157-L173
[docO390]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L390
[docB93]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L93
[docB77]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L77
[codew380-415]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L380-L415
[docO391]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L391
[docB295]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L295
[docB296]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L296
[codeb44-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L44-L61
[codeb111-119]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L111-L119
[docB299]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L299
[codem70-84]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L70-L84
[docB300]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L300
[codep52-87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L52-L87
[codes54-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L54-L85
[docB301]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L301
[docA149]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L149
[docP156]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L156
[codeb11-18]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L11-L18
[codel39-53]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L39-L53
[docO393]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L393
[docB303]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L303
[codew212-280]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L212-L280
[codel14-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L14-L38
[docO487]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L487
[docB78]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L78
[codee75-87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L75-L87
[codee448-455]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L448-L455
[codew357-368]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L357-L368
[docO488]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L488
[docP98]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L98
[codew157-180]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L157-L180
[docO489]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L489
[codee283-293]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L283-L293
[coden162-181]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L162-L181
[docO490]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L490
[coden32-48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L32-L48
[codee257-294]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L257-L294
[docO491]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L491
[docO492]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L492
[codee382-401]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L382-L401
[codev30-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L30-L45
[docO493]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L493
[docO494]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L494
[codes281-342]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L281-L342
[codem338-380]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L338-L380
[docO495]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L495
[codem182-206]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L182-L206
[codec64-96]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L64-L96
[docO496]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L496
[docB80]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L80
[codew380-413]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L380-L413
[codem90-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L90-L103
[docO497]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L497
[docE18]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L18
[codew346-379]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L346-L379
[docO498]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L498
[docX19]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L19
[coden42-48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L42-L48
[docO499]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L499
[codey221-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/main.css#L221-L225
[docO500]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L500
[codea299-315]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L299-L315
[docO501]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L501
[codea128-135]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L135
[codec158-165]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L158-L165
[codem303-311]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L303-L311
[docO503-505]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L503-L505
[codem236-315]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L236-L315
