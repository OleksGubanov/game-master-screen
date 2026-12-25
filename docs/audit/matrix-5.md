# 5. Время, история, Пульт и публичный кадр

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Хронология и линии истории

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O405**<br>[O §Хронология L405][docO405]<br>[B §4.11 L313][docB313]<br>[P §12 L118][docP118]<br>[A §8 L241][docA241]<br>[Z §Сессионник и Хронология L25][docZ25] | Слепок как пакет изменений | PARTIAL<br>D03 | Есть родитель, причина, диапазон. Нет вычисляемой итоговой дельты, природа и встреча только у операций | [history.ts 27–56][codeh27-56]<br>[Time.tsx 340–370][codet340-370]<br>M7 | Явная сводка пакета по изменённым ID | Промежуточные шаги доступны рядом с исходным и итоговым HP |
| **O406**<br>[O §Хронология L406][docO406]<br>[O §15 L453][docO453]<br>[B §4.11 L315][docB315]<br>[A §8 L248][docA248] | Ветви с общим предком | MISSING<br>D03 | Валидация требует предыдущий элемент массива | [history.ts 36–38][codeh36-38]<br>[history.ts 91–107][codeh91-107] | Разделить номер выдачи и указатель предка | Два допустимых потомка одной операции |
| **O407**<br>[O §Хронология L407][docO407] | Точка расхождения | MISSING | Фильтр диапазона не сравнивает линии | [history.ts 27–38][codeh27-38]<br>[Time.tsx 299–309][codet299-309] | Показать предка и различия | После развилки видна первая разница |
| **O408**<br>[O §Хронология L408][docO408]<br>[P §12 L122][docP122] | Активная версия | PARTIAL<br>D03 | Единственная голова без выбора линии | [history.ts 36–38][codeh36-38]<br>[storage.ts 57–72][coded57-72] | Явно хранить активную вершину | Переключение обновляет все виды одной ревизией |
| **O409**<br>[O §Хронология L409][docO409] | Отменённые направления развития | MISSING | Статус cancelled есть только у встречи | [history.ts 27–38][codeh27-38] | Хранить неактивные линии | Отказ от ветви не стирает её |
| **O410**<br>[O §Хронология L410][docO410]<br>[B §4.11 L317][docB317]<br>[A §8 L248][docA248]<br>[L §4 L31][docL31] | Чтение и восстановление прежнего состояния | MISSING | Фильтруются события, прошлый мир не собирается | [Time.tsx 290–384][codet290-384] | Ввести чтение без мутации | Открыть мир до передачи, настоящий адрес прежний |
| **O410a**<br>[O §Хронология L410][docO410]<br>[P §12 L122][docP122] | Продолжение прежней ветви | MISSING | execute дописывает только в конец | [history.ts 58–90][codeh58-90] | Явное ответвление и возобновление | Две линии продолжаются без взаимной перезаписи |
| **O454**<br>[O §15 L454][docO454]<br>[B §4.11 L318][docB318]<br>[A §8 L250][docA250] | Выборочный перенос значения | MISSING | Нет импорта изменений между версиями | [history.ts 14–27][codeh14-27] | Команда переноса результата с проверкой цели | Перенос HP=8 на узел с 5 даёт 8 |
| **O455**<br>[O §15 L455][docO455]<br>[A §8 L250][docA250] | Повтор операции с происхождением | MISSING<br>D03 | Патчи сохраняют значения, не намерение и origin | [history.ts 14–27][codeh14-27] | Хранить вид и аргументы. Проверять заново | Повтор урона 2 при HP=5 даёт 3, новый ID и origin |
| **O459**<br>[O §15 L459][docO459]<br>[B §4.11 L323][docB323] | Журнал действий не сводится к Undo | IMPLEMENTED | Неизменяемые записи, события без дельты и пакеты | [history.ts 58–90][codeh58-90]<br>M7 | Сохранить | Возврат меча не стирает предыдущую передачу |

## Время мира

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O416**<br>[O §Хроника мира L416][docO416]<br>[P §11 L110][docP110]<br>[A §8 L231][docA231] | События вымышленного мира | PARTIAL<br>D25 | Можно записать материал с ролью «Событие», отсутствует представление Хроники | [commands.ts 285–292][coder285-292]<br>[Time.tsx 158–182][codet158-182] | Различать событие мира и отметку стола | Флешбэк имеет обе независимые даты |
| **O417**<br>[O §Хроника мира L417][docO417] | Участники событий | PARTIAL<br>D25 | Обычные нити могут выразить роли без специальной выборки | [commands.ts 195–233][coder195-233] | Запрос участников события | Один герой найден в двух происшествиях |
| **O418**<br>[O §Хроника мира L418][docO418] | Причинность | PARTIAL<br>D25 | Свободная роль может назвать причину, нет навигации по причинности | [model.ts 79–97][codeb79-97] | Уточнить семантику нитей | Проследить причину и следствие без ручного поиска |
| **O419**<br>[O §Хроника мира L419][docO419] | Художественная ось | MISSING | Поле time относится к операции, оси мира нет | [model.ts 32–61][codeb32-61]<br>[history.ts 14–27][codeh14-27] | Ввести отдельную проекцию материалов | Поменять порядок сцен без изменения seq |
| **O420**<br>[O §Хроника мира L420][docO420]<br>[P §11 L110][docP110] | Относительные даты | PARTIAL | Можно описать текстом и чипом, нет отдельного запроса относительно события | [model.ts 22–32][codeb22-32]<br>[Note.tsx 136–167][coden136-167] | Поддержать ссылку на опорное событие без обязательного календаря | Изменить «20 лет до» на «18 лет до» при том же ID |
| **O421**<br>[O §Хроника мира L421][docO421] | Связанные материалы Хроники | PARTIAL | У материалов есть нити, общего просмотра события нет | [commands.ts 195–233][coder195-233]<br>[Time.tsx 174–181][codet174-181] | Связать художественный вид с палитрой | Из события открыть запись и свидетеля |
| **O434**<br>[O §Сессионник L434][docO434]<br>[A §8 L232–233][docA232-233]<br>[P §11 L112][docP112] | Различение трёх времён | PARTIAL<br>D25 | Порядок seq и номер встречи разделены. Третья ось только в свободном тексте | [history.ts 14–27][codeh14-27]<br>[commands.ts 262–282][coder262-282] | Сохранить разделение и добавить ось мира | Флешбэк в №3 не меняет номера и реальное время записи |

## Сессионник

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O427**<br>[O §Сессионник L427][docO427]<br>[A §8 L235][docA235] | Возрастающий номер во всём мире | TECH_DEBT<br>D25 | length+1 даёт №3 после отмены №2 только в линейном списке | [commands.ts 262–281][coder262-281]<br>M7 | Счётчик выдачи вне версии до ветвления | После ответвления перед №2 следующий номер всё равно №4 |
| **O428**<br>[O §Сессионник L428][docO428] | Состав встречи | MISSING | Session не содержит участников, «Сейчас» изменяемо и локально | [model.ts 102–109][codeb102-109]<br>[Time.tsx 106–145][codet106-145] | Хранить привязку состава к сессии | История двух групп не меняется от нового выбора |
| **O429**<br>[O §Сессионник L429][docO429]<br>[B §4.11 L312][docB312]<br>[E §4 L47][docE47]<br>[Z §Сессионник и Хронология L23][docZ23] | Старт, пауза, продолжение и завершение | IMPLEMENTED | Есть переходы, закрытие допустимо после паузы | [commands.ts 262–283][coder262-283]<br>[Time.tsx 33–105][codet33-105]<br>M7 | Сохранить | При продолжении сохраняется ID и номер |
| **O430**<br>[O §Сессионник L430][docO430]<br>[O §15 L457][docO457]<br>[B §4.11 L316][docB316]<br>[P §11 L112][docP112] | Отмена без отката | IMPLEMENTED | Меняется статус, HP 8 сохранено | [commands.ts 262–283][coder262-283]<br>[Time.tsx 78–102][codet78-102]<br>M7 | Сохранить | Следующая встреча №3, изменения №2 остались |
| **O431**<br>[O §Сессионник L431][docO431] | Журнал игровых действий сессии | PARTIAL<br>D25 | Только fact открытой встречи, за прошедшие доступны сводные строки | [Time.tsx 190–215][codet190-215]<br>M7 | Дать выбор встречи и её действий | Открывать разговор закрытой сессии по её номеру |
| **O432**<br>[O §Сессионник L432][docO432]<br>[A §8 L237][docA237] | Связанные изменения | PARTIAL<br>D25 | Фильтр по сессии есть в Хронологии, нет прямого перехода к нему | [Time.tsx 194–214][codet194-214]<br>[Time.tsx 299–317][codet299-317] | Связать инструменты через запрос | Из №2 видны переданные вещи и изменения HP |
| **E47**<br>[E §4 L47][docE47]<br>[Z §Сессионник и Хронология L25][docZ25] | Материал, разговор и явный факт | IMPLEMENTED | Запись вызывает add либо fact, факт может быть без правки | [Time.tsx 155–193][codet155-193]<br>[commands.ts 285–292][coder285-292]<br>M7 | Сохранить | Простое чтение не пишет событие |
| **A160**<br>[A §6 L160][docA160]<br>[X §Ввод L17][docX17]<br>[B §4.1 L88][docB88] | Локальный черновик переживает смену редактора | INCORRECT<br>D02 | Текст только в useState. После Ctrl+S и «Сохранено» смена типа стирает его | [Time.tsx 106–127][codet106-127]<br>[Time.tsx 156–168][codet156-168]<br>[store.ts 68–83][codea68-83]<br>M7 | Персистентный черновик по проекту и области, отдельный статус | Вернуть текст после смены и запуска без самопроизвольной записи факта |

## Жизненный цикл и классификация

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O440**<br>[O §15 L440–442][docO440-442]<br>[B §4.11 L325][docB325]<br>[P §13 L126][docP126]<br>[A §7 L223][docA223]<br>[A §10 L280][docA280] | Характер операции независим от окон | IMPLEMENTED | Изменяется nature, рабочие цели остаются | [Workspace.tsx 320–337][codew320-337]<br>[store.ts 158–163][codea158-163]<br>M7 | Сохранить | Переключение не меняет карты и не ставит встречу на паузу |
| **B309**<br>[B §4.11 L309][docB309]<br>[A §7 L219][docA219] | Планирование | PARTIAL<br>D04 | Метка plan работает, отдельного чернового цикла нет | [history.ts 58–86][codeh58-86]<br>[commands.ts 63–92][coder63-92] | Согласовать границу фиксации черновика | До фиксации можно отказаться без стирания игровых фактов |
| **B310**<br>[B §4.11 L310][docB310]<br>[A §7 L220][docA220] | Игра | PARTIAL<br>D04 | Есть play и fact, нет режима жизненных переходов физических объектов | [history.ts 58–86][codeh58-86]<br>[commands.ts 285–292][coder285-292] | Определить события жизненного цикла | Гибель меняет состояние с сохранением ID |
| **B311**<br>[B §4.11 L311][docB311]<br>[A §7 L221][docA221] | Переписывание истории | MISSING | Nature ограничен двумя значениями | [history.ts 7–9][codeh7-9] | После версионного чтения проектировать отдельное намерение | Проверить последствия до изменения выбранной линии |
| **O446**<br>[O §15 L446][docO446]<br>[A §3 L69][docA69]<br>[P §13 L128][docP128]<br>[B §4.11 L319][docB319] | Жизнь отдельно от архива | MISSING<br>D04 | Только archived и произвольные поля, нет life и защиты | [model.ts 22–32][codeb22-32] | Независимые признаки жизни и сохранности | Погибшего можно показать, защищённого одиночку нельзя очистить |
| **O447**<br>[O §15 L447][docO447] | Допустимость по состоянию | PARTIAL<br>D04 | Адреса, типы и циклы проверяются, правила жизни не участвуют | [commands.ts 96–122][coder96-122]<br>[space.ts 21–51][codep21-51] | Таблица доступности и повторная проверка в команде | Запрещённое действие над узлом не изменяет seq |
| **O448**<br>[O §15 L448][docO448]<br>[B §4.11 L314][docB314]<br>[A §8 L239][docA239]<br>[A §1 L15][docA15]<br>[Z §Сессионник и Хронология L27][docZ27] | Смысловой журнал | PARTIAL<br>D03 | Есть before/after и имена, но нет стабильного kind и различения исполнитель/цель. Ряд объектов свёрнут в «Запись» | [history.ts 14–26][codeh14-26]<br>[history.ts 58–90][codeh58-90]<br>[Time.tsx 217–284][codet217-284] | Хранить смысл и показывать предметные изменения | Понятно кто передал, кому и что без чтения патча |
| **O449**<br>[O §15 L449][docO449]<br>[E §4 L50][docE50]<br>[A §8 L244][docA244] | Ручной непустой слепок | IMPLEMENTED | Пустой пакет не фиксируется, ручной закрывает диапазон | [history.ts 45–56][codeh45-56]<br>[Time.tsx 356–382][codet356-382]<br>M7 | Сохранить | При неизменной природе возможны два непустых пакета |
| **O450**<br>[O §15 L450][docO450]<br>[P §12 L120][docP120]<br>[A §8 L243][docA243]<br>[E §4 L50][docE50] | Граница при смене состояния с изменениями | CONFLICT<br>D03 | При одной открытой операции переключатель оставил 7 слепков. База предписывает ждать следующей команды, формулировка владельца допускает немедленную фиксацию | [history.ts 65–70][codeh65-70]<br>[Workspace.tsx 320–332][codew320-332]<br>M7 | Согласовать момент, проверить оба случая | При выборе без действия заранее известна судьба пакета, пустых слепков нет |
| **A243**<br>[A §8 L243–245][docA243-245]<br>[P §12 L120][docP120] | Граница выполненных команд и встреч | IMPLEMENTED | Разная природа и boundary запечатывают прошлое, факт без дельты остаётся | [history.ts 58–89][codeh58-89]<br>[world.cjs 89–103][codei89-103] | Сохранить | play→plan при принятой операции делит диапазоны |
| **O451**<br>[O §15 L451][docO451] | История игрового объекта | PARTIAL<br>D03 | Имена сохранены, список последних шести зависит от полноты targets | [history.ts 71–89][codeh71-89]<br>[Sheet.tsx 293–298][codes293-298] | Полный индекс затронутых ID | По цели найдены все её изменения, включая удалённую связь |
| **O452**<br>[O §15 L452][docO452]<br>[P §13 L128][docP128]<br>[A §7 L225][docA225] | Удаление не уничтожает историю | PARTIAL<br>D04 | Полотно удалено из головы как plan, обратный патч есть. Его прошлую версию нельзя открыть | [commands.ts 247–259][coder247-259]<br>[history.ts 58–89][codeh58-89]<br>M7 | Развести снятие, архив и пересмотр | Старое Полотно читается до удаления, узлы по-прежнему доступны |
| **B320**<br>[B §4.11 L320][docB320] | Архивирование и возврат | IMPLEMENTED | Флаг обратим, архив фильтруется, скрыт в publicFrame | [commands.ts 96–122][coder96-122]<br>[elements.tsx 430–440][codee430-440]<br>[frame.ts 36–58][codef36-58]<br>M3 | Сохранить | Архивная Дозорная не попадёт в кадр |
| **B321**<br>[B §4.11 L321][docB321]<br>[A §3 L75][docA75]<br>[A §10 L281][docA281] | Временные состояния отношений | PARTIAL<br>D26 | Только planned или текущая, нет бывшей и отвергнутой | [model.ts 79–97][codeb79-97]<br>[Graph.tsx 137–152][codeg137-152] | Согласовать состояния отдельно от архивирования | Бывшее отношение видно в прошлом, исключено из текущего острова |
| **P114**<br>[P §11 L114][docP114]<br>[A §8 L237][docA237]<br>[E §4 L48][docE48] | Отличать фокус от факта | IMPLEMENTED | «Сейчас» — layout, явные отметки пишут факт | [store.ts 135–138][codea135-138]<br>[commands.ts 285–292][coder285-292]<br>[Time.tsx 182–193][codet182-193] | Сохранить | Открыть сцену без записи «Произошло» |

## Пульт

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **O465**<br>[O §16 L465][docO465]<br>[O §16 L469][docO469]<br>[P §10 L104][docP104] | Панели быстрого доступа | PARTIAL<br>D07 | Восемь настраиваемых ссылок в одном массиве рабочего места | [Time.tsx 389–443][codet389-443]<br>[layout.ts 27–52][codel27-52] | Выделить конфигурации панелей | Два Пульта могут показывать разные наборы |
| **O470**<br>[O §16 L470][docO470]<br>[E §4 L45][docE45]<br>[Z §Показ и Пульт L19][docZ19] | Хотбар | PARTIAL<br>D07 | Один фиксированный список, количество и раскладка не задаются | [Time.tsx 397–439][codet397-439] | Настраивать количество и ориентацию | Один горизонтальный ряд и отдельная колонка |
| **O471**<br>[O §16 L471][docO471] | Группы ячеек | MISSING | Есть только slots | [layout.ts 27–38][codel27-38] | Добавить группировку после решения об областях | Одна группа сворачивается независимо |
| **O472**<br>[O §16 L472][docO472] | Назначение переносом | IMPLEMENTED | Общий dropped передаёт ID в слот | [Time.tsx 397–415][codet397-415]<br>M6 | Сохранить | Выбранная карточка доступна для показа |
| **O473**<br>[O §16 L473][docO473] | Каталог действий | MISSING | Picker перечисляет сущности без команд | [Time.tsx 430–441][codet430-441] | Использовать реестр команд | Назначить действие с проверкой доступности |
| **O474**<br>[O §16 L474][docO474]<br>[A §Показ и личные сведения L196][docA196] | Аудиоканалы | MISSING | В Пульте нет источников звука | [Time.tsx 389–443][codet389-443] | Отдельный будущий адаптер | Проверить независимое управление разрешёнными локальными источниками |
| **O475**<br>[O §16 L475][docO475]<br>[P §10 L104][docP104] | Микшер | MISSING | Нет модели каналов и регуляторов | [Time.tsx 389–443][codet389-443] | После каналов определить маршруты | Уровень одного канала не меняет другой |
| **O476**<br>[O §16 L476][docO476] | Управление показом | PARTIAL<br>D15 | Из слота можно показать, скрытие в общей шапке | [Time.tsx 411–428][codet411-428]<br>[Output.tsx 225–235][codeo225-235]<br>M6 | Общие команды показа и гашения | Управление доступно из Пульта и шапки без расхождений |
| **O477**<br>[O §16 L477][docO477] | Компактный и расширенный виды | MISSING | Один вертикальный набор | [Time.tsx 397–441][codet397-441] | Компоновать виды через настройки экземпляра | Изменение плотности оставляет назначения |
| **O479**<br>[O §16 L479][docO479] | Без постоянной формы настроек | IMPLEMENTED | Заполненная ячейка содержит прямые действия | [Time.tsx 397–439][codet397-439]<br>M6 | Сохранить | Один щелчок показывает назначенную карточку |

## Разрешённый кадр

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **B333**<br>[B §4.12 L333][docB333]<br>[A §Показ и личные сведения L190][docA190]<br>[Z §Показ и Пульт L17][docZ17] | Независимость источника от выбора | IMPLEMENTED | source задаётся явно и не следует за выбранной картой | [store.ts 194–225][codea194-225]<br>[Output.tsx 207–226][codeo207-226]<br>M6 | Сохранить | Смена рабочей карты оставляет Пирс на экране |
| **B334**<br>[B §4.12 L334][docB334]<br>[E §4 L46][docE46] | Явно показать, сменить, погасить | IMPLEMENTED | Одна цель и одно окно, Ctrl+Shift+H работает | [Map.tsx 470–478][codem470-478]<br>[Output.tsx 224–243][codeo224-243]<br>M6 | Сохранить | От карты перейти к карточке и чёрному экрану |
| **B335**<br>[B §4.12 L335][docB335]<br>[Z §Показ и Пульт L15][docZ15] | Скрытые и архивные объекты | IMPLEMENTED | Проверяются public, visible, archived, обнаружение и показ прохода | [frame.ts 36–67][codef36-67]<br>M6 | Сохранить | HIDDEN_33 и архивная Дозорная отсутствуют |
| **B336**<br>[B §4.12 L336][docB336]<br>[E §3 L37][docE37] | Непрозрачная маска и пересечения | IMPLEMENTED | Клеточная маска, даже край фишки исключает её из кадра | [frame.ts 15–34][codef15-34]<br>[frame.ts 44–67][codef44-67]<br>M6 | Сохранить консервативное отсечение | При полном тумане нет фишек и проходов |
| **B337**<br>[B §4.12 L337][docB337] | Переключение рабочей карты | IMPLEMENTED | onChange меняет только area.map | [Map.tsx 449–477][codem449-477]<br>[store.ts 219–225][codea219-225]<br>M6 | Сохранить | Просмотр Колодца не заменяет показ Пирса |
| **B338**<br>[B §4.12 L338][docB338]<br>[A §Показ и личные сведения L192][docA192] | Исключить частный текст, подсказки и маркеры в опыте | IMPLEMENTED | В теле окна не встретились три контрольные строки, видна только общая сторона | [frame.ts 36–70][codef36-70]<br>[Output.tsx 123–172][codeo123-172]<br>M6 | Закрепить отрицательные проверки | Отдельно проверять DOM и кадр карты и карточки |
| **B338a**<br>[B §4.12 L338][docB338] | Безусловное отсутствие раскрытия данных | UNVERIFIED<br>D27 | Под маской полный фон, публичный title содержит имя. Portal не изолирует от всего документа мастера как отдельный клиент | [frame.ts 12–14][codef12-14]<br>[Output.tsx 86–95][codeo86-95]<br>[Output.tsx 207–224][codeo207-224] | Определить допустимые публичные имя и ресурс | Проверить нативное наведение, отзыв изображения и границу доступа |
| **B339**<br>[B §4.12 L339][docB339]<br>[A §Показ и личные сведения L194][docA194] | Погашенный перезапуск | IMPLEMENTED | После запуска одно окно без source | [store.ts 194–218][codea194-218]<br>[store.ts 227–247][codea227-247]<br>M7 | Сохранить | Активация встречи сама не открывает показ |
| **B340**<br>[B §4.12 L340][docB340] | Изменение линии при показе | UNVERIFIED<br>D15 | Проверка текущего source есть, ветвления нет | [store.ts 139–157][codea139-157]<br>[history.ts 36–38][codeh36-38] | До ветвей определить отзыв кадра при смене версии | Никакой кадр прежней ветви не появляется в новой |
| **B341**<br>[B §4.12 L341][docB341] | Публичный знак прохода | INCORRECT<br>D15 | Поле open теряется, Door по умолчанию рисует открытую дверь | [frame.ts 60–67][codef60-67]<br>[Output.tsx 46–61][codeo46-61]<br>[Output.tsx 136–145][codeo136-145]<br>M6 | Передать разрешённый статус либо нейтральный знак | Оба состояния двери различимы или одинаково нейтральны |
| **B343**<br>[B §4.12 L343][docB343] | Сохранность прежних гарантий | UNVERIFIED<br>D21 | Есть закрытие при сбое и удалении дисплея. Нет сравнимого физического прогона прежней версии | [main.cjs 82–95][codex82-95]<br>[main.cjs 137–154][codex137-154] | Сравнить гарантию за гарантией в том же окружении | Протокол отключения монитора и падения процесса на двух версиях |
| **A190**<br>[A §Показ и личные сведения L190][docA190] | Камера публичного представления | MISSING | Всегда полная зона | [Output.tsx 123–146][codeo123-146] | Согласовать отдельную камеру | Зум мастера и зум игроков независимы |
| **A194**<br>[A §Показ и личные сведения L194][docA194] | Потеря источника и смена мира | IMPLEMENTED | apply перепроверяет frame, switchTo закрывает окно | [store.ts 139–155][codea139-155]<br>[store.ts 215–246][codea215-246] | Сохранить принудительный отзыв | Архивировать показываемый источник и открыть другой мир |
| **E46**<br>[E §4 L46][docE46]<br>[Z §Показ и Пульт L17][docZ17] | Общий предпросмотр | IMPLEMENTED | И предпросмотр, и портал используют FrameView с тем же data | [Output.tsx 207–242][codeo207-242] | Сохранить | Сравнить один источник в двух размерах |
| **E46a**<br>[E §4 L46][docE46]<br>[Z §Показ и Пульт L19][docZ19] | Личное копирование | UNVERIFIED<br>D21 | Уведомление положительное, контрольный буфер в headless тоже не прочитан | [Sheet.tsx 251–275][codes251-275]<br>M6 | Перепроверить в оконной среде с фиктивным адресатом | Вставка даёт только личную строку, сеть не используется |

[docO405]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L405
[docB313]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L313
[docP118]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L118
[docA241]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L241
[docZ25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L25
[codeh27-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L27-L56
[codet340-370]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L340-L370
[docO406]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L406
[docO453]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L453
[docB315]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L315
[docA248]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L248
[codeh36-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L36-L38
[codeh91-107]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L91-L107
[docO407]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L407
[codeh27-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L27-L38
[codet299-309]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L299-L309
[docO408]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L408
[docP122]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L122
[coded57-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L72
[docO409]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L409
[docO410]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L410
[docB317]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L317
[docL31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PLAN.md#L31
[codet290-384]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L290-L384
[codeh58-90]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L58-L90
[docO454]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L454
[docB318]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L318
[docA250]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L250
[codeh14-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L14-L27
[docO455]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L455
[docO459]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L459
[docB323]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L323
[docO416]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L416
[docP110]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L110
[docA231]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L231
[coder285-292]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L285-L292
[codet158-182]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L158-L182
[docO417]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L417
[coder195-233]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L195-L233
[docO418]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L418
[codeb79-97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L79-L97
[docO419]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L419
[codeb32-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L32-L61
[docO420]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L420
[codeb22-32]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L22-L32
[coden136-167]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L136-L167
[docO421]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L421
[codet174-181]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L174-L181
[docO434]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L434
[docA232-233]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L232-L233
[docP112]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L112
[coder262-282]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L262-L282
[docO427]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L427
[docA235]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L235
[coder262-281]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L262-L281
[docO428]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L428
[codeb102-109]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L102-L109
[codet106-145]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L106-L145
[docO429]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L429
[docB312]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L312
[docE47]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L47
[docZ23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L23
[coder262-283]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L262-L283
[codet33-105]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L33-L105
[docO430]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L430
[docO457]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L457
[docB316]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L316
[codet78-102]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L78-L102
[docO431]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L431
[codet190-215]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L190-L215
[docO432]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L432
[docA237]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L237
[codet194-214]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L194-L214
[codet299-317]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L299-L317
[codet155-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L155-L193
[docA160]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L160
[docX17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L17
[docB88]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L88
[codet106-127]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L106-L127
[codet156-168]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L156-L168
[codea68-83]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L68-L83
[docO440-442]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L440-L442
[docB325]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L325
[docP126]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L126
[docA223]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L223
[docA280]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L280
[codew320-337]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L320-L337
[codea158-163]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L158-L163
[docB309]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L309
[docA219]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L219
[codeh58-86]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L58-L86
[coder63-92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L63-L92
[docB310]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L310
[docA220]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L220
[docB311]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L311
[docA221]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L221
[codeh7-9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L7-L9
[docO446]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L446
[docA69]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L69
[docP128]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L128
[docB319]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L319
[docO447]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L447
[coder96-122]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L96-L122
[codep21-51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L51
[docO448]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L448
[docB314]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L314
[docA239]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L239
[docA15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L15
[docZ27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L27
[codeh14-26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L14-L26
[codet217-284]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L217-L284
[docO449]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L449
[docE50]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L50
[docA244]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L244
[codeh45-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L45-L56
[codet356-382]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L356-L382
[docO450]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L450
[docP120]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L120
[docA243]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L243
[codeh65-70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L65-L70
[codew320-332]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L320-L332
[docA243-245]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L243-L245
[codeh58-89]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L58-L89
[codei89-103]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L89-L103
[docO451]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L451
[codeh71-89]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L71-L89
[codes293-298]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L293-L298
[docO452]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L452
[docA225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L225
[coder247-259]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L247-L259
[docB320]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L320
[codee430-440]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L430-L440
[codef36-58]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L58
[docB321]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L321
[docA75]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L75
[docA281]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L281
[codeg137-152]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L137-L152
[docP114]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L114
[docE48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L48
[codea135-138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L135-L138
[codet182-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L182-L193
[docO465]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L465
[docO469]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L469
[docP104]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L104
[codet389-443]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L389-L443
[codel27-52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L27-L52
[docO470]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L470
[docE45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L45
[docZ19]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L19
[codet397-439]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L397-L439
[docO471]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L471
[codel27-38]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L27-L38
[docO472]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L472
[codet397-415]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L397-L415
[docO473]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L473
[codet430-441]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L430-L441
[docO474]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L474
[docA196]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L196
[docO475]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L475
[docO476]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L476
[codet411-428]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L411-L428
[codeo225-235]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L225-L235
[docO477]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L477
[codet397-441]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L397-L441
[docO479]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_OWNER_ARCHITECTURE_FINDINGS.md#L479
[docB333]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L333
[docA190]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L190
[docZ17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L17
[codea194-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L194-L225
[codeo207-226]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L207-L226
[docB334]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L334
[docE46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L46
[codem470-478]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L470-L478
[codeo224-243]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L224-L243
[docB335]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L335
[docZ15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/table.md#L15
[codef36-67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L67
[docB336]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L336
[docE37]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L37
[codef15-34]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L15-L34
[codef44-67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L44-L67
[docB337]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L337
[codem449-477]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L449-L477
[codea219-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L219-L225
[docB338]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L338
[docA192]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L192
[codef36-70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L70
[codeo123-172]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L123-L172
[codef12-14]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L12-L14
[codeo86-95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L86-L95
[codeo207-224]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L207-L224
[docB339]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L339
[docA194]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L194
[codea194-218]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L194-L218
[codea227-247]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L247
[docB340]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L340
[codea139-157]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L157
[docB341]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L341
[codef60-67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L60-L67
[codeo46-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L46-L61
[codeo136-145]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L136-L145
[docB343]: https://github.com/OleksGubanov/game-master-screen/blob/322d7f7fbec66f75875097f047a70a87899a73dc/docs/GMS_NEXT_AUDIT_BRIEF.md#L343
[codex82-95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L82-L95
[codex137-154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L137-L154
[codeo123-146]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L123-L146
[codea139-155]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L155
[codea215-246]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L215-L246
[codeo207-242]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Output.tsx#L207-L242
[codes251-275]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L251-L275
