# Nexus composition contracts — 2026-12-27
 
> Исторический документ. Актуальные решения собраны в [архитектуре 26.4.0](OBJECT_CARDS_ARCHITECTURE.md).
Design requirements; not implemented. Normative companion to SPEC.md.

## Responsibilities
Information Node owns block membership; Information Block owns typed field structure; Typed Field owns value and validation. Information Visualization composes blocks; Block Visualization composes fields and registered actions; Field Visualization renders/edits a value. Information Board is one node visualization. Collection Layout is reusable across levels, independent of data. Layout settings never mutate data implicitly. Master may create declarative schemas, templates, dictionaries, views, layouts using registered algorithms, safe formulas and configured commands. Developers register new types, renderers, algorithms and commands. All extensions obey validation, permissions, transactions and history; no direct state mutation or arbitrary user JS. View, Data Edit and Design modes proposed.

## Identification
Exactly one mandatory Identification Block (renamed from Identity Block), required name, optional aliases and summary. Immutable system node ID, exposed read-only, not derived from name. Duplicate names allowed. Localized field labels by context (Name/Title, Имя/Название); schema keys remain stable. Hide visualization but do not delete block.

## Layout candidates
Spatial Composition is the default authoring model: directional drag creates implicit row/column containers; responsive projection uses intrinsic sizes and compact/stack fallback. CSS Flexbox/Grid first. Study SpatialDock gesture and transaction patterns, not fixed workspace geometry. Specialized collection layouts use a registry; GridStack/RGL only optional later Bento spike if necessary. No dependency adopted yet.

## Reference Chip
Restore GMS Next style: compact soft background, optional link and target type icons, rounded corners, no permanent disclosure arrow, not default blue underlined hyperlink. Outline/plain variants optional. Consistent across text, tree, library, graph, properties, journal. Hover preview delayed; click opens configured visualization; right-click common context menu; drag transfers reference payload; selected text can create or link target. Multiline inline chip must wrap with text, not atomic inline-flex box; test box-decoration-break clone and editor integration. Reference occurrence settings independent of target; retarget preserves compatible local settings. External editors own selection and wrapping. Access checks on previews and search.

## Performance
Normalized stable IDs, indexed forward/reverse references, granular subscriptions, batched transactions, lazy rendering, virtualized collections, cycle detection and preview depth limits, incremental formula dependency graph, isolated layout updates, stable mounted editor state during gestures, deferred durable persistence. Core framework-independent; React adapter may use useSyncExternalStore or Zustand selectors. Test real nested content and repeated references, not just empty widgets. Measure update fanout, frame times, memory and cleanup. No benchmark results yet.

## Next spike
Identification migration; renderer and layout registries; one health block in multiple synchronized views; CSS spatial composition and responsive projection; reference chip demo including wrapping and context menu. Preserve existing prototype until tests pass. No Electron or full external editor implementation in this step.
