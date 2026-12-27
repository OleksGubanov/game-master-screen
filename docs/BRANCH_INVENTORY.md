# Инвентаризация веток

Сверка с GitHub 27 декабря 2026 года. Сразу после очистки было 17 веток. После появления gh-pages для демо Nexus и добавления Workspace API в таблице 19 веток. SHA фиксируют снимок веток перед коммитом этой инвентаризации. Для Workspace API указан корневой коммит. Актуальный SHA main следует смотреть в Git.

| Ветка | SHA при сверке | Назначение |
| --- | --- | --- |
| `main` | `267d12e911ca8e221fd3ef7c16953c307a5ea39a` | Studio 26.24.5, база аудита |
| `module/dock-context` | `01d37b42184dfbe1f5da085424547203170f40cc` | Самостоятельная разработка |
| `module/heightfield-lighting` | `1b41c398a8bbbe46f5508ae274734b28e67d8872` | Самостоятельная разработка |
| `module/workspace-api` | `2d6ddb6d97689cf63496fc5bac5885464c8d5fb0` | Самостоятельная orphan-ветка. Концепция, реализация не начата |
| `feature/nexus-kit` | `2afb924ac14af7cc63b978c6c37ded87c99ec337` | Активная работа Astra, под отдельной защитой владельца |
| `gh-pages` | `74cf50724b6db10a776ece44c591ee64a1093f72` | Демо Nexus на GitHub Pages |
| `archive/26.19.1` | `f0118b5fb6771ad3469e29d26e64dec036381c34` | Исторический снимок |
| `archive/classic` | `1f07fc4aa295288375302625c178b357c0870ab4` | Исторический снимок |
| `archive/compact-roll-26-17` | `d7d092c186055ea9052e9178ddc05be6070a8ad9` | Исторический снимок |
| `archive/experiment-base` | `13cc3c4adcd89c37204ccc9a7b92f3f9a3b33035` | Исторический снимок |
| `archive/experiment-consolidation` | `2eb06dbaeab6f2d9530354d0bbfe6436de46d536` | Исторический снимок |
| `archive/experiment-foundation` | `4907a9797b7de2edc950b6ea7d8b3e36d854096e` | Исторический снимок |
| `archive/experiment-foundation-implementation` | `454c43116606b8cc17421be6e7c51822e990205b` | Исторический снимок |
| `archive/experiment-interface-lab` | `71192f17a1b613c0bb39c8ff0fd7a1faaba40225` | Исторический снимок |
| `archive/experiment-next` | `818d3a16840acaccadee7752316fe4323df16ae1` | Исторический снимок |
| `archive/experiment-spatialdock` | `4518a6f646b38c0726061d4aa4d647815c4dcecf` | Исторический снимок |
| `archive/nexus-design-2026-12-27` | `60a03c1832f52d2bea2bd94809803f8cba8e86a3` | Исторический снимок |
| `archive/studio-26.24.5` | `14928a20f2c62e5f08a690806f3c6052bba0bb64` | Исторический снимок |
| `archive/studio-integration` | `6f526bfd82e8cbd35424db7eb6289eb3e275aa99` | Исторический снимок |

## Удалённые ссылки

У каждой пары совпали SHA, поэтому целевая ветка содержит всю историю исходной. Проверены открытые PR, признаки защиты GitHub, правила репозитория, деплои и ссылки в живой документации. Исторические ссылки Next в main закреплены на SHA. Старые ссылки в собственных исторических материалах других веток могут требовать обращения к таблице ниже.

Git удалил все 12 имён одной атомарной операцией с явным ожидаемым SHA каждой удаляемой ссылки. Повторный запрос к серверу подтвердил сохранность целевых веток, тегов и прежнего указателя Nexus `f28f555b52ca4e2bb1408c1be697869d83bc81e8`. При следующей сверке Nexus продвинулся параллельно очистке. В список отправленных refspec входили только 12 удаляемых имён.

| Удалённая ветка | Сохранённая ветка |
| --- | --- |
| `feature/dock-context` | `module/dock-context` |
| `feature/heightfield-lighting` | `module/heightfield-lighting` |
| `experiment/base` | `archive/experiment-base` |
| `experiment/consolidation` | `archive/experiment-consolidation` |
| `experiment/foundation` | `archive/experiment-foundation` |
| `experiment/foundation-implementation` | `archive/experiment-foundation-implementation` |
| `experiment/interface-lab` | `archive/experiment-interface-lab` |
| `experiment/next` | `archive/experiment-next` |
| `experiment/spatialdock` | `archive/experiment-spatialdock` |
| `feature/studio-integration` | `archive/studio-integration` |
| `fix/compact-roll-26-17` | `archive/compact-roll-26-17` |
| `design/nexus-2026-12-27` | `archive/nexus-design-2026-12-27` |
