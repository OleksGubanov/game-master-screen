# Источники и расхождения

Философия опирается на редакцию 1.2, дополнения владельца и документы смежных веток. Ссылки ведут на изученные ревизии. Статус каждого документа относится к его предметной области.

## Основные материалы

| Источник | Что вошло в эту ветку |
| --- | --- |
| [GMS_PHILOSOPHY.md 1.2](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/GMS_PHILOSOPHY.md) | Миссия, принципы GMS-P01–P09, мир, пространство, рабочая среда, время и история, контракты, безопасность, хранение, проверка |
| [Решения владельца](https://github.com/OleksGubanov/game-master-screen/commit/57e776e7b46ae94b1652a7f49861fb4dabf44243) и [указатель живой философии](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/philosophy/README.md) | Владелец данных мира, типизированные характеристики и явные ID механик, переносимый рабочий контекст, разделение решений и открытых вопросов |
| `docs/philosophy/INTERACTION_DESIGN.md` в [архивном коммите 918370d](https://github.com/OleksGubanov/game-master-screen/commit/918370da608001e0e3291f4b91f48f241195931d) | Самообъясняющийся интерфейс, правый клик и альтернативные входы, выделение, семейства действий, создание ссылки из текста и критерии приёмки. Это единственное изменение архивной ветки поверх изученной `main`. Весь предметный материал перенесён в [Design](../Design/Interaction.md) и [описание ссылок](../World/References.md). |
| [PRODUCT_DIRECTION](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/PRODUCT_DIRECTION.md) и [DESIGN](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/DESIGN.md) | Обновляемые пользовательские определения, работа по месту, независимость режимов, целей и показа. Исторические план поставки и конкретные раскладки остаются в источниках. |
| [MODULE_MAP](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/MODULE_MAP.md), [MODULE_ENGINEERING](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/MODULE_ENGINEERING.md) и [BRANCHING](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/BRANCHING.md) | Владение, контракты, демонстрации на рабочем коде и проверка потребителей. Реализация и публикация приложения требуют отдельного согласования. |

Редакция 1.2 указывает происхождение из GMS_VISION, GMS_WORLD_ARCHITECTURE (редакции 2–4), GMS_NEXT_HANDOVER, Foundation Kit 00–04, генерального плана и MVP. Эти авторские материалы известны по репозиторному синтезу и доступным выжимкам. Полные исходные материалы из обсуждений отдельно не сверялись.

## Смежные ветки

| Ветка | Изученный материал и статус |
| --- | --- |
| `archive/experiment-foundation` | [Мир и история](https://github.com/OleksGubanov/game-master-screen/blob/4907a9797b7de2edc950b6ea7d8b3e36d854096e/01_WORLD_AND_HISTORY.md) и [реестр согласования](https://github.com/OleksGubanov/game-master-screen/blob/4907a9797b7de2edc950b6ea7d8b3e36d854096e/04_EXPERIMENT_AND_ACCEPTANCE.md). Использованы поздние решения о слепках, отмене сессии, пространственной Паутине и универсальных листах. |
| `feature/object-cards` | [Журнал рафинирования](https://github.com/OleksGubanov/game-master-screen/blob/28c560ac5d0fa58a233680e9905c9bb04e15319b/docs/audit/26.6.0/REFINEMENT_CHECKPOINT.md) и [границы рафинирования](https://github.com/OleksGubanov/game-master-screen/blob/92758f84ab6b2bc63403b564ef4c0ae684c5a115/docs/audit/26.6.0/MODULE_REFINEMENT_SCOPE.md) фиксируют решения владельца и открытые вопросы. [Архитектура 26.6.0](https://github.com/OleksGubanov/game-master-screen/blob/28c560ac5d0fa58a233680e9905c9bb04e15319b/docs/OBJECT_CARDS_ARCHITECTURE.md) описывает конкретный эксперимент. |
| `feature/nexus-kit`, `archive/nexus-design-2026-12-27` | [Nexus 26.3.0](https://github.com/OleksGubanov/game-master-screen/blob/2afb924ac14af7cc63b978c6c37ded87c99ec337/docs/NEXUS_26.3.0.md) и [архитектурный черновик](https://github.com/OleksGubanov/game-master-screen/blob/60a03c1832f52d2bea2bd94809803f8cba8e86a3/docs/nexus/ARCHITECTURE.md). Источники опыта композиции и ссылок. API и стек остаются исследовательскими. |
| `module/dock-context`, `module/workspace-api` | [Dock Context](https://github.com/OleksGubanov/game-master-screen/blob/01d37b42184dfbe1f5da085424547203170f40cc/docs/DOCK_CONTEXT.md) и [Workspace API](https://github.com/OleksGubanov/game-master-screen/blob/2d6ddb6d97689cf63496fc5bac5885464c8d5fb0/docs/WORKSPACE_API.md). Варианты разделения геометрии и семантического контекста, ключей и регистрации доков. |
| `module/heightfield-lighting` | [Согласованная концепция](https://github.com/OleksGubanov/game-master-screen/blob/1b41c398a8bbbe46f5508ae274734b28e67d8872/docs/features/heightfield-lighting.md) и [проект спецификации](https://github.com/OleksGubanov/game-master-screen/blob/1b41c398a8bbbe46f5508ae274734b28e67d8872/docs/features/lighting-module-development.md). Целевые сценарии перенесены. Варианты алгоритмов, библиотек, форматов и опыт «Утёса» остались источниками для прототипирования. Воспроизводимость «Утёса» не подтверждена. |
| Исторические реализации | [Каталог переиспользования](https://github.com/OleksGubanov/game-master-screen/blob/8bb426906f729acd9b131745b17d4b39864d81a3/docs/REUSE_CATALOG.md) указывает кандидатов для аудита публичного окна, в том числе Studio и Foundation. Приведённые там наблюдения не заменяют проверку второго монитора. |

## Разрешённые расхождения

| Расхождение | Действующая формулировка |
| --- | --- |
| Ранняя карта модулей относит владение полями к Information Blocks, а эксперимент Object Cards использует собственное хранилище | Позднее решение владельца закрепляет узлы, определения и значения за миром. Техническая декомпозиция остаётся открытой |
| Формат переноса Object Cards 26.6.0 оставляет часть рабочего состояния в локальном профиле, а ранний паспорт задаёт общий минимум размера дока | Цель GMS — переносимый контекст с восстановлением при возврате к работе. Размеры оцениваются по задачам и содержанию режима. Точный состав кэша и миграция подлежат проверке |
| Ранний Vision привязывает фиксацию исходных правок к следующей команде | Уточнение Foundation D-02 фиксирует непустой пакет в момент смены состояния |
| Сценовые модели Studio могут увязывать карту, сценарную последовательность и фактический показ | Целевая архитектура различает зону, представление карты, возможность в сценарии и публичный кадр |
| Ранние схемы модулей предлагают отдельные реестры, сервисы и редакторы для многих общих механизмов | Семантика контрактов сохраняется. Конкретное разделение технических компонентов и появление пользовательских модулей обосновываются потребителями |

Если первичный источник и поздняя редакция расходятся, применяй последнее явно согласованное решение. Неразрешённое противоречие передавай владельцу через [реестр открытых вопросов](Open_Questions.md).
