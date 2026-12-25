# 2. Дерево, каталог, Свойства, Полотно и ссылки

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Дерево как рабочая организация

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O125**<br>[O §4 L125–129][docO125-129]<br>[O §4 L138][docO138]<br>[E §2 L24][docE24]<br>[X §Редакторы и рабочее мест L9][docX9] | Ссылки по выбору мастера | IMPLEMENTED | Entry хранит target либо название папки | [model.ts 110–119][codeb110-119]<br>[Graph.tsx 21–60][codeg21-60]<br>M3 | Сохранить | Пустое Дерево допустимо при заполненной Библиотеке |
| **O130**<br>[O §4 L130][docO130] | Вложенность не задаёт адрес | IMPLEMENTED | Команды меняют только tree | [commands.ts 144–189][coder144-189]<br>[space.ts 21–51][codep21-51]<br>M3 | Сохранить | Сумка остаётся у героя при переносе ссылки |
| **O131**<br>[O §4 L131][docO131]<br>[A §Что объединяет острова L81–85][docA81-85] | Организация не образует нити | IMPLEMENTED | Запись не меняет edges | [commands.ts 144–159][coder144-159]<br>[queries.ts 56–78][codeq56-78]<br>M1 | Сохранить | Добавление папки не меняет острова |
| **O132**<br>[O §4 L132][docO132]<br>[P §3 L34][docP34] | Повторное использование цели | IMPLEMENTED | ID записи отличается от target | [model.ts 110–119][codeb110-119]<br>[commands.ts 144–153][coder144-153]<br>M3 | Сохранить | Оба вхождения показывают одно HP |
| **O133**<br>[O §4 L133][docO133]<br>[X §Редакторы и рабочее мест L9][docX9] | Перемещение внутри Дерева | PARTIAL<br>D18 | Порядок соседей меняется безопасно. Drop в другую ветвь добавляет новую запись | [Graph.tsx 43–60][codeg43-60]<br>[commands.ts 160–190][coder160-190] | Развести перенос и повторное использование | При переносе сохраняются ID записи и адрес, при копии только адрес |
| **O134**<br>[O §4 L134][docO134] | Снятие ссылки оставляет узел | IMPLEMENTED | Собирается поддерево записей | [commands.ts 160–190][coder160-190]<br>M3 | Сохранить | Одна из двух ветвей исчезла, лист доступен |
| **O135**<br>[O §4 L135][docO135] | Детали не обязательны в Дереве | IMPLEMENTED | Вставка только при options.tree | [commands.ts 63–75][coder63-75] | Сохранить | Ввод реплики не создаёт строку в корне |
| **O136**<br>[O §4 L136][docO136]<br>[P §3 L36][docP36]<br>[E §2 L24][docE24] | Свои группы и типизированное создание | IMPLEMENTED | Доступны именованные ветви и Creator | [Graph.tsx 21–43][codeg21-43]<br>[Graph.tsx 110–135][codeg110-135] | Сохранить | Вложить группу и создать предмет в ней |
| **A71**<br>[A §3 L71][docA71] | Запрет циклов только в дереве групп | IMPLEMENTED | Родитель проверяется, ссылки отношений не ограничены деревом | [queries.ts 145–161][codeq145-161]<br>[commands.ts 144–151][coder144-151] | Сохранить | Цикл папок отвергнут, треугольник отношений допустим |

## Библиотека

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O144**<br>[O §5 L144–146][docO144-146]<br>[B §4.9 L276][docB276]<br>[X §Редакторы и рабочее мест L8][docX8] | Свободный поиск | IMPLEMENTED | Регистронезависимая подстрока названия, роли или тега | [queries.ts 79–95][codeq79-95]<br>[elements.tsx 391–403][codee391-403]<br>M4 | Оставить | «причал» возвращает и тег Дозорной |
| **O150**<br>[O §5 L150][docO150]<br>[B §4.9 L277][docB277] | Компактный список | PARTIAL<br>D11 | Один ряд с миниатюрой, второй строкой и HP, плотность фиксирована | [elements.tsx 439–479][codee439-479] | Ввести плотность экземпляра | В узкой области остаются тип и имя |
| **O150a**<br>[O §5 L150][docO150]<br>[P §3 L38][docP38] | Визуальная коллекция | MISSING<br>D11 | Увеличиваемой сетки превью нет | [elements.tsx 445–479][codee445-479] | Добавить представление поверх той же выборки | Переход в сетку сохраняет запрос и цель |
| **O151**<br>[O §5 L151][docO151]<br>[B §4.9 L285][docB285] | Организация большой коллекции | PARTIAL<br>D11 | Ранжирование и архив есть, нет сохранённых выборок и группировки | [queries.ts 79–95][codeq79-95]<br>[elements.tsx 413–438][codee413-438] | Добавить именованные фильтры | Вернуть выборку свидетелей конкретной зоны |
| **O152**<br>[O §5 L152][docO152]<br>[B §4.9 L275][docB275] | Тип | IMPLEMENTED | Фильтр kind независим от строки | [elements.tsx 413–435][codee413-435] | Сохранить | Тип «Предмет» исключает существ |
| **O152a**<br>[O §5 L152][docO152] | Роли | PARTIAL<br>D11 | Только общая подстрока, совпадает и с названием | [queries.ts 79–95][codeq79-95] | Отдельное условие по роли | Имя «Свидетель» без роли исключено |
| **O152b**<br>[O §5 L152][docO152] | Теги | PARTIAL<br>D11 | Ищутся как текст | [queries.ts 79–95][codeq79-95] | Выделить фильтр тегов | Точный тег отличает «порт» от «портал» |
| **O152c**<br>[O §5 L152][docO152]<br>[B §4.9 L281][docB281] | Временной срез | MISSING<br>D11 | Всегда world(), архив не выбирает прошлое | [elements.tsx 391–400][codee391-400] | Подключить общий запрос по версии | Виден старый владелец на прежний момент |
| **O153**<br>[O §5 L153][docO153]<br>[B §4.9 L278][docB278] | Меню строки | MISSING<br>D08 | Обработчики выбора, переноса и «Сейчас» без контекстных команд | [elements.tsx 448–479][codee448-479] | Общее меню ссылки | ПКМ даёт открыть, вставить, закрепить |
| **O154**<br>[O §5 L154][docO154]<br>[E §2 L25][docE25] | Предпросмотр | PARTIAL<br>D11 | Есть миниатюра или значок, имя, HP, нет разворачиваемого обзора | [elements.tsx 445–478][codee445-478] | Переиспользовать быстрый просмотр | Посмотреть характеристики без смены выбора |
| **O155**<br>[O §5 L155][docO155]<br>[B §4.9 L280][docB280] | Перенос в другие окна | IMPLEMENTED | Передаётся ID в Карту и Пульт | [elements.tsx 448–456][codee448-456]<br>[store.ts 299–315][codea299-315]<br>M5 · M6 | Сохранить | Та же вещь поставлена, карточка назначена |
| **O156**<br>[O §5 L156][docO156]<br>[B §4.9 L279][docB279] | Создание из каталога | IMPLEMENTED | Creator вызывает add, ресурс идёт через выбор файла | [elements.tsx 335–380][codee335-380]<br>[elements.tsx 510–529][codee510-529] | Сохранить | Новая запись видна также во второй Библиотеке |
| **O157**<br>[O §5 L157][docO157]<br>[B §4.9 L282][docB282] | Самостоятельность каталога после закрытия | PARTIAL<br>D07 | Разные живые запросы, размонтирование обнуляет второй | [elements.tsx 391–400][codee391-400]<br>M4 | Привязать настройки к экземпляру | Объединить и снова разделить колонку без потери фильтра |
| **O158**<br>[O §5 L158][docO158]<br>[B §4.9 L283][docB283] | Рост каталога | TECH_DEBT<br>D16 | Сортировка и DOM охватывают все 523 результата | [queries.ts 79–95][codeq79-95]<br>[elements.tsx 439–480][codee439-480]<br>M9 | Виртуализировать список, кешировать индекс | Число смонтированных строк зависит от высоты окна |
| **O160**<br>[O §5 L160][docO160] | Создание вне каталога | IMPLEMENTED | Дерево и Полотно вызывают команды напрямую | [Canvas.tsx 39–80][codec39-80]<br>[Graph.tsx 28–42][codeg28-42] | Сохранить | Создать узел при закрытом каталоге |

## Свойства и границы редакторов

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O168**<br>[O §6 L168][docO168]<br>[X §Редакторы и рабочее мест L13][docX13] | Редактируемый общий лист | IMPLEMENTED | Имя, HP, состояния, роли, заметка, пары полей, изображение и инвентарь доступны в одном Sheet | [Sheet.tsx 281–385][codes281-385]<br>[Sheet.tsx 420–440][codes420-440] | Сохранить общую схему | Правка свойства видна на Полотне |
| **O172**<br>[O §6 L172][docO172]<br>[O §6 L179][docO179] | Подробности в Полотне по запросу | ARCHITECTURE_DEVIATION<br>D10 | Sheet inline строит и свойства, и инвентарь по умолчанию | [Canvas.tsx 200–207][codec200-207]<br>[Sheet.tsx 301–339][codes301-339]<br>M3 | Заменить исходное раскрытие компактным блоком | При вставке существа сохраняется строка письма |
| **O173**<br>[O §6 L173][docO173] | Детали фишки в Свойствах | PARTIAL<br>D10 | Выбирается узел без проекции, вид доступен только на карте | [Map.tsx 338–400][codem338-400]<br>[Sheet.tsx 420–442][codes420-442] | Передавать цель проекции | Размер меняется и из закреплённого листа |
| **O174**<br>[O §6 L174][docO174] | Каталог не заменяет лист | IMPLEMENTED | Строка показывает сводку и выбирает цель | [elements.tsx 445–479][codee445-479] | Сохранить | Щелчок обновляет соседние Свойства |
| **O175**<br>[O §6 L175][docO175] | Подробности объектов вне модальных форм | PARTIAL<br>D09 | У точек и проходов собственные блокирующие формы | [MapDialogs.tsx 9–80][codev9-80]<br>[MapDialogs.tsx 81–194][codev81-194] | Разрешить их как цель Свойств | Проверить точку, сохраняя доступ к карте |
| **O176**<br>[O §6 L176][docO176] | Временная панель для быстрых действий | PARTIAL<br>D10 | Урон доступен прямо здесь, размер и вид зависят от N | [Map.tsx 338–381][codem338-381] | Оставить быстрые команды, дублировать детали через Свойства | При скрытой N доступен размер |
| **O177**<br>[O §6 L177][docO177]<br>[O §6 L181][docO181] | Единое место специализированной правки | PARTIAL<br>D10 | Health и Geography общие, параметры карты разделены между зоной, окном и узлом | [Sheet.tsx 37–86][codes37-86]<br>[Map.tsx 499–506][codem499-506] | Описать вкладки по типу и выбранному представлению | Из карты понятен переход к сетке и фону |

## Полотно

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O195**<br>[O §7.1 L195][docO195]<br>[B §4.7 L230][docB230]<br>[P §4 L42][docP42]<br>[A §4 L95][docA95] | Непрерывное письмо | PARTIAL<br>D10 | Первый ввод создаёт материал, абзацы работают внутри note, блоки разделены формами | [Canvas.tsx 41–60][codec41-60]<br>[Note.tsx 136–165][coden136-165]<br>M3 | Сделать непрерывный режим письма | Разговор из нескольких абзацев с вставкой без ручного перехода через поля |
| **O196**<br>[O §7.1 L196][docO196]<br>[B §4.7 L231][docB231] | Визуальное форматирование | MISSING<br>D10 | Сохраняются строки и ссылки без атрибутов текста | [model.ts 19–20][codeb19-20]<br>[Note.tsx 9–31][coden9-31] | Ввести форматированные фрагменты | Выделение жирным переживает ZIP |
| **O197**<br>[O §7.1 L197][docO197] | Заголовок материала | IMPLEMENTED | Отдельный Field хранит title | [Sheet.tsx 306–316][codes306-316] | Сохранить | Заголовок меняется во всех живых видах |
| **O197a**<br>[O §7.1 L197][docO197] | Внутренние разделы | MISSING<br>D10 | Нет уровней заголовков внутри материала | [model.ts 19–45][codeb19-45] | Определить структуру документа | Раздел перемещается со своим содержимым |
| **O198**<br>[O §7.1 L198][docO198] | Иллюстрации в композиции | PARTIAL<br>D10 | Доступны ресурс и картинка листа, нет вставки в курсор | [Sheet.tsx 193–224][codes193-224]<br>[Canvas.tsx 68–95][codec68-95] | Добавить блок изображения в поток | Поставить картинку между абзацами |
| **O199**<br>[O §7.1 L199][docO199]<br>[B §4.7 L233][docB233]<br>[P §5 L54][docP54] | Вставка ссылки переносом | IMPLEMENTED | Range принимает токен и создаёт чип | [Note.tsx 97–125][coden97-125]<br>[Note.tsx 170–181][coden170-181]<br>M3 | Сохранить | Два чипа, одна нить |
| **O200**<br>[O §7.1 L200][docO200]<br>[B §4.7 L232][docB232]<br>[E §2 L26][docE26]<br>[D §Dev Notes · первая контр L10][docD10] | Узел прямо при письме | IMPLEMENTED | quick создаёт сущность с ID в композиции | [Canvas.tsx 39–93][codec39-93]<br>[smoke.cjs 31–44][codej31-44] | Сохранить | В пустом мире после текста создать существо |
| **O201**<br>[O §7.1 L201][docO201]<br>[P §5 L52][docP52]<br>[E §2 L32][docE32] | Связать материалы без разметки | IMPLEMENTED | Палитра с выбором, переносом и полем роли | [Note.tsx 183–224][coden183-224]<br>[commands.ts 195–233][coder195-233] | Сохранить | Из заметки связать улику с приказом |
| **O202**<br>[O §7.1 L202][docO202] | Использование за столом | PARTIAL<br>D10 | Можно показать карточку и отметить узел, нужно раскрывать формы | [Sheet.tsx 334–340][codes334-340]<br>[Sheet.tsx 402–406][codes402-406] | Дать действие на компактном блоке | Показать карточку без раскрытия листа |
| **O206**<br>[O §7.2 L206][docO206]<br>[O §7 L187–189][docO187-189]<br>[B §4.7 L243][docB243] | Ограничение объёма формы | ARCHITECTURE_DEVIATION<br>D10 | Каждый новый блок по умолчанию развёрнут | [Canvas.tsx 141–208][codec141-208]<br>M3 | Профиль представления материала | При чтении трёх сцен отсутствуют постоянные поля инвентаря |
| **O207**<br>[O §7.2 L207][docO207]<br>[B §4.7 L238][docB238] | Содержание доминирует | INCORRECT<br>D10 | Постоянные заголовки и команды у каждого блока разрывают чтение | [Canvas.tsx 164–205][codec164-205]<br>[Note.tsx 183–224][coden183-224]<br>M3 | Показывать команды при фокусе | Текст и чипы видны до входа в редактирование |
| **O208**<br>[O §7.2 L208][docO208]<br>[O §7.3 L214][docO214]<br>[B §4.7 L226][docB226] | Содержание отделено от данных листа | ARCHITECTURE_DEVIATION<br>D10 | Основой композиции служит форма сущности | [Sheet.tsx 301–340][codes301-340]<br>[Canvas.tsx 199–207][codec199-207] | Выделить отображение по ссылке | Героем можно пользоваться в тексте без показа полей |
| **O209**<br>[O §7.2 L209][docO209] | Компактность | PARTIAL<br>D10 | Свёртка даёт только имя | [Canvas.tsx 163–186][codec163-186] | Сделать краткую сводку | Видны имя, ключевое состояние и нужные действия |
| **O210**<br>[O §7.2 L210][docO210]<br>[B §4.7 L247][docB247] | Естественная работа со связями | PARTIAL<br>D05 | Палитра помогает, роль выбирается неявно | [Note.tsx 97–126][coden97-126]<br>[Note.tsx 185–219][coden185-219]<br>M3 | Явное уточнение при неоднозначности | Две роли одного адресата доступны у курсора |
| **O216**<br>[O §7.3 L216][docO216] | Переход к подробностям | IMPLEMENTED | Фокус блока выбирает цель для незакреплённых Свойств | [Sheet.tsx 420–443][codes420-443]<br>[Canvas.tsx 158–165][codec158-165] | Сохранить | Фокус имени показывает соответствующий лист |
| **O218**<br>[O §7.3 L218][docO218]<br>[E §2 L26][docE26] | Управление детализацией | PARTIAL<br>D10 | В области только compact либо полный лист | [Canvas.tsx 163–205][codec163-205]<br>[layout.ts 17–26][codel17-26] | Добавить режимы по вхождению | Один узел одновременно в кратком и подробном виде |
| **O220**<br>[O §7.3 L220][docO220]<br>[B §4.7 L236][docB236]<br>[P §4 L44][docP44]<br>[A §4 L97][docA97]<br>[A §1 L7][docA7] | Узел переживает удаление Полотна | IMPLEMENTED | Удаляется композиция, её прямые нити и вхождения, цели остаются | [commands.ts 247–259][coder247-259]<br>M7 | Сохранить | Сам материал находится после удаления и экспорта |
| **B237**<br>[B §4.7 L237][docB237]<br>[B §4.7 L239][docB239] | Большой материал | TECH_DEBT<br>D16 | Все 60 редакторов монтируются с полным поиском истории | [Canvas.tsx 141–207][codec141-207]<br>[Sheet.tsx 290–299][codes290-299]<br>M9 | Отделить чтение от редактирования и ограничить отрисовку | Далёкие блоки не создают редакторы, поиск сохраняет курсор |

## Общая ссылка

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O230**<br>[O §8 L230][docO230]<br>[O §8 L240–242][docO240-242]<br>[A §Куда и когда ведёт ссылк L101][docA101]<br>[B §4.8 L255][docB255]<br>[P §5 L50][docP50]<br>[A §Как писать из палитры L125][docA125] | Единый компактный образ и поведение | ARCHITECTURE_DEVIATION<br>D05 | React-кнопка со звеном и типом, DOM-span с ⚭ и собственными обработчиками | [elements.tsx 257–294][codee257-294]<br>[Note.tsx 32–48][coden32-48] | Общий контракт с адаптером для текста | Одинаковые имя, тип, меню в тексте и Дереве |
| **O231**<br>[O §8 L231][docO231]<br>[B §4.7 L245][docB245] | Короткая подпись | INCORRECT<br>D05 | nameOf берёт первые 56 знаков первой строки с обрывом слова | [model.ts 129–138][codeb129-138]<br>M3 | Отделить заголовок от фрагмента | Длинный абзац не раздувает чип |
| **O232**<br>[O §8 L232][docO232] | «Без заголовка» и превью | MISSING<br>D05 | Подстановки нет даже у пустого материала | [model.ts 129–138][codeb129-138] | Ввести явное имя и краткий фрагмент | Пустой и длинный текст различимы в превью |
| **O233**<br>[O §8 L233][docO233]<br>[B §4.7 L235][docB235]<br>[B §4.8 L258][docB258] | Быстрый взгляд | PARTIAL<br>D05 | Разные title, в тексте нет адреса и картинки | [elements.tsx 267–279][codee267-279]<br>[Note.tsx 42–48][coden42-48] | Дать общий лёгкий просмотр | Наведение и клавиатура показывают одни данные |
| **O234**<br>[O §8 L234][docO234]<br>[B §4.7 L234][docB234]<br>[B §4.7 L244][docB244]<br>[B §4.8 L257][docB257]<br>[P §5 L56][docP56] | ПКМ открывает меню | INCORRECT<br>D08 | В палитре сразу меняется «Сейчас», в строке нет обработчика меню | [elements.tsx 284–292][codee284-292]<br>[Note.tsx 143–173][coden143-173]<br>M3 | Убрать действие до выбора команды | ПКМ и отмена не меняют контекст |
| **O235**<br>[O §8 L235][docO235]<br>[B §4.8 L259][docB259] | Название конкретной ссылки | MISSING<br>D05 | У чипа только id и edge, имя живое | [model.ts 19–20][codeb19-20]<br>[model.ts 110–111][codeb110-111]<br>[Note.tsx 42–48][coden42-48] | Локальная подпись вхождения | Два названия одной цели сохраняются независимо |
| **O236**<br>[O §8 L236][docO236]<br>[B §4.8 L261][docB261]<br>[A §10 L284][docA284] | Конкретизация | MISSING<br>D05 | Нет пути к содержимому предмета или слоту | [elements.tsx 257–294][codee257-294] | Резолвер и меню уточнения | Выбрать книгу через инвентарь владельца |
| **O237**<br>[O §8 L237][docO237]<br>[B §4.8 L256][docB256] | Перенос всех видов ссылок | PARTIAL<br>D05 | MIME передаёт node и иногда edge, версия и вхождение теряются | [store.ts 299–315][codea299-315]<br>[Note.tsx 97–106][coden97-106]<br>M3 · M5 | Типизировать перенос | Перенос исторической ссылки не делает её текущей |
| **O238**<br>[O §8 L238][docO238]<br>[B §4.8 L264][docB264]<br>[A §Куда и когда ведёт ссылк L111–115][docA111-115] | Контекст на момент действия | PARTIAL<br>D05 | Журнал хранит имя, открывается только актуальный объект | [Time.tsx 257–288][codet257-288] | Разрешать at или явно указывать недоступность | Старая карточка не показывает нового владельца |
| **O244**<br>[O §8 L244][docO244]<br>[B §4.8 L260][docB260]<br>[A §Куда и когда ведёт ссылк L105][docA105] | Конкретный живой ID | IMPLEMENTED | Переход разрешает b нити | [Note.tsx 161–169][coden161-169]<br>[store.ts 128–134][codea128-134] | Сохранить | Ссылка на клинок ведёт к нему после передачи |
| **O244a**<br>[O §8 L244][docO244]<br>[B §4.8 L265][docB265]<br>[A §Куда и когда ведёт ссылк L106][docA106] | Изменяемый контекст слота | MISSING<br>D05 | Нет модели цели slot | [model.ts 19–20][codeb19-20] | Сначала разрешать версию, затем слот | После замены вещи ссылка ведёт на замену |
| **A107**<br>[A §Куда и когда ведёт ссылк L107][docA107]<br>[P §5 L52][docP52] | Ссылка на представление | MISSING<br>D05 | Перенос токена указывает на узел | [model.ts 19–20][codeb19-20]<br>[store.ts 299–315][codea299-315] | Добавить view и состояние недоступности | После снятия фишки ссылка на вид помечена |
| **A113**<br>[A §Куда и когда ведёт ссылк L113][docA113]<br>[P §5 L58][docP58] | Ссылка на план | MISSING<br>D05 | planned относится к нити, не к адресу версии | [model.ts 19–20][codeb19-20] | Добавить плановую цель | Плановый вариант не меняет live |
| **B262**<br>[B §4.8 L262][docB262]<br>[A §Как писать из палитры L123][docA123] | Обратный поиск | PARTIAL<br>D05 | Получаются нити, отсутствует индекс упоминаний и показов | [Sheet.tsx 292–299][codes292-299]<br>[Sheet.tsx 385–394][codes385-394] | Разделить три запроса | Два упоминания и один показ различимы при одной нити |
| **B263**<br>[B §4.8 L263][docB263] | Архив ссылки | PARTIAL<br>D04 | Чип сохранён без индикатора, публичный токен исключён | [Note.tsx 42–48][coden42-48]<br>[frame.ts 48–57][codef48-57]<br>M3 | Пометить архивную цель | После возврата сохраняются оба чипа |
| **A120**<br>[A §Как писать из палитры L120][docA120]<br>[X §Редакторы и рабочее мест L12][docX12] | Ключ материал, цель и роль | INCORRECT<br>D26 | Первое ребро пары побеждает, включая запланированное. Совпадение роли отвергается | [commands.ts 192–224][coder192-224]<br>[Note.tsx 98–107][coden98-107]<br>M3 | Выбор по роли и безопасное объединение | Запланированная роль не присваивается молча, при слиянии все чипы целы |
| **A121**<br>[A §Как писать из палитры L121][docA121]<br>[E §2 L32][docE32] | ID вхождения и одна операция вставки | IMPLEMENTED | Сначала задаётся edge, текст передаётся той же команде | [Note.tsx 97–125][coden97-125]<br>[commands.ts 195–233][coder195-233]<br>M3 | Сохранить | Повторное упоминание даёт новый чип без новой нити |
| **A122**<br>[A §Как писать из палитры L122][docA122] | Удаление вхождения и самой нити | PARTIAL<br>D26 | Снятие чипа оставляет нить, unlink автоматически превращает все чипы в имена | [commands.ts 234–246][coder234-246]<br>[Note.tsx 212–220][coden212-220] | Дать выбор перед потерей семантики | Отмена удаления нити сохраняет обе ссылки |
| **A125**<br>[A §Как писать из палитры L125][docA125] | Ограничение рекурсии | IMPLEMENTED | Вложенный лист не разворачивает следующий лист по ссылке | [Canvas.tsx 199–207][codec199-207]<br>[Sheet.tsx 301–335][codes301-335] | Сохранить конечный показ | Цикл A→B→A не вызывает бесконечную отрисовку |

[docO125-129]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L125-L129
[docO138]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L138
[docE24]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L24
[docX9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L9
[codeb110-119]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L110-L119
[codeg21-60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L21-L60
[docO130]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L130
[coder144-189]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L144-L189
[codep21-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L51
[docO131]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L131
[docA81-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L81-L85
[coder144-159]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L144-L159
[codeq56-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L56-L78
[docO132]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L132
[docP34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L34
[coder144-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L144-L153
[docO133]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L133
[codeg43-60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L43-L60
[coder160-190]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L160-L190
[docO134]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L134
[docO135]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L135
[coder63-75]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L63-L75
[docO136]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L136
[docP36]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L36
[codeg21-43]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L21-L43
[codeg110-135]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L110-L135
[docA71]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L71
[codeq145-161]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L145-L161
[coder144-151]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L144-L151
[docO144-146]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L144-L146
[docB276]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L276
[docX8]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L8
[codeq79-95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L79-L95
[codee391-403]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L391-L403
[docO150]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L150
[docB277]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L277
[codee439-479]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L439-L479
[docP38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L38
[codee445-479]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L445-L479
[docO151]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L151
[docB285]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L285
[codee413-438]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L413-L438
[docO152]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L152
[docB275]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L275
[codee413-435]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L413-L435
[docB281]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L281
[codee391-400]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L391-L400
[docO153]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L153
[docB278]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L278
[codee448-479]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L448-L479
[docO154]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L154
[docE25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L25
[codee445-478]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L445-L478
[docO155]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L155
[docB280]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L280
[codee448-456]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L448-L456
[codea299-315]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L299-L315
[docO156]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L156
[docB279]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L279
[codee335-380]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L335-L380
[codee510-529]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L510-L529
[docO157]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L157
[docB282]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L282
[docO158]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L158
[docB283]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L283
[codee439-480]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L439-L480
[docO160]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L160
[codec39-80]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L39-L80
[codeg28-42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L28-L42
[docO168]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L168
[docX13]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L13
[codes281-385]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L281-L385
[codes420-440]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L440
[docO172]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L172
[docO179]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L179
[codec200-207]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L200-L207
[codes301-339]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L301-L339
[docO173]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L173
[codem338-400]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L338-L400
[codes420-442]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L442
[docO174]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L174
[docO175]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L175
[codev9-80]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L9-L80
[codev81-194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L81-L194
[docO176]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L176
[codem338-381]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L338-L381
[docO177]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L177
[docO181]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L181
[codes37-86]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L37-L86
[codem499-506]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L499-L506
[docO195]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L195
[docB230]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L230
[docP42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L42
[docA95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L95
[codec41-60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L41-L60
[coden136-165]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L136-L165
[docO196]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L196
[docB231]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L231
[codeb19-20]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L19-L20
[coden9-31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L9-L31
[docO197]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L197
[codes306-316]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L306-L316
[codeb19-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L19-L45
[docO198]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L198
[codes193-224]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L193-L224
[codec68-95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L68-L95
[docO199]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L199
[docB233]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L233
[docP54]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L54
[coden97-125]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L97-L125
[coden170-181]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L170-L181
[docO200]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L200
[docB232]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L232
[docE26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L26
[docD10]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L10
[codec39-93]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L39-L93
[codej31-44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L44
[docO201]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L201
[docP52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L52
[docE32]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L32
[coden183-224]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L183-L224
[coder195-233]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L195-L233
[docO202]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L202
[codes334-340]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L334-L340
[codes402-406]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L402-L406
[docO206]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L206
[docO187-189]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L187-L189
[docB243]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L243
[codec141-208]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L141-L208
[docO207]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L207
[docB238]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L238
[codec164-205]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L164-L205
[docO208]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L208
[docO214]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L214
[docB226]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L226
[codes301-340]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L301-L340
[codec199-207]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L199-L207
[docO209]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L209
[codec163-186]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L163-L186
[docO210]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L210
[docB247]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L247
[coden97-126]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L97-L126
[coden185-219]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L185-L219
[docO216]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L216
[codes420-443]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L420-L443
[codec158-165]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L158-L165
[docO218]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L218
[codec163-205]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L163-L205
[codel17-26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L17-L26
[docO220]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L220
[docB236]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L236
[docP44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L44
[docA97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L97
[docA7]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L7
[coder247-259]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L247-L259
[docB237]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L237
[docB239]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L239
[codec141-207]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L141-L207
[codes290-299]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L290-L299
[docO230]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L230
[docO240-242]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L240-L242
[docA101]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L101
[docB255]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L255
[docP50]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L50
[docA125]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L125
[codee257-294]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L257-L294
[coden32-48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L32-L48
[docO231]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L231
[docB245]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L245
[codeb129-138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L129-L138
[docO232]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L232
[docO233]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L233
[docB235]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L235
[docB258]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L258
[codee267-279]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L267-L279
[coden42-48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L42-L48
[docO234]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L234
[docB234]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L234
[docB244]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L244
[docB257]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L257
[docP56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L56
[codee284-292]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L284-L292
[coden143-173]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L143-L173
[docO235]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L235
[docB259]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L259
[codeb110-111]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L110-L111
[docO236]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L236
[docB261]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L261
[docA284]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L284
[docO237]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L237
[docB256]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L256
[coden97-106]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L97-L106
[docO238]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L238
[docB264]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L264
[docA111-115]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L111-L115
[codet257-288]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L257-L288
[docO244]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L244
[docB260]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L260
[docA105]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L105
[coden161-169]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L161-L169
[codea128-134]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L134
[docB265]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L265
[docA106]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L106
[docA107]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L107
[docA113]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L113
[docP58]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L58
[docB262]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L262
[docA123]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L123
[codes292-299]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L292-L299
[codes385-394]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L385-L394
[docB263]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L263
[codef48-57]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L48-L57
[docA120]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L120
[docX12]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L12
[coder192-224]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L192-L224
[coden98-107]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L98-L107
[docA121]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L121
[docA122]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L122
[coder234-246]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L234-L246
[coden212-220]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L212-L220
[codes301-335]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L301-L335
