# 1. Граф, назначение окон и независимость

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Пространственная Паутина и смысловая связность

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O21**<br>[O §1 L21][docO21]<br>[O §1.1 L31–35][docO31-35]<br>[O §1.4 L73][docO73]<br>[P §3 L36][docP36]<br>[A §6 L166][docA166] | Пространственный граф мира | ARCHITECTURE_DEVIATION<br>D06 | Web выводит карточки соседей или перечень компонент. У окна нет сцены | [Graph.tsx 154–221][codeg154-221]<br>M1 | Отделить инспектор от проекции графа | На одном поле видны две группы и мост |
| **O22**<br>[O §1 L22][docO22]<br>[O §1.2 L39][docO39] | У каждого узла своя видимая вершина | MISSING<br>D06 | NodeButton живёт в строке без координат | [Graph.tsx 178–192][codeg178-192]<br>M1 | Привязать положение к ID в области | После переименования положение сохраняется |
| **O23**<br>[O §1 L23][docO23] | Визуальные нити | MISSING<br>D06 | Пара выводится как подпись одной строки | [Graph.tsx 202–219][codeg202-219] | Рисовать ребро между центрами вершин | Каждая нить читается до обоих концов |
| **O24**<br>[O §1 L24][docO24]<br>[O §1.1 L35][docO35] | Обзор структуры | PARTIAL<br>D06 | Счётчики показывают размер без топологии | [Graph.tsx 174–214][codeg174-214]<br>M1 | Добавить общий вид и фокус на части | Цепочка и звезда одного размера различимы |
| **O25**<br>[O §1 L25][docO25]<br>[O §1.4 L69–73][docO69-73] | Видимые острова и их разделение | INCORRECT<br>D06 | Смена состава лишь меняет список секций | [Graph.tsx 177–192][codeg177-192]<br>[queries.ts 56–78][codeq56-78]<br>M1 | Развести компоненты и показать перестройку | Мост 3+10 образует 13, разрыв визуально возвращает две группы |
| **O26**<br>[O §1 L26][docO26] | Исследование через связи | PARTIAL<br>D06 | Переход меняет корень и скрывает предыдущую окрестность | [Graph.tsx 159–218][codeg159-218] | Сохранять маршрут, камеру и соседей | A→B→C и назад без потери A |
| **O27**<br>[O §1 L27][docO27]<br>[O §2 L87][docO87]<br>[X §Редакторы и рабочее мест L10][docX10] | Самостоятельное окно Паутины | PARTIAL<br>D07 | Тип назначается отдельно, центр всегда ui.selected | [Workspace.tsx 117–139][codew117-139]<br>[Graph.tsx 154–166][codeg154-166] | Ввести независимый якорь | Два графа сохраняют разные центры |
| **O40**<br>[O §1.2 L40][docO40]<br>[P §2 L20][docP20]<br>[A §3 L73][docA73] | Два существующих конца | IMPLEMENTED | Схема a,b и проверка мира отвергают висячие концы и петлю на себя | [model.ts 79–98][codeb79-98]<br>[queries.ts 104–120][codeq104-120] | Сохранить проверку | ZIP с отсутствующим b отклонён |
| **O41**<br>[O §1.2 L41][docO41] | Визуальное направление | PARTIAL<br>D06 | Стрелки ↔ → ← видны только в списке | [Graph.tsx 205–215][codeg205-215] | Перенести семантику на линии | Различимы A→B, B→A и A↔B |
| **O42**<br>[O §1.2 L42][docO42]<br>[A §3 L73][docA73] | Смысл связи | IMPLEMENTED | Адрес, проход и отношение различимы, роль хранится у отношения | [model.ts 79–98][codeb79-98]<br>[queries.ts 40–46][codeq40-46] | Сохранить тип и роль | Два отношения одной пары читаются раздельно |
| **O43**<br>[O §1.2 L43][docO43]<br>[P §2 L22–26][docP22-26]<br>[A §Что объединяет острова L87][docA87]<br>[Y §Узлы и нити L9][docY9] | Компоненты текущих нитей | IMPLEMENTED | Обход в обе стороны, Set по ID, planned исключены | [queries.ts 46–78][codeq46-78]<br>M1 | Оставить эталонный обход | Сумка, хозяин и клинок дают 3 и 2 |
| **O44**<br>[O §1.2 L44][docO44]<br>[P §2 L28][docP28] | Обнаружение одиночек | IMPLEMENTED | Обход начинает со всех узлов, сортирует по размеру | [queries.ts 56–78][codeq56-78]<br>[Graph.tsx 177–190][codeg177-190]<br>M1 | Сохранить выдачу нулевой степени | Изолят представлен как 1 и 0 |
| **O45**<br>[O §1.2 L45][docO45] | Независимое исследование острова | PARTIAL<br>D06 | Выбор участника выходит из режима островов | [Graph.tsx 159–191][codeg159-191] | Ввести локальную область обхода | Изучение компоненты не меняет соседнее окно |
| **O46**<br>[O §1.2 L46][docO46] | Масштаб графа | MISSING<br>D06 | Нет камеры или зума | [Graph.tsx 164–220][codeg164-220] | Камера на экземпляр | Масштаб вокруг указателя сохраняет опору |
| **O46a**<br>[O §1.2 L46][docO46] | Перемещение камеры | MISSING<br>D06 | Доступна прокрутка списка | [Graph.tsx 164–220][codeg164-220] | Добавить панорамирование | После смещения вершины не переупорядочены |
| **O47**<br>[O §1.2 L47][docO47]<br>[A §Разделить три вида внима L177][docA177] | Выбор из Паутины | IMPLEMENTED | choose вызывает общий select | [Graph.tsx 158–163][codeg158-163]<br>[store.ts 128–134][codea128-134] | Сохранить событие | Незакреплённый лист показывает выбранный ID |
| **O48**<br>[O §1.2 L48][docO48] | Переход в Свойства и другие окна | PARTIAL<br>D05 | Выбор работает, адресное открытие ограничено областями А и Б | [Graph.tsx 180–218][codeg180-218]<br>[Sheet.tsx 420–440][codes420-440]<br>[elements.tsx 307–332][codee307-332] | Выбирать цель по возможностям окна | Открыть карту в Г, не меняя А |
| **O49**<br>[O §1.2 L49][docO49]<br>[O §1.3 L63][docO63]<br>[A §Что объединяет острова L89][docA89] | Ограничение по типам | MISSING<br>D06 | Web вызывает islands(w) без типов | [Graph.tsx 154–180][codeg154-180] | Фильтровать узлы и концы | Скрытие зон убирает географические мосты |
| **O50**<br>[O §1.2 L50][docO50]<br>[O §1.3 L63][docO63]<br>[P §2 L30][docP30] | Прошлое в Паутине | MISSING<br>D06 | Используется текущий мир | [Graph.tsx 154–220][codeg154-220]<br>[queries.ts 46–61][codeq46-61] | Подключить чтение версии | Виден уже снятый мост до разрыва |
| **O50a**<br>[O §1.2 L50][docO50] | Настоящее и план | PARTIAL<br>D06 | У отношения есть planned, для островов доступно только настоящее | [Graph.tsx 146–153][codeg146-153]<br>[queries.ts 46–55][codeq46-55] | Ввести явный плановый срез | План виден отдельно, текущая компонента неизменна |
| **O54**<br>[O §1.3 L54][docO54]<br>[O §1.3 L65][docO65]<br>[B §4.9 L283][docB283]<br>[O §1.3 L56–63][docO56-63] | Без полного пересчёта при чужих правках | TECH_DEBT<br>D16 | Подписка на весь store вызывает обход во время просмотра островов | [Graph.tsx 154–192][codeg154-192]<br>[store.ts 49–55][codea49-55] | Изолировать подписку | Ввод поискового запроса рядом даёт 0 обходов |
| **O58**<br>[O §1.3 L58][docO58]<br>[A §Что объединяет острова L89][docA89] | Рабочее подмножество | MISSING<br>D06 | Алгоритм начинает со всех ID | [queries.ts 56–78][codeq56-78] | Принимать множество и допустимые связи | Внешний узел не склеивает две выбранные группы |
| **O59**<br>[O §1.3 L59][docO59]<br>[A §Что объединяет острова L91][docA91] | Кеш островов | MISSING<br>D16 | Индекс локален вызову | [queries.ts 56–78][codeq56-78] | Ключ по ревизии связности и фильтру | Повторный запрос без правок использует результат |
| **O60**<br>[O §1.3 L60][docO60]<br>[A §Что объединяет острова L91][docA91] | Локальный пересчёт | MISSING<br>D16 | Нет обновления затронутой компоненты | [queries.ts 56–78][codeq56-78] | Объединять при добавлении и проверять разрыв локально | Остальные острова не обходятся, ответ равен полному обходу |
| **O61**<br>[O §1.3 L61][docO61]<br>[P §6 L66][docP66] | Подгрузка по потребности | MISSING<br>D17 | Открываются весь журнал и все Blob | [storage.ts 73–92][coded73-92]<br>[store.ts 227–247][codea227-247] | Запрашивать детали выборки | В графе без портретов нет чтения тел изображений |
| **O62**<br>[O §1.3 L62][docO62] | Уровни детализации | MISSING<br>D06 | Все кнопки строятся сразу | [Graph.tsx 177–218][codeg177-218] | Агрегировать далёкие группы | При отдалении читаются размеры, при приближении роли |
| **O63**<br>[O §1.3 L63][docO63]<br>[P §2 L28][docP28]<br>[A §Что объединяет острова L89][docA89] | Контекст ветви или сессии | MISSING<br>D06 | Контекст не передан запросу | [Graph.tsx 154–184][codeg154-184] | Принять множество по «Сейчас», Дереву, сессии | Смена контекста не создаёт нитей |
| **E28**<br>[E §2 L28][docE28]<br>[E §Как уложиться в один про L63][docE63]<br>[O §1 L21–27][docO21-27] | Приёмка визуальной Паутины | CONFLICT<br>D22 | Минимум допускал список, позднее владелец явно отверг его | [Graph.tsx 154–218][codeg154-218]<br>M1 | Оставить старый критерий как историю | Для новой приёмки выполнить O69–73 на сцене |

## Ответственность каждого окна

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O85**<br>[O §2 L85][docO85]<br>[A §6 L165][docA165]<br>[E §2 L25][docE25] | Библиотека отвечает, какие узлы есть | IMPLEMENTED | Поиск идёт по всем узлам независимо от Дерева | [elements.tsx 382–484][codee382-484]<br>M4 | Сохранить независимый каталог | Неразмещённый предмет находится по имени |
| **O86**<br>[O §2 L86][docO86]<br>[A §6 L164][docA164]<br>[P §3 L34][docP34] | Дерево отвечает за организацию | IMPLEMENTED | Проекция world.tree содержит только выбранные ссылки и группы | [Graph.tsx 21–103][codeg21-103]<br>M3 | Сохранить | Две записи одного ID в разных папках |
| **O88**<br>[O §2 L88][docO88]<br>[A §6 L169][docA169]<br>[E §2 L27][docE27] | Свойства отвечают за подробности | PARTIAL<br>D10 | Полный лист закрепляется, часть настроек доступна только на Карте | [Sheet.tsx 281–335][codes281-335]<br>[Sheet.tsx 420–442][codes420-442]<br>M4 | Собрать детальные редакторы выделения | Доступны и данные существа, и вид фишки |
| **O89**<br>[O §2 L89][docO89]<br>[A §6 L168][docA168] | Карта отвечает за место | IMPLEMENTED | Позиция берётся из located | [Map.tsx 208–320][codem208-320]<br>[space.ts 21–51][codep21-51]<br>M5 | Сохранить источник | Вещь в сумке исчезает с карты |
| **O90**<br>[O §2 L90][docO90]<br>[A §6 L167][docA167] | Полотно отвечает за материалы | ARCHITECTURE_DEVIATION<br>D10 | Каждый новый блок раскрывает лист с инвентарём и полями | [Canvas.tsx 170–208][codec170-208]<br>[Sheet.tsx 301–341][codes301-341]<br>M3 | Сделать базовым чтение и письмо | Разговор читается без промежуточных форм |
| **O91**<br>[O §2 L91][docO91]<br>[A §6 L171][docA171] | Хронология отвечает за изменения | PARTIAL<br>D03 | Журнал и диапазоны есть, версии не открываются | [Time.tsx 257–369][codet257-369]<br>M7 | Добавить чтение состояния | Просмотреть HP до урона без записи |
| **O92**<br>[O §2 L92][docO92]<br>[O §14 L399][docO399] | Хроника отвечает за события мира | MISSING | Отдельного художественного представления нет | [Time.tsx 106–218][codet106-218]<br>[layout.ts 2–13][codel2-13] | Проектировать поверх событий | Найти происшествие по вымышленной дате |
| **O93**<br>[O §2 L93][docO93]<br>[A §6 L170][docA170] | Сессионник отвечает за встречи | PARTIAL<br>D25 | Запись фактов есть, прошлые встречи удобнее искать в Хронологии | [Time.tsx 106–214][codet106-214]<br>M7 | Дать состав и обзор конкретной встречи | У отменённой встречи открываются участники и факты |
| **O94**<br>[O §2 L94][docO94]<br>[A §6 L172][docA172] | Пульт отвечает за действия за столом | PARTIAL<br>D07 | Работают слоты объектов и показ, отсутствуют панели команд | [Time.tsx 389–443][codet389-443]<br>M6 | Сохранить прямые действия и сделать состав местным | Два пульта обслуживают разные задачи |
| **O95**<br>[O §2 L95][docO95]<br>[A §Показ и личные сведения L190–194][docA190-194] | Игроки видят разрешённое | PARTIAL<br>D15 | Кадр отдельный, потеряно состояние прохода | [Output.tsx 207–244][codeo207-244]<br>[frame.ts 36–70][codef36-70]<br>M6 | Исправить контракт прохода | Знак соответствует разрешённому состоянию |
| **O79**<br>[O §2 L79–81][docO79-81]<br>[O §2 L99][docO99]<br>[O §18 L511–523][docO511-523]<br>[P §16 L150][docP150] | Специализация инструментов | PARTIAL<br>D10 | Пространственная Карта, Дерево и Пульт отличаются, Web и Полотно зависят от списков и форм | [Workspace.tsx 117–139][codew117-139]<br>[Map.tsx 208–320][codem208-320]<br>[Graph.tsx 154–219][codeg154-219]<br>[Canvas.tsx 193–208][codec193-208]<br>M1 · M3 · M5 | Оставить ядро, заменить две проекции | Связи видны в пространстве, сцена читается как текст |

## Независимость и границы

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O107**<br>[O §3 L107][docO107]<br>[B §4.1 L75][docB75]<br>[P §9 L92][docP92]<br>[A §6 L160][docA160]<br>[A §1 L13–14][docA13-14] | Окно не владеет миром | IMPLEMENTED | Все области обращаются к общему проекту | [Workspace.tsx 117–166][codew117-166]<br>[store.ts 139–167][codea139-167] | Сохранить границу | Удаление области не меняет ID |
| **O108**<br>[O §3 L108][docO108]<br>[B §4.1 L76][docB76]<br>[B §4.1 L87][docB87]<br>[G §При реализации L15][docG15]<br>[P §9 L94][docP94] | Несколько экземпляров одного типа | IMPLEMENTED | Компонент строится на areaId | [layout.ts 14–33][codel14-33]<br>[Workspace.tsx 130–172][codew130-172]<br>M4 | Сохранить | Две карты, две библиотеки и два полотна попарно работают |
| **O109**<br>[O §3 L109][docO109]<br>[B §4.1 L88][docB88] | Свои настройки каждого экземпляра | PARTIAL<br>D07 | Камеры в Layout, поиск в useState | [layout.ts 17–38][codel17-38]<br>[elements.tsx 391–400][codee391-400]<br>M4 | Сериализовать полезное состояние отдельно по типу | Поиск и фильтр вернутся после смены редактора |
| **O110**<br>[O §3 L110][docO110] | Независимые запросы | IMPLEMENTED | Каждый Browse хранит свой запрос | [elements.tsx 391–400][codee391-400]<br>M4 | Оставить раздельные значения | «причал» и «Рыбак» одновременно |
| **O111**<br>[O §3 L111][docO111]<br>[E §Главная проверка L9][docE9]<br>[A §Разделить три вида внима L178][docA178] | Две разные территории | IMPLEMENTED | area.map и cameras индексированы отдельно | [Map.tsx 435–461][codem435-461]<br>[layout.ts 17–27][codel17-27]<br>M4 | Сохранить | После запуска Пирс и Башня с разным зумом |
| **O112**<br>[O §3 L112][docO112] | Два материала одновременно | IMPLEMENTED | Цель a.canvas локальна | [Canvas.tsx 21–39][codec21-39]<br>[Canvas.tsx 96–115][codec96-115]<br>M4 | Сохранить | «Допрос» и «План обхода» не меняют друг друга |
| **O113**<br>[O §3 L113][docO113]<br>[B §4.1 L90][docB90]<br>[P §9 L92][docP92] | Выделение и цель просмотра различаются | IMPLEMENTED | pin имеет приоритет, смена выбора не меняет карту | [Sheet.tsx 420–441][codes420-441]<br>[Map.tsx 435–465][codem435-465]<br>M4 | Сохранить | Свойства остаются на Дозорной при выборе вещи |
| **O114**<br>[O §3 L114][docO114]<br>[B §4.1 L89][docB89]<br>[A §Разделить три вида внима L177][docA177] | Общий контекст и команды | PARTIAL<br>D07 | Команды общие, selected хранит единственный ID без источника | [store.ts 128–168][codea128-168]<br>[layout.ts 27–37][codel27-37] | Передавать ref, источник и набор | Различимы выбор фишки и выбор существа |
| **O115**<br>[O §3 L115][docO115] | Закрытие контейнера сохраняет мир | IMPLEMENTED | Объединение снимает компонент Г, не вызывает команду мира | [Workspace.tsx 248–280][codew248-280]<br>[storage.ts 57–72][coded57-72]<br>M4 | Сохранить | Число узлов неизменно |
| **O116**<br>[O §3 L116][docO116] | Смена редактора сохраняет созданные узлы | IMPLEMENTED | Обновляется UI, подтверждённые тексты остаются | [Workspace.tsx 157–173][codew157-173]<br>[store.ts 121–128][codea121-128]<br>M4 | Сохранить, отдельно защитить черновики | Разговор открывается после замены окна |
| **O117**<br>[O §3 L117][docO117]<br>[P §14 L138][docP138]<br>[A §Компоновка и жесты L184][docA184] | Раскладка вне истории | IMPLEMENTED | Базы и операции записи разные | [storage.ts 20–21][coded20-21]<br>[storage.ts 50–72][coded50-72]<br>M4 | Сохранить | Перемещение разделителя не увеличивает seq |
| **B94**<br>[B §4.1 L94][docB94]<br>[O §3 L119][docO119] | Расширение без переписывания оболочки | TECH_DEBT<br>D07 | Есть таблица компонентов, типы, иконки и особые кнопки Карты распределены | [layout.ts 2–38][codel2-38]<br>[Workspace.tsx 117–138][codew117-138]<br>[elements.tsx 48–72][codee48-72] | Собрать описание типа с командами и состоянием | Новый редактор регистрируется без условия в Pane |

[docO21]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L21
[docO31-35]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L31-L35
[docO73]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L73
[docP36]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L36
[docA166]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L166
[codeg154-221]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L221
[docO22]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L22
[docO39]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L39
[codeg178-192]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L178-L192
[docO23]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L23
[codeg202-219]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L202-L219
[docO24]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L24
[docO35]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L35
[codeg174-214]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L174-L214
[docO25]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L25
[docO69-73]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L69-L73
[codeg177-192]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L177-L192
[codeq56-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L56-L78
[docO26]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L26
[codeg159-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L159-L218
[docO27]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L27
[docO87]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L87
[docX10]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L10
[codew117-139]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L117-L139
[codeg154-166]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L166
[docO40]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L40
[docP20]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L20
[docA73]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L73
[codeb79-98]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L79-L98
[codeq104-120]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L104-L120
[docO41]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L41
[codeg205-215]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L205-L215
[docO42]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L42
[codeq40-46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L40-L46
[docO43]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L43
[docP22-26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L22-L26
[docA87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L87
[docY9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L9
[codeq46-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L46-L78
[docO44]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L44
[docP28]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L28
[codeg177-190]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L177-L190
[docO45]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L45
[codeg159-191]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L159-L191
[docO46]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L46
[codeg164-220]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L164-L220
[docO47]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L47
[docA177]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L177
[codeg158-163]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L158-L163
[codea128-134]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L134
[docO48]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L48
[codeg180-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L180-L218
[codes420-440]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L440
[codee307-332]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L307-L332
[docO49]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L49
[docO63]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L63
[docA89]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L89
[codeg154-180]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L180
[docO50]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L50
[docP30]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L30
[codeg154-220]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L220
[codeq46-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L46-L61
[codeg146-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L146-L153
[codeq46-55]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L46-L55
[docO54]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L54
[docO65]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L65
[docB283]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L283
[docO56-63]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L56-L63
[codeg154-192]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L192
[codea49-55]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L49-L55
[docO58]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L58
[docO59]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L59
[docA91]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L91
[docO60]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L60
[docO61]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L61
[docP66]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L66
[coded73-92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L73-L92
[codea227-247]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L247
[docO62]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L62
[codeg177-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L177-L218
[codeg154-184]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L184
[docE28]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L28
[docE63]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L63
[docO21-27]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L21-L27
[codeg154-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L218
[docO85]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L85
[docA165]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L165
[docE25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L25
[codee382-484]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L382-L484
[docO86]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L86
[docA164]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L164
[docP34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L34
[codeg21-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L21-L103
[docO88]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L88
[docA169]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L169
[docE27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L27
[codes281-335]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L281-L335
[codes420-442]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L442
[docO89]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L89
[docA168]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L168
[codem208-320]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L208-L320
[codep21-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L51
[docO90]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L90
[docA167]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L167
[codec170-208]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L170-L208
[codes301-341]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L301-L341
[docO91]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L91
[docA171]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L171
[codet257-369]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L257-L369
[docO92]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L92
[docO399]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L399
[codet106-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L106-L218
[codel2-13]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L2-L13
[docO93]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L93
[docA170]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L170
[codet106-214]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L106-L214
[docO94]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L94
[docA172]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L172
[codet389-443]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L389-L443
[docO95]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L95
[docA190-194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L190-L194
[codeo207-244]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L207-L244
[codef36-70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L70
[docO79-81]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L79-L81
[docO99]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L99
[docO511-523]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L511-L523
[docP150]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L150
[codeg154-219]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L219
[codec193-208]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L193-L208
[docO107]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L107
[docB75]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L75
[docP92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L92
[docA160]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L160
[docA13-14]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L13-L14
[codew117-166]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L117-L166
[codea139-167]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L167
[docO108]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L108
[docB76]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L76
[docB87]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L87
[docG15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L15
[docP94]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L94
[codel14-33]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L14-L33
[codew130-172]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L130-L172
[docO109]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L109
[docB88]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L88
[codel17-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L17-L38
[codee391-400]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L391-L400
[docO110]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L110
[docO111]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L111
[docE9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L9
[docA178]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L178
[codem435-461]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L435-L461
[codel17-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L17-L27
[docO112]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L112
[codec21-39]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L21-L39
[codec96-115]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L96-L115
[docO113]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L113
[docB90]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L90
[codes420-441]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L441
[codem435-465]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L435-L465
[docO114]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L114
[docB89]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L89
[codea128-168]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L168
[codel27-37]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L27-L37
[docO115]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L115
[codew248-280]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L248-L280
[coded57-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L72
[docO116]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L116
[codew157-173]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L157-L173
[codea121-128]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L121-L128
[docO117]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L117
[docP138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L138
[docA184]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L184
[coded20-21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L20-L21
[coded50-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L50-L72
[docB94]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L94
[docO119]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L119
[codel2-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L2-L38
[codew117-138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L117-L138
[codee48-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L48-L72
