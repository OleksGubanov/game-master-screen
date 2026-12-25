# 3. Пространство, токены, инструменты и слои

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Размещение и физический адрес

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O250**<br>[O §9 L250][docO250]<br>[B §4.4 L167][docB167]<br>[B §4.5 L181][docB181]<br>[P §8 L82][docP82]<br>[B §4.4 L175][docB175] | Физический узел независим от карты | IMPLEMENTED | Существа и предметы в nodes, Карта хранит вид по ID | [model.ts 32–62][codeb32-62]<br>[space.ts 21–51][codep21-51]<br>M5 | Оставить | Снятие вида сохраняет инвентарь и HP |
| **O254**<br>[O §9.1 L254–256][docO254-256]<br>[O §9.1 L266][docO266]<br>[B §4.3 L133–146][docB133-146] | Основной путь начинается с места | ARCHITECTURE_DEVIATION<br>D12 | Обе кнопки ставят в вычисленный центр. Выбор произвольной точки только через перенос | [Map.tsx 83–84][codem83-84]<br>[Map.tsx 192–194][codem192-194]<br>[Map.tsx 395–412][codem395-412]<br>M5 | Оставить центр дополнительной командой | Без DnD поместить узел в угол одним размещением |
| **O260**<br>[O §9.1 L260][docO260]<br>[B §4.3 L139][docB139] | Активировать инструмент размещения | MISSING<br>D12 | В шести инструментах такого режима нет | [Map.tsx 44–52][codem44-52] | Добавить устойчивый инструмент | После активации виден курсор размещения |
| **O261**<br>[O §9.1 L261][docO261]<br>[B §4.3 L140][docB140] | Сначала указать точку | MISSING<br>D12 | При нажатии доступны панорама, отметки, проходы и туман | [Map.tsx 121–139][codem121-139] | Запомнить мировую координату | Камера не сдвигает выбранное место |
| **O262**<br>[O §9.1 L262][docO262]<br>[B §4.3 L141][docB141]<br>[B §4.3 L154][docB154] | Выбрать существующий допустимый узел | PARTIAL<br>D12 | Picker ограничивает тип, координата фиксирована | [Map.tsx 404–411][codem404-411]<br>M5 | Передавать выбранную точку | Список исключает материалы и сохраняет место |
| **O262a**<br>[O §9.1 L262][docO262]<br>[B §4.3 L155][docB155] | Создать на месте | MISSING<br>D12 | В Picker нет создания | [Map.tsx 404–431][codem404-431]<br>[elements.tsx 487–508][codee487-508] | Составная команда создания и помещения | Отказ не оставляет бесхозного нового узла |
| **O263**<br>[O §9.1 L263][docO263]<br>[B §4.3 L142][docB142] | Точно поставить через команду | INCORRECT<br>D12 | Согласованный ввод места заменён центром (8,5 · 5,5) | [Map.tsx 156–166][codem156-166]<br>[Map.tsx 192–194][codem192-194]<br>M5 | Один put для клика и переноса | Оба пути дают одинаковую клетку |
| **O264**<br>[O §9.1 L264][docO264]<br>[B §4.3 L153][docB153] | Сохранить размещение активным | MISSING<br>D12 | Диалог закрывается, режима размещения нет | [Map.tsx 70–77][codem70-77]<br>[Map.tsx 404–431][codem404-431] | Сохранить инструмент области | Два последовательных клика на разных местах |
| **B144**<br>[B §4.3 L144][docB144]<br>[B §4.3 L150–152][docB150-152]<br>[A §5 L131][docA131] | Drop переводится в координаты зоны и сетки | IMPLEMENTED | Используются обратные CTM и камера, floor+0,5 при snap | [Map.tsx 109–120][codem109-120]<br>[Map.tsx 213–231][codem213-231]<br>[queries.ts 99–103][codeq99-103]<br>M5 | Сохранить обратное преобразование | Точка (5,17 · 6,78) попадает в (5,5 · 6,5) |
| **B157**<br>[B §4.3 L157][docB157]<br>[B §4.4 L168][docB168]<br>[B §4.5 L182][docB182]<br>[A §Один ответ на «Где я?» L137][docA137] | Не более одного физического адреса | IMPLEMENTED | move заменяет одну нить по её ID, проверка ZIP исключает дубли | [space.ts 21–49][codep21-49]<br>[queries.ts 108–118][codeq108-118]<br>M5 | Сохранить | После смены зоны ровно один located |
| **O270**<br>[O §9.2 L270–274][docO270-274]<br>[B §4.3 L156][docB156]<br>[B §4.4 L170][docB170]<br>[E §3 L41][docE41] | Общая атомарная смена места | IMPLEMENTED | Карта и инвентарь используют move в одной транзакции модели | [space.ts 21–51][codep21-51]<br>[Sheet.tsx 85–115][codes85-115]<br>M5 | Сохранить | Перенос заканчивается одной записью или отказом без изменений |
| **O276**<br>[O §9.2 L276][docO276]<br>[B §4.4 L161][docB161]<br>[B §4.4 L173][docB173] | Без лишнего подтверждения обычного переноса | INCORRECT<br>D12 | При любом другом владельце обязательна модальная развилка с единственным положительным действием | [Map.tsx 156–165][codem156-165]<br>[Map.tsx 413–431][codem413-431]<br>M5 | Показывать последствия до drop, уточнять неоднозначность | Обычный перенос без блокировки, устаревший адрес отвергнут |
| **A147**<br>[A §Один ответ на «Где я?» L147][docA147]<br>[O §9.2 L276][docO276] | Выбор действия при повторном помещении | CONFLICT<br>D12 | Ранняя архитектура предлагает три исхода, владелец уточнил простой перенос | [Map.tsx 413–431][codem413-431] | Явные варианты для спорного случая, прямой перенос для ясного | Переход к месту, перенос и новый экземпляр не смешаны |
| **B169**<br>[B §4.4 L169][docB169]<br>[A §Один ответ на «Где я?» L141][docA141] | Точка на карте | IMPLEMENTED | Адрес зоны с точкой, не адрес растрового файла | [space.ts 31–42][codep31-42]<br>M5 | Сохранить | Замена PNG не сдвигает предмет |
| **B169a**<br>[B §4.4 L169][docB169]<br>[A §Один ответ на «Где я?» L142][docA142]<br>[P §8 L86][docP86] | Предмет у существа, в сумке или группе | IMPLEMENTED | Владение задаёт входящая located, путь вычисляется | [Sheet.tsx 85–158][codes85-158]<br>[space.ts 42–47][codep42-47]<br>M5 | Сохранить | Смена носителя меняет путь вложенного предмета |
| **B169b**<br>[B §4.4 L169][docB169]<br>[A §Один ответ на «Где я?» L143][docA143] | Слот экипировки | MISSING | В Destination нет слота | [space.ts 20–21][codep20-21]<br>[model.ts 88–89][codeb88-89] | После контракта ссылки ввести занятость | Вещь не занимает две руки без явного правила |
| **A145**<br>[A §Один ответ на «Где я?» L145][docA145]<br>[P §8 L88][docP88]<br>[Y §Операция и адрес L15][docY15] | Контейнеры без циклов | IMPLEMENTED | Проверка носителя и обход пути отклоняют цикл | [space.ts 22–49][codep22-49]<br>[queries.ts 23–37][codeq23-37]<br>[world.cjs 35–52][codei35-52] | Оставить атомарный отказ | Вложение сумки в свой предмет не изменяет мир |
| **B171**<br>[B §4.4 L171][docB171] | Журналирование переноса по природе | PARTIAL<br>D03 | Используется mode и пути, нет третьей природы и стабильного кода операции | [history.ts 58–90][codeh58-90]<br>[space.ts 21–50][codep21-50] | Ввести типизированное событие | Одна и та же команда из листа и карты даёт сопоставимый журнал |

## Геометрия, образ и поведение

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O286**<br>[O §9.3 L286][docO286]<br>[B §4.5 L183][docB183]<br>[B §4.5 L185][docB185]<br>[E §3 L40][docE40]<br>[B §4.5 L199][docB199] | Локальный визуальный размер | IMPLEMENTED | Фишка 4 клетки, SVG width=4, кадр получает scale(4) | [model.ts 11–18][codeb11-18]<br>[space.ts 52–62][codep52-62]<br>[Map.tsx 294–316][codem294-316]<br>M5 | Сохранить настройку вида | Два вида одного узла могут различаться |
| **O287**<br>[O §9.3 L287][docO287]<br>[O §9.3 L282][docO282] | Физический габарит | MISSING<br>D13 | У существа и адреса нет занятой области | [model.ts 32–60][codeb32-60]<br>[space.ts 31–42][codep31-42] | Согласовать единицы, якорь и правило занятости | Можно запросить занимаемые клетки без SVG |
| **O288**<br>[O §9.3 L288][docO288] | Якорь с учётом размера | INCORRECT<br>D13 | Вычитается полразмера, центр всегда ограничен половиной клетки | [queries.ts 99–103][codeq99-103]<br>[Map.tsx 296–302][codem296-302]<br>M5 | Разделить границы якоря и полного вида | Фишки 1, 2, 4 корректно вписываются в углы |
| **O289**<br>[O §9.3 L289][docO289] | Выделение по видимой области | INCORRECT<br>D13 | Пустой угол квадратного div попадает в круглую фишку | [Map.tsx 295–316][codem295-316]<br>M5 | Определить маску попадания и приоритет | Клик вне круга попадает в нижний объект |
| **O290**<br>[O §9.3 L290][docO290] | Сетка крупного токена | INCORRECT<br>D13 | Любая чётность получает центр клетки, края размера 4 на половинах | [queries.ts 99–103][codeq99-103]<br>M5 | Привязка согласованной занятой области | При чётном размере опорные края совпадают с сеткой |
| **O291**<br>[O §9.3 L291][docO291]<br>[B §4.5 L190][docB190] | Перемещение крупного токена | PARTIAL<br>D13 | Перенос сработал за одну запись, призрак радиуса 0,5 и нет смещения захвата | [Map.tsx 213–231][codem213-231]<br>[Map.tsx 303–320][codem303-320]<br>M5 | Сохранять точку захвата и габарит | Перенос за край без скачка, одно отпускание даёт один move |
| **O292**<br>[O §9.3 L292][docO292]<br>[B §4.5 L189][docB189] | Граница при размещении и сжатии | INCORRECT<br>D13 | Проверяется только центр, left=−1,5 допустим | [space.ts 72–85][codep72-85]<br>[Map.tsx 295–302][codem295-302]<br>M5 | Валидировать договорённую область и уменьшение карты | Нет скрытой части у четырёх границ либо явный разрешённый выход |
| **O293**<br>[O §9.3 L293][docO293]<br>[B §4.5 L191][docB191] | Порядок отрисовки | TECH_DEBT<br>D14 | Выше лежит последний located по перебору объекта, выделение порядок не меняет | [Map.tsx 234–318][codem234-318] | Ввести стабильный порядок и выбор перекрытых | Две совпавшие фишки можно обе выбрать после ZIP |
| **O294**<br>[O §9.3 L294][docO294] | Обрезание за краем | INCORRECT<br>D13 | При одинаковой позиции обрезка зависит от рамки SVG и полей камеры | [Map.tsx 208–212][codem208-212]<br>[Output.tsx 123–148][codeo123-148]<br>M5 · M6 | Согласовать клип и габарит для обоих окон | Полный образ виден при вписывании зоны |
| **O295**<br>[O §9.3 L295][docO295] | Связь физического размера с видом | MISSING<br>D13 | size принадлежит исключительно токену | [model.ts 11–18][codeb11-18]<br>[model.ts 32–42][codeb32-42] | Явно различить базовую область и визуальную поправку | Замена портрета не меняет занятую площадь |
| **B192**<br>[B §4.5 L192][docB192]<br>[A §10 L282][docA282] | Понятное управление размером | PARTIAL<br>D13 | Поле после выбора в N, единицы не подписаны, скрытый clamp 0,25–12 | [Map.tsx 361–371][codem361-371] | Единицы, предел и подсказка в Свойствах | Ввести 14 и увидеть причину ограничения |
| **B195**<br>[B §4.5 L195–197][docB195-197]<br>[A §Один ответ на «Где я?» L147][docA147] | Адрес не зависит от конкретного вида | TECH_DEBT<br>D23 | Узел независим, но move находит одну карту и меняет tokens | [space.ts 31–42][codep31-42]<br>[queries.ts 20–23][codeq20-23] | Вывести политику проекции из операции адреса | Команда работает в зоне с двумя картами |
| **O301**<br>[O §9.4 L301][docO301]<br>[B §4.5 L184][docB184]<br>[P §8 L84][docP84]<br>[A §Один ответ на «Где я?» L149][docA149]<br>[L §2 L23][docL23] | Независимый шаблон токена | MISSING | Типа шаблона и его ID нет | [model.ts 32–62][codeb32-62] | Добавить ресурс оформления отдельно от физического узла | Один образ переиспользуют две разные сущности |
| **O303**<br>[O §9.4 L303][docO303]<br>[B §4.5 L193][docB193] | Несколько обликов одного узла | PARTIAL<br>D13 | Вид карты допускает портрет или буквы, картинка общая у узла | [Map.tsx 284–295][codem284-295]<br>[Map.tsx 354–372][codem354-372] | Переопределение образа по представлению | Две версии портрета при едином HP |
| **O305**<br>[O §9.4 L305][docO305] | Смена картинки без создания существа | IMPLEMENTED | Добавляется image, меняется owner.image или portrait | [space.ts 52–62][codep52-62]<br>[commands.ts 70–85][coder70-85] | Сохранить ID носителя | После замены меняется число ресурсов, число существ прежнее |

## Инструменты, туман и слои

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **B205**<br>[B §4.6 L205][docB205]<br>[P §9 L98][docP98]<br>[A §Компоновка и жесты L186][docA186] | Инструмент остаётся после жеста | IMPLEMENTED | up сбрасывает drag, tool остаётся cover | [Map.tsx 70–78][codem70-78]<br>[Map.tsx 149–155][codem149-155]<br>M6 | Сохранить | Повторить мазок без активации |
| **B206**<br>[B §4.6 L206][docB206]<br>[P §9 L98][docP98] | Группы и колесо вариантов | MISSING<br>D08 | Шесть независимых кнопок | [Map.tsx 44–52][codem44-52]<br>[Map.tsx 182–194][codem182-194] | Добавить группу в общую панель | Колесо над группой меняет вариант без зума карты |
| **B207**<br>[B §4.6 L207][docB207] | Настройка отдельно от активации | PARTIAL<br>D08 | T и N разделены, N зависит от токена, схемы параметров инструмента нет | [Map.tsx 182–206][codem182-206]<br>[Map.tsx 338–399][codem338-399] | Развести параметры инструмента и объекта | Изменить кисть без смены выбора |
| **B208**<br>[B §4.6 L208][docB208] | Временный модификатор | PARTIAL<br>D08 | Средняя кнопка панорамирует временно, общих модификаторов нет | [Map.tsx 121–139][codem121-139] | Определить временные команды | После отпускания остаётся прежняя кисть |
| **B209**<br>[B §4.6 L209][docB209] | Общие клавиши карты | PARTIAL<br>D08 | T/N и Esc обрабатываются разными слушателями | [Workspace.tsx 380–414][codew380-414]<br>[Map.tsx 90–103][codem90-103] | Реестр с областью действия | Esc отменяет только начатый жест |
| **B210**<br>[B §4.6 L210][docB210] | Стабильность при выборе инструмента | IMPLEMENTED | Ряд остаётся, меняется класс active | [Map.tsx 181–207][codem181-207]<br>[Map.tsx 338–346][codem338-346]<br>M6 | Сохранить геометрию | Одинаковая позиция карты до и после смены кисти |
| **O325**<br>[O §10 L325][docO325]<br>[B §4.6 L217][docB217]<br>[O §10 L321–323][docO321-323] | † Единый инструмент тумана | MISSING | Два варианта cover и clear отдельны | [Map.tsx 44–52][codem44-52] | Решить после пробы | Одна кнопка и явное текущее действие |
| **O326**<br>[O §10 L326][docO326]<br>[B §4.6 L218][docB218] | † Инверсия Shift | MISSING | Модификатор игнорируется, записан cover=true | [Map.tsx 120–153][codem120-153]<br>M6 | Согласовать инверсию на жест | Удержание меняет действие, отпускание возвращает его |
| **O327**<br>[O §10 L327][docO327]<br>[B §4.6 L216][docB216] | † Скруглённый публичный край | MISSING | Только клеточные прямоугольники | [frame.ts 15–34][codef15-34]<br>[Output.tsx 36–45][codeo36-45] | Проверять сглаживание в сторону открытого | За закрытой границей нет открытых пикселей |
| **O328**<br>[O §10 L328][docO328]<br>[B §4.6 L219][docB219] | † Правка геометрии тумана | MISSING | Записывается прямоугольник без режима вершин | [Map.tsx 55–61][codem55-61]<br>[space.ts 88–102][codep88-102] | Согласовать отдельную правку | Изменить контур без нанесения мазка |
| **O329**<br>[O §10 L329][docO329]<br>[B §4.6 L220][docB220] | † Пользовательские слои тумана | MISSING<br>D14 | Один массив на карту | [model.ts 55–61][codeb55-61] | Определить назначение маски в общей системе | Смена слоя не меняет другие маски |
| **O330**<br>[O §10 L330][docO330]<br>[P §9 L100][docP100] | Мазки не самостоятельные узлы | IMPLEMENTED | Прямоугольники лежат внутри карты | [space.ts 88–102][codep88-102]<br>[model.ts 55–61][codeb55-61]<br>M6 | Сохранить агрегацию | 100 мазков не дают 100 записей Дерева |
| **O340**<br>[O §11 L340][docO340]<br>[O §11 L344][docO344]<br>[A §Состояние места L155][docA155]<br>[L §3 L27][docL27] | Универсальная группировка | MISSING<br>D14 | Списки tokens, marks, fog без группы | [model.ts 55–61][codeb55-61] | Общая модель слоёв представлений | Переместить группу целиком |
| **O345**<br>[O §11 L345][docO345] | Видимость слоя | PARTIAL<br>D14 | Свойства отдельных фишек есть, общей видимости нет | [model.ts 11–18][codeb11-18]<br>[model.ts 54–61][codeb54-61] | Отделить видимость мастера и право показа | Скрытие служебной группы не раскрывает игрокам объекты |
| **O346**<br>[O §11 L346][docO346] | Блокировка | MISSING<br>D14 | Активность задаётся инструментом, блокировки слоя нет | [Map.tsx 234–317][codem234-317] | Проверять при жесте и команде | Заблокированный слой нельзя сдвинуть |
| **O347**<br>[O §11 L347][docO347]<br>[E §3 L37][docE37] | Порядок слоёв | PARTIAL<br>D14 | Последовательность задана JSX, у мастера туман снизу от фишек, у игроков сверху | [Map.tsx 233–318][codem233-318]<br>[Output.tsx 136–148][codeo136-148] | Явный стек с обязательной публичной маской | Перестановка разрешённых слоёв не обходит туман |
| **O348**<br>[O §11 L348][docO348] | Контекст слоя | MISSING<br>D14 | Нет активного слоя и меню | [Map.tsx 182–206][codem182-206] | Добавить команды области | Правка применяется только к выделенному слою |
| **O349**<br>[O §11 L349][docO349]<br>[O §11 L352][docO352] | Разнородное наполнение | MISSING<br>D14 | Разные коллекции без единого протокола | [model.ts 54–61][codeb54-61] | Типизированные ссылки на виды | Метка и фишка находятся в одной группе |
| **O350**<br>[O §11 L350][docO350] | Техническая группировка не создаёт игровые нити | IMPLEMENTED | Маска и проекции отделены от edges | [model.ts 54–61][codeb54-61]<br>[model.ts 79–97][codeb79-97] | Сохранить | Изменение порядка не меняет адрес и острова |
| **P100**<br>[P §9 L100][docP100]<br>[A §Состояние места L155][docA155] | Рисование и ластик выбранного слоя | MISSING<br>D14 | Нет рисования, выбора слоя и удаления рисунка | [Map.tsx 44–52][codem44-52] | Разделить кисть, вершины и ластик | Правка рисунка не стирает туман |

[docO250]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L250
[docB167]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L167
[docB181]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L181
[docP82]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L82
[docB175]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L175
[codeb32-62]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L32-L62
[codep21-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L51
[docO254-256]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L254-L256
[docO266]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L266
[docB133-146]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L133-L146
[codem83-84]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L83-L84
[codem192-194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L192-L194
[codem395-412]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L395-L412
[docO260]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L260
[docB139]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L139
[codem44-52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L44-L52
[docO261]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L261
[docB140]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L140
[codem121-139]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L121-L139
[docO262]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L262
[docB141]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L141
[docB154]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L154
[codem404-411]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L404-L411
[docB155]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L155
[codem404-431]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L404-L431
[codee487-508]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L487-L508
[docO263]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L263
[docB142]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L142
[codem156-166]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L156-L166
[docO264]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L264
[docB153]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L153
[codem70-77]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L70-L77
[docB144]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L144
[docB150-152]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L150-L152
[docA131]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L131
[codem109-120]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L109-L120
[codem213-231]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L213-L231
[codeq99-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L99-L103
[docB157]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L157
[docB168]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L168
[docB182]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L182
[docA137]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L137
[codep21-49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L49
[codeq108-118]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L108-L118
[docO270-274]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L270-L274
[docB156]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L156
[docB170]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L170
[docE41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L41
[codes85-115]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L85-L115
[docO276]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L276
[docB161]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L161
[docB173]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L173
[codem156-165]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L156-L165
[codem413-431]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L413-L431
[docA147]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L147
[docB169]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L169
[docA141]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L141
[codep31-42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L31-L42
[docA142]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L142
[docP86]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L86
[codes85-158]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L85-L158
[codep42-47]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L42-L47
[docA143]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L143
[codep20-21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L20-L21
[codeb88-89]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L88-L89
[docA145]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L145
[docP88]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L88
[docY15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L15
[codep22-49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L22-L49
[codeq23-37]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L23-L37
[codei35-52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L35-L52
[docB171]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L171
[codeh58-90]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L58-L90
[codep21-50]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L50
[docO286]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L286
[docB183]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L183
[docB185]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L185
[docE40]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L40
[docB199]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L199
[codeb11-18]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L11-L18
[codep52-62]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L52-L62
[codem294-316]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L294-L316
[docO287]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L287
[docO282]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L282
[codeb32-60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L32-L60
[docO288]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L288
[codem296-302]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L296-L302
[docO289]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L289
[codem295-316]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L295-L316
[docO290]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L290
[docO291]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L291
[docB190]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L190
[codem303-320]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L303-L320
[docO292]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L292
[docB189]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L189
[codep72-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L72-L85
[codem295-302]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L295-L302
[docO293]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L293
[docB191]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L191
[codem234-318]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L234-L318
[docO294]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L294
[codem208-212]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L208-L212
[codeo123-148]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L123-L148
[docO295]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L295
[codeb32-42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L32-L42
[docB192]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L192
[docA282]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L282
[codem361-371]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L361-L371
[docB195-197]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L195-L197
[codeq20-23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L20-L23
[docO301]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L301
[docB184]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L184
[docP84]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L84
[docA149]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L149
[docL23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L23
[docO303]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L303
[docB193]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L193
[codem284-295]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L284-L295
[codem354-372]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L354-L372
[docO305]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L305
[coder70-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L70-L85
[docB205]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L205
[docP98]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L98
[docA186]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L186
[codem70-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L70-L78
[codem149-155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L149-L155
[docB206]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L206
[codem182-194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L182-L194
[docB207]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L207
[codem182-206]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L182-L206
[codem338-399]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L338-L399
[docB208]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L208
[docB209]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L209
[codew380-414]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L380-L414
[codem90-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L90-L103
[docB210]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L210
[codem181-207]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L181-L207
[codem338-346]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L338-L346
[docO325]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L325
[docB217]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L217
[docO321-323]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L321-L323
[docO326]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L326
[docB218]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L218
[codem120-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L120-L153
[docO327]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L327
[docB216]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L216
[codef15-34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L15-L34
[codeo36-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L36-L45
[docO328]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L328
[docB219]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L219
[codem55-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L55-L61
[codep88-102]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L88-L102
[docO329]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L329
[docB220]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L220
[codeb55-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L55-L61
[docO330]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L330
[docP100]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L100
[docO340]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L340
[docO344]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L344
[docA155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L155
[docL27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L27
[docO345]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L345
[codeb54-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L54-L61
[docO346]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L346
[codem234-317]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L234-L317
[docO347]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L347
[docE37]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L37
[codem233-318]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L233-L318
[codeo136-148]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L136-L148
[docO348]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L348
[docO349]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L349
[docO352]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L352
[docO350]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L350
[codeb79-97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L79-L97
