# 6. Контракты ядра, документов и хранения

Проверена `astra-next` в `experiment/next`, код [c873105a676793ea000607c29bbf2b8a4fd5d28c](https://github.com/OleksGubanov/game-master-screen/tree/c873105a676793ea000607c29bbf2b8a4fd5d28c). [Прогоны M1–M10](../GMS_NEXT_MANUAL_FINDINGS.md) · D — связанная причина в реестре долга. Код указан по строкам проверенной версии. Знак † обозначает предложение.

## Мир, правила и запросы

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **P10**<br>[P §1 L10–14][docP10-14]<br>[A §1 L17][docA17]<br>[E §1 L15][docE15] | Пустой локальный мир без сюжета | IMPLEMENTED | emptyWorld создаёт пустые коллекции, хозяин начинает с любого типа | [model.ts 111–128][codeb111-128]<br>[store.ts 251–271][codea251-271]<br>[smoke.cjs 31–44][codej31-44] | Оставить свободный старт | Первым создать вещь без кампании |
| **P12**<br>[P §1 L12][docP12]<br>[A §1 L17][docA17]<br>[Y §Узлы и нити L7][docY7] | Кампании и приключения в одном мире | IMPLEMENTED | Обычные узлы с ID, не независимые базы | [model.ts 32–61][codeb32-61]<br>M1 | Сохранить | Один свидетель доступен из двух приключений |
| **P18**<br>[P §2 L18][docP18]<br>[A §3 L53][docA53] | Стабильная идентичность | IMPLEMENTED | uuid задаётся при создании, имя не ключ | [model.ts 22–32][codeb22-32]<br>[model.ts 119–128][codeb119-128]<br>[commands.ts 21–29][coder21-29] | Сохранить | Одноимённые существа меняют HP независимо |
| **A53**<br>[A §3 L53][docA53]<br>[Y §Хранилище и перенос L19][docY19] | Область идентичности при переносе | PARTIAL<br>D17 | Мир и локальная копия различаются в хранилище, в MIME только ID | [storage.ts 104–140][coded104-140]<br>[store.ts 299–315][codea299-315]<br>M8 | До межпроектного переноса проверять область | Ссылка из другой копии не разрешается молча |
| **A21**<br>[A §2 L21][docA21]<br>[A §2 L41][docA41]<br>[A §2 L49][docA49] | Один пишущий рендерер, домен без UI | IMPLEMENTED | Типы и команды мира используют Zod и Immer без React или Electron | [history.ts 38–65][codeh38-65]<br>[store.ts 139–168][codea139-168] | Оставить | Команды исполняются в Node вне DOM |
| **A42**<br>[A §2 L42][docA42]<br>[D §Как добавлять действие L15–16][docD15-16] | Один владелец намерения | PARTIAL<br>D03 | run общий, но составные транзакции кодируются замыканиями в TSX | [history.ts 38–45][codeh38-45]<br>[Canvas.tsx 41–67][codec41-67]<br>[MapDialogs.tsx 175–186][codev175-186] | Перенести композицию в слой команд | Создание записи и переход проверяются без React |
| **A43**<br>[A §2 L43][docA43]<br>[A §3 L73][docA73] | Индекс инцидентности с обоих концов | TECH_DEBT<br>D16 | indexEdges строится для обхода, Свойства и другие окна снова фильтруют edges | [queries.ts 47–79][codeq47-79]<br>[Sheet.tsx 292–299][codes292-299] | Запросы на ревизию с индексом по ID | Входящие и исходящие выводятся из одной выборки |
| **A44**<br>[A §2 L44][docA44]<br>[A §Разделить три вида внима L176][docA176]<br>[P §6 L62][docP62]<br>[E §1 L17][docE17] | «Сейчас» с несколькими опорами | IMPLEMENTED | Явный массив ID отделён от выбора и адреса | [store.ts 128–138][codea128-138]<br>[Workspace.tsx 281–302][codew281-302]<br>M4 · M7 | Сохранить | Две зоны закреплены без перемещения группы |
| **A45**<br>[A §2 L45][docA45]<br>[A §2 L46][docA46] | Запись и показ разделены | IMPLEMENTED | Сохранённый проект не содержит source и player | [storage.ts 57–92][coded57-92]<br>[frame.ts 36–70][codef36-70]<br>M6 · M7 | Сохранить | Закрытие экрана не меняет журнал |
| **A47**<br>[A §2 L47][docA47] | Явные внешние эффекты | TECH_DEBT<br>D19 | Копирование через DOM в Sheet, загрузка в elements, окно в store | [Sheet.tsx 251–275][codes251-275]<br>[elements.tsx 241–255][codee241-255]<br>[store.ts 197–225][codea197-225] | У адаптеров явные результаты и очистка | Проверить отказ копирования без записи игрового факта |
| **A65**<br>[A §3 L65][docA65]<br>[P §8 L80][docP80]<br>[E §2 L30][docE30] | Технический тип, роли, теги, поля | IMPLEMENTED | Размеченное объединение, отдельные пары с ID и свободные строки | [model.ts 22–46][codeb22-46]<br>[Sheet.tsx 341–383][codes341-383] | Сохранить | Смена роли не меняет тип и ID |
| **A67**<br>[A §3 L67][docA67]<br>[P §4 L46][docP46] | Разговор и карточка как материалы | IMPLEMENTED | Текст, роли и нити принадлежат материалу | [commands.ts 285–292][coder285-292]<br>[model.ts 37–43][codeb37-43]<br>M7 | Сохранить | Три реплики не создают автоматически три узла |
| **A66**<br>[A §3 L66][docA66]<br>[P §8 L80][docP80] | Шаблоны листов и создание экземпляров | MISSING | Можно создавать вручную, нет шаблона | [model.ts 32–61][codeb32-61] | Согласовать шаблон после жизненного цикла | Два экземпляра с независимым HP |
| **A68**<br>[A §3 L68][docA68] | Порядок блоков и отдельные байты | IMPLEMENTED | Ссылки на ID, изображение в assets | [model.ts 41–62][codeb41-62]<br>[storage.ts 57–71][coded57-71]<br>M8 | Сохранить | Копия содержит три ресурса с прежними ключами |
| **A73**<br>[A §3 L73][docA73] | Несколько отношений между одной парой | IMPLEMENTED | Дубли одной роли запрещены, разные роли допустимы, взаимная проверяется в обе стороны | [commands.ts 195–230][coder195-230] | Оставить доменную поддержку | Создать две роли одной пары без встречной копии |
| **A75**<br>[A §3 L75][docA75]<br>[E §4 L48][docE48] | Минимум состояний нити | IMPLEMENTED | planned и mutual независимы от природы команды | [model.ts 79–87][codeb79-87]<br>[Graph.tsx 137–153][codeg137-153] | Сохранить | В режиме игры отметить план без появления в текущем острове |
| **A95**<br>[A §4 L95][docA95]<br>[X §Редакторы и рабочее мест L11][docX11] | Первая запись создаёт материал и ID вхождения | IMPLEMENTED | Создание при первом непустом value, затем фокус заметки | [Canvas.tsx 39–63][codec39-63]<br>[commands.ts 123–142][coder123-142]<br>[smoke.cjs 31–45][codej31-45] | Сохранить | Продолжение строки остаётся в том же материале |
| **A97**<br>[A §4 L97][docA97]<br>[E §2 L26][docE26] | Снятие и порядок блоков | IMPLEMENTED | Изменяется массив вхождений, не цели | [commands.ts 136–142][coder136-142]<br>[Canvas.tsx 187–201][codec187-201] | Сохранить | Снять одно из двух вхождений без потери текста |
| **A97a**<br>[A §4 L97][docA97] | Курсор, прокрутка, раскрытие у области | PARTIAL<br>D07 | В Layout есть только свёртки из этих трёх | [layout.ts 17–27][codel17-27]<br>[Canvas.tsx 125–151][codec125-151] | Сохранять позицию по ID блока | Возврат к той же строке после смены типа |
| **A119**<br>[A §Как писать из палитры L119][docA119]<br>[P §5 L52][docP52] | Палитра принимает узел с ролью | IMPLEMENTED | Drop передаёт ID, роль меняется полем | [Note.tsx 183–210][coden183-210]<br>[store.ts 299–315][codea299-315] | Сохранить доступность мышью | Вставить из палитры в строку без разметки |
| **A123**<br>[A §Как писать из палитры L123][docA123] | Переименование и старые подписи | IMPLEMENTED | label обновляет live-чипы, журнал использует захваченное имя | [Note.tsx 59–76][coden59-76]<br>[Time.tsx 272–286][codet272-286] | Сохранить различие | Переименовать после передачи и сравнить ссылку с записью |
| **A180**<br>[A §Разделить три вида внима L180][docA180]<br>[P §6 L62][docP62]<br>[R §Первая встреча L31][docR31] | Ранжирование и «Весь мир» при поиске | IMPLEMENTED | Префикс названия, «Сейчас», текущие соседи, недавние, остальное. all отключает приоритет | [queries.ts 79–95][codeq79-95]<br>[elements.tsx 391–435][codee391-435] | Сохранить и проверить порядок | Архив доступен независимо от ранжирования |
| **P64**<br>[P §6 L64][docP64] | Быстро найти адрес и историю | PARTIAL<br>D16 | Есть вычисляемый путь и 6 последних операций. Нет сквозной выдачи всех вхождений | [Sheet.tsx 292–299][codes292-299]<br>[queries.ts 23–36][codeq23-36] | Индексировать участников и представления | Из листа найти старую передачу и показ в сцене |

## Команды и запись

| ID и источник | Проверяемое требование | Статус | Наблюдение и причина | Код и опыт | Что изменить или сохранить | Критерий проверки |
|---|---|---|---|---|---|---|
| **A200**<br>[A §7 L200–206][docA200-206] | Прикладной результат и повторяемое намерение | ARCHITECTURE_DEVIATION<br>D03 | Command — функция, run возвращает true для изменения и пропуска. Нет ID результата | [history.ts 14–44][codeh14-44]<br>[store.ts 158–167][codea158-167] | Различить applied, unchanged, refused и код события | Вызывающий код знает, была ли запись |
| **A209**<br>[A §7 L209][docA209]<br>[A §7 L215][docA215] | Проверка ожидаемого исходного адреса | PARTIAL<br>D23 | Сравнивается только b. Новая клетка в той же зоне незаметна, общих запросов допустимости нет | [space.ts 21–35][codep21-35]<br>[Map.tsx 156–166][codem156-166]<br>[world.cjs 40–52][codei40-52] | Сопоставлять существенные поля и версию | Конфликт двух переносов с одной клетки выявлен до записи |
| **A210**<br>[A §7 L210][docA210]<br>[Y §Операция и адрес L13][docY13] | Отказ не меняет состояние | IMPLEMENTED | Исключение прерывает produceWithPatches, неуспешный переход целиком отброшен | [history.ts 58–66][codeh58-66]<br>[space.ts 139–154][codep139-154]<br>M1 | Сохранить | Второй неверный участник не перемещает первого |
| **A210a**<br>[A §7 L210][docA210] | Пустое действие без операции | PARTIAL<br>D03 | Равная метка пропущена. Новый прямоугольник добавляется даже поверх того же покрытия | [history.ts 59–66][codeh59-66]<br>[space.ts 88–102][codep88-102]<br>[commands.ts 124–139][coder124-139]<br>M7 | Определить семантику повторов по типу команды | Двойной осмотр даёт одну запись, явные факты обе |
| **A211**<br>[A §7 L211][docA211] | Применено и сохранено различимы | PARTIAL<br>D02 | Есть pending и ошибки, но локальный ввод Сессионника вне очереди | [store.ts 68–121][codea68-121]<br>[Workspace.tsx 346–363][codew346-363]<br>M7 | Расширить контракт подтверждения | При необработанном вводе нет безусловного «Сохранено» |
| **A212**<br>[A §7 L212][docA212] | Одна операция на жест | IMPLEMENTED | Призрак в local state, move при drop | [Map.tsx 213–230][codem213-230]<br>[Map.tsx 319–331][codem319-331]<br>M5 | Сохранить | Сдвиг большого токена даёт Δseq=1 |
| **A212a**<br>[A §7 L212][docA212]<br>[X §Ввод L17][docX17] | Группировка штатного ввода | IMPLEMENTED | stage до 550 мс, flush при blur и save | [Note.tsx 79–97][coden79-97]<br>[elements.tsx 213–233][codee213-233]<br>[store.ts 67–85][codea67-85] | Сохранить для текстовых полей | Одно короткое редактирование даёт одну операцию |
| **A213**<br>[A §7 L213][docA213] | Обзор и показ вне журнала | IMPLEMENTED | select, area, show и hide не вызывают execute для самого просмотра | [store.ts 121–138][codea121-138]<br>[store.ts 194–225][codea194-225]<br>[Time.tsx 182–193][codet182-193] | Сохранить | После стабилизации ввода зум и показ не меняют seq |
| **A215**<br>[A §7 L215][docA215]<br>[Y §Операция и адрес L15][docY15]<br>[D §Dev Notes · первая контр L9][docD9] | Старый и новый владелец в записи | IMPLEMENTED | ids содержит оба маршрута, label фиксирует их имена | [space.ts 22–49][codep22-49]<br>[history.ts 71–87][codeh71-87]<br>[world.cjs 43–54][codei43-54] | Сохранить | Оба владельца находят передачу после переименования |
| **A219**<br>[A §7 L219–223][docA219-223]<br>[G §При реализации L15][docG15] | Одинаковое намерение из разных точек | INCORRECT<br>D03 | В игре «Предмет» дал plan. «Все типы» сначала создали предмет как play, затем добавили блок как plan | [Canvas.tsx 60–65][codec60-65]<br>[Canvas.tsx 213–221][codec213-221]<br>[commands.ts 87–91][coder87-91]<br>M10 | Отделить создание от показа по единому правилу | Один и тот же предмет в игре имеет одинаковую классификацию по обоим путям |
| **A225**<br>[A §7 L225][docA225] | Никакой автоочистки одиночек | IMPLEMENTED | Потеря ссылки не запускает удаление целевых узлов | [commands.ts 234–259][coder234-259]<br>[queries.ts 56–78][codeq56-78] | Сохранить | После разрыва виден изолят |
| **A232**<br>[A §8 L232][docA232] | Порядок техники не зависит от часов | IMPLEMENTED | seq от предыдущей операции, отдельно Date.now | [history.ts 65–82][codeh65-82]<br>[history.ts 91–105][codeh91-105] | Сохранить | Сдвиг системных часов не переупорядочит журнал |
| **A239**<br>[A §8 L239][docA239] | Полнота затронутых участников | PARTIAL<br>D03 | При удалении Полотна передаётся только его ID, хотя меняются связанные заметки и другие блоки | [history.ts 71–85][codeh71-85]<br>[commands.ts 234–259][coder234-259] | Выводить участников из команды и сверять с патчами | Фильтр затронутой заметки показывает такую правку |
| **A246**<br>[A §8 L246][docA246]<br>[E §4 L51][docE51] | Незакрытая серия переживает запуск | IMPLEMENTED | firstOpen следует из последней границы, seq=77 при last=74 | [history.ts 45–56][codeh45-56]<br>[storage.ts 57–90][coded57-90]<br>M7 | Сохранить | Без нового слепка возвращается HP 8 |
| **A254**<br>[A §9 L254–259][docA254-259]<br>[Y §Хранилище и перенос L19][docY19] | Изолированная запись проекта | IMPLEMENTED | Ключ экземпляра, транзакция current/log/assets/catalog, seq и shots в голове | [storage.ts 20–25][coded20-25]<br>[storage.ts 57–72][coded57-72]<br>M8 | Сохранить | Независимая копия и собственный журнал |
| **A260**<br>[A §9 L260][docA260] | Байты ресурсов отдельно | IMPLEMENTED | Добавляются новые ключи, экспорт включает имеющиеся ресурсы | [storage.ts 65–72][coded65-72]<br>[storage.ts 104–116][coded104-116]<br>M8 | Сохранить доступ истории | Смена фона не удаляет прежние байты |
| **A261**<br>[A §9 L261][docA261] | Последний проект, рабочее место и устройства | PARTIAL<br>D20 | last и layout в отдельной базе, preferred монитора в памяти | [storage.ts 50–56][coded50-56]<br>[main.cjs 49–78][codex49-78] | Согласовать настройки устройства и безопасный возврат | Вернуть предпочтение без автопоказа |
| **A262**<br>[A §9 L262][docA262] | Временные данные только в памяти | IMPLEMENTED | Жесты, player и URL не в Book | [store.ts 139–154][codea139-154]<br>[store.ts 227–247][codea227-247]<br>[Map.tsx 70–84][codem70-84] | Сохранить | ZIP без дескрипторов окон и URL |
| **A264**<br>[A §9 L264][docA264] | Последовательная очередь | IMPLEMENTED | drain ждёт запись и повторяет для новой ревизии, предыдущий лог не пишется снова | [store.ts 84–114][codea84-114]<br>[storage.ts 57–71][coded57-71] | Сохранить | Две быстрые правки дают две позиции без дубликатов |
| **A266**<br>[A §9 L266][docA266] | Сбой записи и безопасный выход | UNVERIFIED<br>D21 | В коде раздельные ошибки и повтор, отказ носителя не моделировался | [store.ts 84–114][codea84-114]<br>[Workspace.tsx 346–365][codew346-365]<br>[main.cjs 101–118][codex101-118] | Проверить прерыванием транзакций на тестовой копии | Повтор сохраняет последние изменения, отказ не закрывает без решения |
| **A268**<br>[A §9 L268][docA268]<br>[P §14 L134][docP134] | Восстановление после аварии | UNVERIFIED<br>D21 | Обычный перезапуск подтверждён, внезапное завершение не проверялось | [store.ts 287–298][codea287-298]<br>[layout.ts 54–74][codel54-74]<br>M7 | Повторить после принудительной остановки временного профиля | Последняя подтверждённая ревизия и активный номер на месте |
| **A268a**<br>[A §9 L268][docA268] | Отсутствующие цели | IMPLEMENTED | reconcile убирает пропавшие выбор, цели и ячейки | [layout.ts 54–74][codel54-74]<br>[store.ts 139–157][codea139-157] | Сохранить | Удаление композиции не восстанавливает ссылку на неё в окне |
| **A270**<br>[A §9 L270][docA270]<br>[E §4 L52][docE52]<br>[Y §Хранилище и перенос L21][docY21] | Переносимый ZIP без раскладки | IMPLEMENTED | manifest v1, world, history, assets из одного project | [storage.ts 104–116][coded104-116]<br>[store.ts 273–286][codea273-286]<br>M8 | Сохранить | Байты, история и ID совпадают, раскладка начальная |
| **A272**<br>[A §9 L272][docA272] | Проверка структуры мира до переключения | IMPLEMENTED | Версия, ID узлов, концы, адреса, дерево, изображения проверяются | [storage.ts 117–139][coded117-139]<br>[queries.ts 104–167][codeq104-167]<br>M8 | Сохранить | Невалидные байты не создают копию |
| **A272a**<br>[A §9 L272][docA272]<br>[A §9 L259][docA259] | Идентичность операций | INCORRECT<br>D01 | Два одинаковых ID с согласованным prev успешно импортированы | [history.ts 91–106][codeh91-106]<br>[storage.ts 117–129][coded117-129]<br>M8 | Проверять уникальность ID и ссылочную целостность всех записей | Отклонить mismatch до записи копии |
| **A259**<br>[A §9 L259][docA259]<br>[A §9 L272][docA272] | Голова согласована с историей | INCORRECT<br>D01 | Сравнивается лишь manifest.world и число операций, принята голова HP 70 при финале 9 | [storage.ts 121–126][coded121-126]<br>[history.ts 91–107][codeh91-107]<br>M8 | Сверять восстановленную версию с текущим состоянием | Отклонить wrongHead, обычный ZIP принимается |
| **A272b**<br>[A §9 L272][docA272]<br>[E §4 L52][docE52]<br>[A §10 L283][docA283] | Импорт создаёт отдельный экземпляр | IMPLEMENTED | switchTo пишет fresh, успешная копия получила 7 HP при 8 в исходном | [store.ts 227–272][codea227-272]<br>M8 | Сохранить | Редактирование копии не меняет оригинал |
| **A274**<br>[A §9 L274][docA274]<br>[Y §Хранилище и перенос L23][docY23] | Потребление памяти изображений | TECH_DEBT<br>D17 | Все Blob запрошены сразу, все URL удерживаются до смены проекта | [storage.ts 73–91][coded73-91]<br>[store.ts 227–246][codea227-246] | Кеш активных ресурсов по потребителям | За пределами видимых ресурсов нет роста активных URL |
| **A274a**<br>[A §9 L274][docA274] | Подписка на нужную выборку | TECH_DEBT<br>D16 | useSyncExternalStore возвращает весь state | [store.ts 41–55][codea41-55]<br>[Graph.tsx 154–193][codeg154-193]<br>[elements.tsx 391–401][codee391-401]<br>M9 | Селекторы по ревизии и цели | Ввод справа не пересчитывает острова слева |
| **P136**<br>[P §14 L136][docP136] | Переносимость материалов | PARTIAL<br>D17 | ZIP доступен, прямого открытия папки нет, файлы названы ID | [storage.ts 104–140][coded104-140] | Описать извлечение по манифесту, решить о папке отдельно | Текст и изображения читаются вне приложения без подбора ID |

[docP10-14]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L10-L14
[docA17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L17
[docE15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L15
[codeb111-128]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L111-L128
[codea251-271]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L251-L271
[codej31-44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L44
[docP12]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L12
[docY7]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L7
[codeb32-61]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L32-L61
[docP18]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L18
[docA53]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L53
[codeb22-32]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L22-L32
[codeb119-128]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L119-L128
[coder21-29]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L21-L29
[docY19]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L19
[coded104-140]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L104-L140
[codea299-315]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L299-L315
[docA21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L21
[docA41]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L41
[docA49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L49
[codeh38-65]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L38-L65
[codea139-168]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L168
[docA42]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L42
[docD15-16]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L15-L16
[codeh38-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L38-L45
[codec41-67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L41-L67
[codev175-186]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/MapDialogs.tsx#L175-L186
[docA43]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L43
[docA73]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L73
[codeq47-79]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L47-L79
[codes292-299]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L292-L299
[docA44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L44
[docA176]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L176
[docP62]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L62
[docE17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L17
[codea128-138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L128-L138
[codew281-302]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L281-L302
[docA45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L45
[docA46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L46
[coded57-92]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L92
[codef36-70]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/frame.ts#L36-L70
[docA47]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L47
[codes251-275]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L251-L275
[codee241-255]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L241-L255
[codea197-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L197-L225
[docA65]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L65
[docP80]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L80
[docE30]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L30
[codeb22-46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L22-L46
[codes341-383]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Sheet.tsx#L341-L383
[docA67]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L67
[docP46]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L46
[coder285-292]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L285-L292
[codeb37-43]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L37-L43
[docA66]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L66
[docA68]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L68
[codeb41-62]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L41-L62
[coded57-71]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L71
[coder195-230]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L195-L230
[docA75]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L75
[docE48]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L48
[codeb79-87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/model.ts#L79-L87
[codeg137-153]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L137-L153
[docA95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L95
[docX11]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L11
[codec39-63]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L39-L63
[coder123-142]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L123-L142
[codej31-45]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/smoke.cjs#L31-L45
[docA97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L97
[docE26]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L26
[coder136-142]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L136-L142
[codec187-201]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L187-L201
[codel17-27]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L17-L27
[codec125-151]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L125-L151
[docA119]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L119
[docP52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L52
[coden183-210]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L183-L210
[docA123]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L123
[coden59-76]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L59-L76
[codet272-286]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L272-L286
[docA180]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L180
[docR31]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/README.md#L31
[codeq79-95]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L79-L95
[codee391-435]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L391-L435
[docP64]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L64
[codeq23-36]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L23-L36
[docA200-206]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L200-L206
[codeh14-44]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L14-L44
[codea158-167]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L158-L167
[docA209]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L209
[docA215]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L215
[codep21-35]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L21-L35
[codem156-166]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L156-L166
[codei40-52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L40-L52
[docA210]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L210
[docY13]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L13
[codeh58-66]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L58-L66
[codep139-154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L139-L154
[codeh59-66]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L59-L66
[codep88-102]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L88-L102
[coder124-139]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L124-L139
[docA211]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L211
[codea68-121]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L68-L121
[codew346-363]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L346-L363
[docA212]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L212
[codem213-230]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L213-L230
[codem319-331]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L319-L331
[docX17]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/editors.md#L17
[coden79-97]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Note.tsx#L79-L97
[codee213-233]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L213-L233
[codea67-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L67-L85
[docA213]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L213
[codea121-138]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L121-L138
[codea194-225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L194-L225
[codet182-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Time.tsx#L182-L193
[docY15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L15
[docD9]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/README.md#L9
[codep22-49]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/space.ts#L22-L49
[codeh71-87]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L71-L87
[codei43-54]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/tests/world.cjs#L43-L54
[docA219-223]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L219-L223
[docG15]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/AGENTS.md#L15
[codec60-65]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L60-L65
[codec213-221]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Canvas.tsx#L213-L221
[coder87-91]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L87-L91
[docA225]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L225
[coder234-259]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/commands.ts#L234-L259
[codeq56-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L56-L78
[docA232]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L232
[codeh65-82]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L65-L82
[codeh91-105]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L91-L105
[docA239]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L239
[codeh71-85]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L71-L85
[docA246]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L246
[docE51]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L51
[codeh45-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L45-L56
[coded57-90]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L90
[docA254-259]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L254-L259
[coded20-25]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L20-L25
[coded57-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L57-L72
[docA260]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L260
[coded65-72]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L65-L72
[coded104-116]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L104-L116
[docA261]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L261
[coded50-56]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L50-L56
[codex49-78]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L49-L78
[docA262]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L262
[codea139-154]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L154
[codea227-247]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L247
[codem70-84]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Map.tsx#L70-L84
[docA264]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L264
[codea84-114]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L84-L114
[docA266]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L266
[codew346-365]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Workspace.tsx#L346-L365
[codex101-118]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/electron/main.cjs#L101-L118
[docA268]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L268
[docP134]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L134
[codea287-298]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L287-L298
[codel54-74]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/layout.ts#L54-L74
[codea139-157]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L139-L157
[docA270]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L270
[docE52]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/EXPERIMENT_SCOPE.md#L52
[docY21]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L21
[codea273-286]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L273-L286
[docA272]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L272
[coded117-139]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L117-L139
[codeq104-167]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/queries.ts#L104-L167
[docA259]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L259
[codeh91-106]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L91-L106
[coded117-129]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L117-L129
[coded121-126]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L121-L126
[codeh91-107]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/world/history.ts#L91-L107
[docA283]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L283
[codea227-272]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L272
[docA274]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/ARCHITECTURE.md#L274
[docY23]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/dev/world.md#L23
[coded73-91]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/storage.ts#L73-L91
[codea227-246]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L227-L246
[codea41-55]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/app/store.ts#L41-L55
[codeg154-193]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/Graph.tsx#L154-L193
[codee391-401]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/src/ui/elements.tsx#L391-L401
[docP136]: https://github.com/OleksGubanov/game-master-screen/blob/c873105a676793ea000607c29bbf2b8a4fd5d28c/docs/PHILOSOPHY.md#L136
