# 7. Критерии эксперимента, проверка маршрута и границы

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Карта, партия и материалы за столом

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **P70**<br>[P §7 L70][docP70]<br>[A §5 L129][docA129]<br>[E §3 L36][docE36]<br>[Z §Карты и пространственные L7][docZ7] | География независима от фона | IMPLEMENTED | Зона задаёт размеры, оси SVG, положительный масштаб и квадратную сетку. Фон растягивается | [model.ts 44–62][codeb44-62]<br>[space.ts 63–87][codep63-87]<br>[Output.tsx 9–35][codeo9-35]<br>M2 | Сохранить нейтральный фон и координаты | PNG, JPEG и WebP не меняют положение |
| **A129**<br>[A §5 L129][docA129] | Шаг и смещение сетки | PARTIAL<br>D24 | Единичный шаг и нулевое смещение заданы в SVG | [Output.tsx 14–32][codeo14-32]<br>[queries.ts 99–103][codeq99-103] | Согласовать зональные параметры | Смещение совпадает для клика и рисунка |
| **P72**<br>[P §7 L72][docP72]<br>[A §5 L131][docA131]<br>[Z §Карты и пространственные L11][docZ11] | Несколько карт зоны | ARCHITECTURE_DEVIATION<br>D24 | add создаёт жёсткую пару, validate запрещает вторую карту. Минимум одной карты выполнен | [commands.ts 32–51][coder32-51]<br>[queries.ts 124–146][codeq124-146] | Разделить создание зоны и новой проекции | Два охвата одной зоны, один located |
| **E36**<br>[E §3 L36][docE36]<br>[R §Первая встреча L26][docR26] | Панорама и зум в опорной точке | IMPLEMENTED | Инверсия CTM, пересчёт смещения при зуме, временная камера | [Map.tsx 102–130][codem102-130]<br>[Map.tsx 139–151][codem139-151] | Сохранить | При вращении колеса мировая точка остаётся под курсором |
| **E37**<br>[E §3 L37][docE37]<br>[Z §Показ и Пульт L15][docZ15] | Прямоугольное открытие и закрытие | IMPLEMENTED | Сохраняется порядок прямоугольников, маска объединена в прогоны клеток | [Map.tsx 55–61][codem55-61]<br>[space.ts 88–102][codep88-102]<br>[frame.ts 15–34][codef15-34]<br>M6 | Сохранить базовый алгоритм | Поздний мазок меняет только перекрытые клетки |
| **A155**<br>[A §Состояние места L155][docA155]<br>[P §9 L100][docP100] | Оформление тумана мастера отдельно | PARTIAL<br>D14 | 0,62 у мастера и 1 у зрителя, нет настройки | [Output.tsx 36–45][codeo36-45] | Хранить непрозрачность мастера в виде | Изменение настройки не осветляет закрытое игрокам |
| **A153**<br>[A §Состояние места L153][docA153]<br>[E §3 L37][docE37]<br>[Z §Карты и пространственные L9][docZ9] | Зональные точки интереса | PARTIAL<br>D24 | ID, подсказка, ссылка и seen сохраняются, владелец marks — карта | [model.ts 55–61][codeb55-61]<br>[space.ts 103–123][codep103-123]<br>M7 | Определить адрес точки и проекции | При смене вида зоны сохранён тот же осмотр |
| **E38**<br>[E §3 L38][docE38]<br>[A §5 L133][docA133] | Два конца, обнаружение, открытие и показ | IMPLEMENTED | Эти три общих флага меняются отдельно от Дерева | [model.ts 89–97][codeb89-97]<br>[MapDialogs.tsx 94–145][codev94-145]<br>[space.ts 124–137][codep124-137] | Оставить | Обнаруженная, закрытая дверь может быть скрыта |
| **A133**<br>[A §5 L133][docA133]<br>[Z §Карты и пространственные L9][docZ9] | Различные стороны и направление | PARTIAL<br>D24 | Обе стороны используют одни признаки | [model.ts 89–97][codeb89-97]<br>[space.ts 139–154][codep139-154] | Уточнить односторонний переход | Вход доступен с одной стороны без обратного прохода |
| **E38a**<br>[E §3 L38][docE38]<br>[P §7 L76][docP76] | Перевести часть партии | IMPLEMENTED | traverse вызывает move только для выбранных участников | [space.ts 139–154][codep139-154]<br>[MapDialogs.tsx 155–188][codev155-188]<br>M1 · M10 | Сохранить атомарность | Оставшийся участник сохраняет зону |
| **A133a**<br>[A §5 L133][docA133] | Размещение группы у выхода | PARTIAL<br>D13 | Смещение вправо ограничивается последней клеткой, несколько участников могут совпасть | [space.ts 145–153][codep145-153] | Согласовать допустимое наложение и расстановку | Три участника у правого края остаются доступны |
| **E39**<br>[E §3 L39][docE39]<br>[A §Состояние места L154][docA154] | Обзор другой зоны без дубликата | IMPLEMENTED | Подпись берётся по located групп целевой зоны | [Map.tsx 62–68][codem62-68]<br>[Map.tsx 236–263][codem236-263]<br>[MapDialogs.tsx 30–46][codev30-46]<br>M10 | Сохранить | При уходе группы её имя исчезает с обзора |
| **E39a**<br>[E §3 L39][docE39]<br>[A §Один ответ на «Где я?» L145][docA145] | Членство и позиция независимы | IMPLEMENTED | Участник задаётся нитью, move группы не переписывает адреса участников | [commands.ts 205–213][coder205-213]<br>[space.ts 21–49][codep21-49] | Сохранить | Отряд на обзоре, герой в другом месте |
| **E40**<br>[E §3 L40][docE40]<br>[A §Один ответ на «Где я?» L147][docA147]<br>[Y §Операция и адрес L15][docY15] | Снятие и приватность проекции | IMPLEMENTED | visible=false гасит public, адрес остаётся. Смена зоны сбрасывает публичность | [space.ts 38–61][codep38-61]<br>[Map.tsx 345–379][codem345-379] | Сохранить | Скрыть и перенести, затем явно разрешить показ |
| **E40a**<br>[E §3 L40][docE40]<br>[R §Первая встреча L27][docR27] | Быстрая правка HP | IMPLEMENTED | Карта и Свойства используют Health над узлом | [Map.tsx 340–348][codem340-348]<br>[Sheet.tsx 37–53][codes37-53]<br>M7 | Сохранить | Изменение отражено в листе после запуска |
| **E41**<br>[E §3 L41][docE41]<br>[P §8 L86][docP86] | Поднять, передать, выбросить | IMPLEMENTED | Входящие located дают инвентарь, действия вызывают move | [Sheet.tsx 85–185][codes85-185]<br>[space.ts 21–51][codep21-51]<br>M5 | Сохранить | Поднять из зоны и вернуть на землю с тем же ID |
| **P74**<br>[P §7 L74][docP74]<br>[A §Состояние места L156][docA156] | Подготовленные варианты места | MISSING | Нет пакета планируемых изменений зоны | [model.ts 111–118][codeb111-118]<br>[space.ts 63–100][codep63-100] | Разделить план и явное применение | Пропуск нападения не меняет географию |
| **P76**<br>[P §7 L76][docP76]<br>[A §Состояние места L156][docA156] | Возврат в прежнюю зону | IMPLEMENTED | Выбор карты не пересоздаёт её содержимое | [Map.tsx 435–465][codem435-465]<br>[model.ts 44–61][codeb44-61]<br>M6 · M7 | Сохранить | Осмотр и маска остаются при смене рабочей карты |
| **P106**<br>[P §10 L106][docP106]<br>[E §4 L46][docE46] | Карточка с разными сторонами | IMPLEMENTED | Материал содержит общую и личную стороны, публикация требует текста | [Sheet.tsx 226–273][codes226-273]<br>[frame.ts 36–44][codef36-44]<br>M6 | Сохранить разделение | В показе только разрешённый текст и выбранный образ |
| **P106a**<br>[P §10 L106][docP106] | Шаблоны и оформление карточек | MISSING | Есть роли и одно изображение, нет переиспользуемого макета | [model.ts 38–45][codeb38-45]<br>[Sheet.tsx 226–274][codes226-274] | Уточнить контракт ресурса | Две карточки одного макета с разным текстом |
| **P106b**<br>[P §10 L106][docP106]<br>[E §Как уложиться в один про L65][docE65] | Экспорт карточки в PNG | MISSING | Доступен только текстовый буфер личной выдачи | [Sheet.tsx 226–274][codes226-274] | Рассматривать отдельной будущей командой | PNG содержит только выбранную сторону |
| **P138**<br>[P §14 L138][docP138] | Опциональная переносимость UI | MISSING | Данные рабочего места только в локальной базе | [storage.ts 50–56][coded50-56]<br>[storage.ts 104–116][coded104-116] | Экспортировать отдельно по выбору | Чужой пресет не применяется автоматически |

## Техническая база и регламент

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **G13**<br>[G §При реализации L13][docG13]<br>[T §Изоляция экспериментов L45–54][docT45-54]<br>[E §1 L15][docE15] | Изоляция варианта | IMPLEMENTED | astra-next входит в имя пакета и оба пути профиля, smoke использует временный корень | [package.json 8–9][codeF8-9]<br>[build.mjs 4–8][codeJ4-8]<br>[main.cjs 5–20][codex5-20]<br>[smoke.cjs 21–31][codej21-31] | Сохранить | userData и sessionData указывают на выделенный каталог |
| **G14**<br>[G §При реализации L14][docG14]<br>[A §1 L17][docA17] | Старт без наследия | IMPLEMENTED | Создание чистого мира, синтетический ввод | [model.ts 119–128][codeb119-128]<br>[Workspace.tsx 98–116][codew98-116]<br>[smoke.cjs 31–39][codej31-39] | Сохранить | В чистом профиле нет предзаполненной кампании |
| **T9**<br>[T §Инструменты L9–21][docT9-21]<br>[R §Запуск L9–19][docR9-19] | Заявленный набор инструментов | IMPLEMENTED | Сборка и выполнение на закреплённых Node, npm, Electron, React, Immer, Zod и fflate | [package.json 9–41][codeF9-41]<br>[build.mjs 10–32][codeJ10-32] | Сохранить lock | Типы, сборка и smoke проходят |
| **T25**<br>[T §Что куда попадает L25–27][docT25-27]<br>[G §При реализации L17][docG17] | Изолированный dist, лицензия и уведомления | IMPLEMENTED | Сборщик пересоздаёт dist/app, копирует лицензию и уведомления | [build.mjs 10–55][codeJ10-55]<br>[package.json 3–8][codeF3-8] | Не менять упаковку при аудите | В сборке нет данных учебного профиля |
| **T31**<br>[T §Граница Electron L31–33][docT31-33] | Стандартные границы Electron | IMPLEMENTED | sandbox и contextIsolation включены, nodeIntegration выключен. Один about:blank | [main.cjs 22–51][codex22-51]<br>[main.cjs 120–154][codex120-154]<br>[preload.cjs 1–23][codek1-23] | Сохранить | Второй показ переиспользует дочернее окно |
| **T31a**<br>[T §Граница Electron L31–33][docT31-33]<br>[R §Первая встреча L31][docR31] | Управление дисплеями | UNVERIFIED<br>D21 | Перенос и fullscreen предусмотрены, физические мониторы не проверены | [main.cjs 53–96][codex53-96]<br>[Output.tsx 174–206][codeo174-206] | Проверить на Windows и двух экранах | Отключение целевого экрана прекращает показ |
| **T34**<br>[T §Граница Electron L34][docT34]<br>[A §9 L266][docA266] | Запись перед штатным выходом | IMPLEMENTED | Мост вызывает save и ожидает ответ | [main.cjs 98–119][codex98-119]<br>[preload.cjs 1–13][codek1-13]<br>[store.ts 287–296][codea287-296] | Сохранить, отдельно исправить неучтённые черновики | Закрыть сразу после правки обычного поля и открыть вновь |
| **T35**<br>[T §Граница Electron L35][docT35]<br>[T §Утилиты без модели мира L39][docT39] | Файловый адаптер и проверка архива | IMPLEMENTED | Используется Worker распаковки с проверками записей, File и Blob | [storage.ts 104–140][coded104-140]<br>[archive.ts 1–65][codeU1-65]<br>[extract.ts 1–17][codeV1-17]<br>M8 | Сохранить структурную проверку вместе с доменной | Сломанный ZIP оставляет проект доступным |
| **T41**<br>[T §Утилиты без модели мира L41][docT41] | Диагностика без содержимого проекта | TECH_DEBT<br>D19 | Буфер предусмотрен, рабочие ошибки идут в уведомления без вызова log | [diagnostics.ts 1–47][codeH1-47]<br>[store.ts 56–67][codea56-67] | Решить границу минимальной диагностики | Сбой можно опознать по коду без личного текста |
| **T60**<br>[T §Проверка и упаковка L60][docT60]<br>[R §Разработка L40–41][docR40-41]<br>[G §Перед передачей L21][docG21] | Типы, сборка, тест ядра и запуск | IMPLEMENTED | Команды прошли на проверенной ревизии | [package.json 10–15][codeF10-15]<br>[world.cjs 35–105][codei35-105]<br>[smoke.cjs 31–52][codej31-52] | Оставить как нижний порог | Независимо проверять UX и целостность |
| **T61**<br>[T §Проверка и упаковка L61][docT61]<br>[R §Разработка L42][docR42]<br>[G §Перед передачей L23][docG23] | Навигация документации | PARTIAL<br>D22 | Тест проверяет локальные Markdown-адреса, внешние ссылки на ревизии пропускает | [docs.cjs 1–22][codeW1-22] | Дополнительно сверять пути и диапазоны по Git | Все цели и границы строк в матрице существуют |
| **T62**<br>[T §Проверка и упаковка L62–64][docT62-64]<br>[R §Разработка L43][docR43] | Сборка Windows и portable | UNVERIFIED<br>D21 | Команда есть, Windows, установщик и артефакты CI отдельно не проверялись | [package.json 15–16][codeF15-16] | Не делать вывода о работоспособности пакета | На целевой системе проверить профиль и возврат |

## Маршрут и границы прежней приёмки

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **L7**<br>[L §1 L7–19][docL7-19]<br>[D §Dev Notes · первая контр L5][docD5]<br>[D §Как добавлять действие L17][docD17]<br>[D §Короткий прогон этой вер L21–27][docD21-27]<br>[E §Первый эксперимент · зад L3][docE3] | Первая контрольная точка | PARTIAL<br>D22 | Базовый маршрут достижим, прежние проверки не охватывают проблемные переходы | [smoke.cjs 31–52][codej31-52]<br>[world.cjs 35–103][codei35-103]<br>M1 · M7 · M8 | Приостановить продолжение | Ревью после устранения блокеров и повторения отрицательных проб |
| **E7**<br>[E §Главная проверка L7][docE7]<br>[E §Как уложиться в один про L58][docE58]<br>[E §Контрольный прогон «Вере L73][docE73]<br>[P §15 L142][docP142]<br>[R §Первая встреча L23][docR23] | Свидетель в двух ветвях | IMPLEMENTED | Ввод и лист проверены в smoke, снятие ветви при двух ссылках в M3 | [smoke.cjs 31–47][codej31-47]<br>[Graph.tsx 51–96][codeg51-96]<br>M3 | Сохранить обе проверки | После удаления папки остаются цель и другая ссылка |
| **E59**<br>[E §Как уложиться в один про L59][docE59]<br>[E §Контрольный прогон «Вере L74][docE74]<br>[R §Первая встреча L24–25][docR24-25] | Токен → два упоминания → лист | PARTIAL<br>D26 | Два чипа и одна нить подтверждены. Назначение роли неоднозначно при плане | [Note.tsx 97–125][coden97-125]<br>[Sheet.tsx 292–299][codes292-299]<br>M3 | Проверять роль и обе стороны связи | Свидетель находит именно нужный разговор |
| **E75**<br>[E §Контрольный прогон «Вере L75][docE75] | Остров из трёх объектов | IMPLEMENTED | Ровно два адреса, новая запись в дереве не меняет компоненту | [queries.ts 56–78][codeq56-78]<br>M1 | Сохранить проверку | До и после 3 узла, 2 нити |
| **E60**<br>[E §Как уложиться в один про L60][docE60]<br>[E §Контрольный прогон «Вере L76][docE76]<br>[R §Первая встреча L26][docR26]<br>[D §Dev Notes · первая контр L11][docD11] | Разделённая партия и сторонний отряд | IMPLEMENTED | Найдена и отмечена точка на Башне, Шхуна перенесена на Пирс, подпись обновилась без выдачи закрытых данных | [Map.tsx 62–68][codem62-68]<br>[store.ts 219–225][codea219-225]<br>M4 · M6 · M10 | Сохранить маршрут с обзорной меткой | Название отряда обновляется, чужой кадр прежний |
| **E77**<br>[E §Контрольный прогон «Вере L77][docE77]<br>[P §15 L144][docP144]<br>[R §Первая встреча L27][docR27] | Возврат, передача, осмотр, разговор | PARTIAL<br>D21 | Подтверждены передача, один осмотр, возврат на карту с туманом и разговор в отдельных опытах | [space.ts 103–123][codep103-123]<br>[commands.ts 285–292][coder285-292]<br>M5 · M7 · M10 | Пройти непрерывный маршрут | Старый владелец в истории, один осмотр и неизменная маска |
| **E78**<br>[E §Контрольный прогон «Вере L78][docE78]<br>[R §Первая встреча L28][docR28] | Разделение, личная и общая выдача | PARTIAL<br>D15 | Переход и общий показ проверены в окнах. Личная выдача не доказана, знак прохода ложный | [space.ts 139–154][codep139-154]<br>[frame.ts 36–70][codef36-70]<br>M1 · M6 · M10 | Повторить в оконной среде | Статусы корректны, выдана только выбранная сторона |
| **E79**<br>[E §Контрольный прогон «Вере L79][docE79]<br>[R §Первая встреча L29][docR29] | Неполный пакет после закрытия | IMPLEMENTED | После ручного слепка правка HP пережила перезапуск | [history.ts 45–56][codeh45-56]<br>[storage.ts 73–92][coded73-92]<br>M7 | Сохранить | Сессия №2, HP 8, показ скрыт |
| **E80**<br>[E §Контрольный прогон «Вере L80][docE80]<br>[R §Первая встреча L29][docR29] | Отмена, следующая игра, удаление композиции и копия | IMPLEMENTED | №3 выдан, материалы, путь вещи и три изображения пережили перенос, HP независимы | [commands.ts 247–283][coder247-283]<br>[storage.ts 104–140][coded104-140]<br>M7 · M8 | Сохранить | В оригинале 8, в копии 7 |
| **E61**<br>[E §Как уложиться в один про L61][docE61]<br>[E §Контрольный прогон «Вере L82][docE82]<br>[G §При реализации L16][docG16] | Длительный ввод, задержка и отмена | UNVERIFIED<br>D21 | Короткое письмо и перенос работают, IME, Esc при нативном переносе и темп партии не измерены | [Note.tsx 58–98][coden58-98]<br>[Map.tsx 85–103][codem85-103]<br>M3 · M4 · M5 | Проверить несколько окон и длинный ввод | Нет потери курсора и записи после отмены |
| **E82**<br>[E §Контрольный прогон «Вере L82][docE82]<br>[A §Компоновка и жесты L186][docA186] | Esc и полноэкранный режим | PARTIAL<br>D08 | Electron перехватывает Esc для выхода из fullscreen, в обычном режиме reset у всех Board | [Map.tsx 90–103][codem90-103]<br>[main.cjs 30–42][codex30-42] | Уточнить маршрутизацию | Один Esc отменяет только локальный жест или верхний диалог |
| **E18**<br>[E §1 L18][docE18]<br>[R §Первая встреча L31][docR31] | Состояние записи и быстрый показ на ноутбуке | PARTIAL<br>D09 | Шапка и footer видны, модальный ввод перекрывает горячие действия мышью | [Workspace.tsx 303–377][codew303-377]<br>M2 · M4 | Оставить показ достижимым | Погасить показ во время подготовки фона без выхода из задачи |
| **A286**<br>[A §10 L286][docA286]<br>[P §15 L146][docP146]<br>[E §За пределами прохода L88][docE88]<br>[D §Что оценить перед продол L31][docD31] | Практическая ценность на полной игре | UNVERIFIED<br>D21 | Автоматизированный связанный мир не измеряет работу ведущего за целый вечер | [smoke.cjs 31–49][codej31-49]<br>M3 · M5 · M7 | Повторить очно после корректировок | Мастер находит объект и объясняет путь без внешней таблицы |

## Дополнительные сквозные контракты

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **A13**<br>[A §1 L13–15][docA13-15]<br>[A §8 L239][docA239]<br>[E §4 L49][docE49] | Фильтры истории и возврат к актуальному | IMPLEMENTED | Фильтр по цели и сессии совместим с диапазоном, актуальный переход явно подписан | [Time.tsx 273–309][codet273-309] | Сохранить | Найти передачу по обоим владельцам и перейти к живому листу |
| **P36**<br>[P §3 L36][docP36]<br>[A §Разделить три вида внима L177][docA177] | Щелчок в Дереве не открывает новое окно | IMPLEMENTED | NodeButton меняет только выбор и недавние | [Graph.tsx 54–64][codeg54-64]<br>[store.ts 128–134][codea128-134] | Сохранить | При закрытых Свойствах щелчок не меняет типы областей |
| **P38**<br>[P §3 L38][docP38]<br>[E §2 L25][docE25] | Архив по явному запросу | IMPLEMENTED | Browse исключает архивные узлы до включения кнопки | [elements.tsx 430–479][codee430-479]<br>M3 | Сохранить | Архивная цель находится с фильтром и сохраняет ID |
| **A190a**<br>[A §Показ и личные сведения L190][docA190]<br>[Z §Показ и Пульт L17][docZ17] | Открыть пустой экран | IMPLEMENTED | openPlayer сбрасывает source при первом открытии | [Output.tsx 240–271][codeo240-271]<br>[store.ts 197–214][codea197-214] | Сохранить | Окно без источника чёрное |
| **A194a**<br>[A §Показ и личные сведения L194][docA194] | Позднее изображение не возобновляет показ | UNVERIFIED<br>D15 | Проверяется ключ проекта, нет номера запроса показа. Гонка не воспроизводилась | [store.ts 179–193][codea179-193]<br>[store.ts 219–243][codea219-243] | Проверить задержкой декодирования | После скрытия старое завершение не возвращает изображение |
| **P104**<br>[P §10 L104][docP104]<br>[A §Показ и личные сведения L196][docA196] | Разделение личной пробы и игрового звука | MISSING | Аудиоканалов в коде нет | [Time.tsx 389–443][codet389-443] | Утвердить маршрутизацию при разработке аудио | Проба недоступна игрокам, чтение истории без побочных эффектов |
| **P104a**<br>[P §10 L104][docP104]<br>[A §Показ и личные сведения L196][docA196] | Индикация уровней сигнала | MISSING | Нет измерения каналов | [Time.tsx 389–443][codet389-443] | Проектировать отдельно от регулятора | При отсутствии сигнала измеритель на нуле при поднятом регуляторе |
| **P130**<br>[P §13 L130][docP130]<br>[A §7 L223][docA223] | † Цвет дополнен текстом и значком | PARTIAL<br>D08 | Одинаковый карандаш с разными подписями для двух природ | [Workspace.tsx 320–334][codew320-334]<br>[Time.tsx 257–269][codet257-269] | Выбрать язык вместе с владельцем | Все утверждённые состояния понятны без цвета |
| **P76a**<br>[P §7 L76][docP76]<br>[A §Состояние места L153][docA153] | Быстрая выдача из находки | PARTIAL<br>D10 | Ссылка выбирает узел, требуется открытый лист для показа | [MapDialogs.tsx 33–55][codev33-55]<br>[Sheet.tsx 334–341][codes334-341] | Команда на ссылке с проверкой проекции | Прочитать подсказку и выдать только разрешённую сторону |
| **A248**<br>[A §8 L248][docA248]<br>[L §4 L31][docL31] | Сравнение и интервал истории | MISSING<br>D03 | Доступен один диапазон слепка без сравнения и произвольного интервала | [Time.tsx 290–353][codet290-353] | После чтения версий дать выбор двух точек | По одной вещи видны изменения между любыми двумя встречами |
| **A272c**<br>[A §9 L272][docA272]<br>[Y §Хранилище и перенос L21][docY21] | Отказ до смены доступного проекта | IMPLEMENTED | Нечитаемые данные отвергнуты без переключения и новой копии | [storage.ts 117–140][coded117-140]<br>[store.ts 227–249][codea227-249]<br>M8 | Сохранить последовательность | Текущий проект и число экземпляров прежние |
| **P126**<br>[P §13 L126][docP126]<br>[A §8 L237][docA237] | Служебные правки не должны подменять намерение | PARTIAL<br>D03 | Из игры можно удалить композицию как plan. Создание содержимого зависит от маршрута | [commands.ts 63–92][coder63-92]<br>[commands.ts 247–261][coder247-261]<br>M7 · M10 | Установить границу между подготовкой представления и фактом мира | Отдельное событие создания имеет одну природу, показ не создаёт факт |
| **P12a**<br>[P §1 L12][docP12]<br>[L §2 L23][docL23] | Много групп и кампаний в одном мире | UNVERIFIED<br>D21 | Схема допускает несколько узлов кампании. Многолетняя партия и смена составов не проверены | [model.ts 102–118][codeb102-118]<br>[commands.ts 262–281][coder262-281] | Провести две встречи разных групп в одном месте | Состояние общих вещей не приходится сводить вручную |
| **P154**<br>[P §16 L154][docP154]<br>[E §За пределами прохода L86][docE86]<br>[D §Короткий прогон этой вер L27][docD27] | Граница экспериментальной оценки | IMPLEMENTED | Небольшой smoke и тесты команд соответствуют разрешённой глубине. Ветви, микшер и масштаб не принимались | [package.json 9–16][codeF9-16]<br>[smoke.cjs 1–59][codej1-59] | Не считать отложенные возможности завершёнными | Докладывать отдельно результат этапа и разрыв до видения |

[docP70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L70
[docA129]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L129
[docE36]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L36
[docZ7]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L7
[codeb44-62]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L44-L62
[codep63-87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L63-L87
[codeo9-35]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L9-L35
[codeo14-32]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L14-L32
[codeq99-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L99-L103
[docP72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L72
[docA131]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L131
[docZ11]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L11
[coder32-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L32-L51
[codeq124-146]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L124-L146
[docR26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L26
[codem102-130]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L102-L130
[codem139-151]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L139-L151
[docE37]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L37
[docZ15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L15
[codem55-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L55-L61
[codep88-102]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L88-L102
[codef15-34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L15-L34
[docA155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L155
[docP100]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L100
[codeo36-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L36-L45
[docA153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L153
[docZ9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L9
[codeb55-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L55-L61
[codep103-123]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L103-L123
[docE38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L38
[docA133]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L133
[codeb89-97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L89-L97
[codev94-145]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L94-L145
[codep124-137]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L124-L137
[codep139-154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L139-L154
[docP76]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L76
[codev155-188]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L155-L188
[codep145-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L145-L153
[docE39]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L39
[docA154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L154
[codem62-68]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L62-L68
[codem236-263]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L236-L263
[codev30-46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L30-L46
[docA145]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L145
[coder205-213]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L205-L213
[codep21-49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L49
[docE40]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L40
[docA147]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L147
[docY15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L15
[codep38-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L38-L61
[codem345-379]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L345-L379
[docR27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L27
[codem340-348]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L340-L348
[codes37-53]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L37-L53
[docE41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L41
[docP86]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L86
[codes85-185]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L85-L185
[codep21-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L51
[docP74]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L74
[docA156]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L156
[codeb111-118]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L111-L118
[codep63-100]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L63-L100
[codem435-465]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L435-L465
[codeb44-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L44-L61
[docP106]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L106
[docE46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L46
[codes226-273]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L226-L273
[codef36-44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L44
[codeb38-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L38-L45
[codes226-274]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L226-L274
[docE65]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L65
[docP138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L138
[coded50-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L50-L56
[coded104-116]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L104-L116
[docG13]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L13
[docT45-54]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L45-L54
[docE15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L15
[codeF8-9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L8-L9
[codeJ4-8]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/scripts/build.mjs#L4-L8
[codex5-20]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L5-L20
[codej21-31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L21-L31
[docG14]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L14
[docA17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L17
[codeb119-128]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L119-L128
[codew98-116]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L98-L116
[codej31-39]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L39
[docT9-21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L9-L21
[docR9-19]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L9-L19
[codeF9-41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L9-L41
[codeJ10-32]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/scripts/build.mjs#L10-L32
[docT25-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L25-L27
[docG17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L17
[codeJ10-55]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/scripts/build.mjs#L10-L55
[codeF3-8]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L3-L8
[docT31-33]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L31-L33
[codex22-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L22-L51
[codex120-154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L120-L154
[codek1-23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/preload.cjs#L1-L23
[docR31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L31
[codex53-96]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L53-L96
[codeo174-206]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L174-L206
[docT34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L34
[docA266]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L266
[codex98-119]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L98-L119
[codek1-13]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/preload.cjs#L1-L13
[codea287-296]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L287-L296
[docT35]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L35
[docT39]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L39
[coded104-140]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L104-L140
[codeU1-65]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/zip/archive.ts#L1-L65
[codeV1-17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/zip/extract.ts#L1-L17
[docT41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L41
[codeH1-47]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/diagnostics.ts#L1-L47
[codea56-67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L56-L67
[docT60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L60
[docR40-41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L40-L41
[docG21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L21
[codeF10-15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L10-L15
[codei35-105]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L35-L105
[codej31-52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L52
[docT61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L61
[docR42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L42
[docG23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L23
[codeW1-22]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/docs.cjs#L1-L22
[docT62-64]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/TECHNICAL_BASE.md#L62-L64
[docR43]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L43
[codeF15-16]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L15-L16
[docL7-19]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L7-L19
[docD5]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L5
[docD17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L17
[docD21-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L21-L27
[docE3]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L3
[codei35-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L35-L103
[docE7]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L7
[docE58]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L58
[docE73]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L73
[docP142]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L142
[docR23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L23
[codej31-47]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L47
[codeg51-96]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L51-L96
[docE59]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L59
[docE74]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L74
[docR24-25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L24-L25
[coden97-125]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L97-L125
[codes292-299]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L292-L299
[docE75]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L75
[codeq56-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L56-L78
[docE60]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L60
[docE76]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L76
[docD11]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L11
[codea219-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L219-L225
[docE77]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L77
[docP144]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L144
[coder285-292]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L285-L292
[docE78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L78
[docR28]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L28
[codef36-70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L70
[docE79]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L79
[docR29]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L29
[codeh45-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L45-L56
[coded73-92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L73-L92
[docE80]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L80
[coder247-283]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L247-L283
[docE61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L61
[docE82]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L82
[docG16]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L16
[coden58-98]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L58-L98
[codem85-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L85-L103
[docA186]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L186
[codem90-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L90-L103
[codex30-42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L30-L42
[docE18]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L18
[codew303-377]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L303-L377
[docA286]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L286
[docP146]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L146
[docE88]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L88
[docD31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L31
[codej31-49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L49
[docA13-15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L13-L15
[docA239]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L239
[docE49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L49
[codet273-309]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L273-L309
[docP36]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L36
[docA177]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L177
[codeg54-64]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L54-L64
[codea128-134]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L134
[docP38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L38
[docE25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L25
[codee430-479]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L430-L479
[docA190]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L190
[docZ17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L17
[codeo240-271]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L240-L271
[codea197-214]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L197-L214
[docA194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L194
[codea179-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L179-L193
[codea219-243]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L219-L243
[docP104]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L104
[docA196]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L196
[codet389-443]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L389-L443
[docP130]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L130
[docA223]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L223
[codew320-334]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L320-L334
[codet257-269]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L257-L269
[codev33-55]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L33-L55
[codes334-341]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L334-L341
[docA248]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L248
[docL31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L31
[codet290-353]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L290-L353
[docA272]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L272
[docY21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L21
[coded117-140]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L117-L140
[codea227-249]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L249
[docP126]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L126
[docA237]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L237
[coder63-92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L63-L92
[coder247-261]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L247-L261
[docP12]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L12
[docL23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L23
[codeb102-118]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L102-L118
[coder262-281]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L262-L281
[docP154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L154
[docE86]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L86
[docD27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L27
[codeF9-16]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/package.json#L9-L16
[codej1-59]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L1-L59
