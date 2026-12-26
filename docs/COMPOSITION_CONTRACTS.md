# Nexus composition contracts — 2026-12-27
Design requirements; not implemented. Supersedes Identity naming and plain-link default in earlier docs.

## Responsibilities
Information Node owns block membership; Information Block owns typed field structure; Typed Field owns value and validation. Information Visualization composes blocks; Block Visualization composes fields and registered actions; Field Visualization renders/edits a value. Information Board is one node visualization. Collection Layout is reusable across levels, independent of data. Layout settings never mutate data implicitly. Master may create declarative schemas, templates, dictionaries, views, layouts using registered algorithms, safe formulas and configured commands. Developers register new types, renderers, algorithms and commands. All extensions obey validation, permissions, transactions and history; no direct state mutation or arbitrary user JS. View, Data Edit and Design modes proposed.

## Identification
Exactly one mandatory Identification Block (renamed from Identity Block), required name, optional aliases and summary. Immutable system node ID, exposed read-only, not derived from name. Duplicate names allowed. Localized field labels by context (Name/Title, Имя/Название); schema keys remain stable. Hide visualization but do not delete block.

## Layout candidates
CSS Grid/Flexbox for list/grid/properties/stack/inline/master-detail; compare GridStack and React Grid Layout for Bento, prioritize GridStack spike because nested grids and sizeToContent are documented. Test nested resize, scroll, cross-grid moves, focus and editor identity, automatic height, serialization and performance. Do not install both in production. dnd kit for sorting/Kanban if React; Radix for tabs/accordion/popovers/context menus; TanStack Virtual/Table, Headless Tree, Cytoscape, Embla, Masonic, FullCalendar only when needed. No dependency adopted yet. SpatialDock remains workspace geometry, not content layout. Registry adapter keeps stored layout independent of library.

## Reference Chip
Restore GMS Next style: compact soft background, optional link and target type icons, rounded corners, no permanent disclosure arrow, not default blue underlined hyperlink. Outline/plain variants optional. Consistent across text, tree, library, graph, properties, journal. Hover preview delayed; click opens configured visualization; right-click common context menu; drag transfers reference payload; selected text can create or link target. Multiline inline chip must wrap with text, not atomic inline-flex box; test box-decoration-break clone and editor integration. Reference occurrence settings independent of target; retarget preserves compatible local settings. External editors own selection and wrapping. Access checks on previews and search.

## Performance
Normalized stable IDs, indexed forward/reverse references, granular subscriptions, batched transactions, lazy rendering, virtualized collections, cycle detection and preview depth limits, incremental formula dependency graph, isolated layout updates, stable mounted editor state during gestures, deferred durable persistence. Core framework-independent; React adapter may use useSyncExternalStore or Zustand selectors. Test real nested content and repeated references, not just empty widgets. Measure update fanout, frame times, memory and cleanup. No benchmark results yet.

## Next spike
Identification migration; renderer and layout registries; one health block in multiple synchronized views; CSS layouts and GridStack vs RGL comparison; reference chip demo including wrapping and context menu. Preserve existing prototype until tests pass. No Electron or full external editor implementation in this step.
