# GMS Object Cards 26.5.0 — consolidated interface specification and Astra task

Status: core mode design consolidated; remaining library spaces require design review before final task handoff. Implementation scope is feature/object-cards only. Base 26.4.0; verify current HEAD before work. Supersedes previous interface proposals in this file, not existing domain contracts except explicit changes below.

## 1. Objective and boundaries
Refine existing Object Cards, not rewrite it or build a generic graphics/text editor. Preserve information nodes, stable IDs, definitions, tags, collections, bindings, shared views, transactions, history, persistence, offline demo, rendering and existing functionality. No main merge, unrelated features, repository split or GMS integration. Demo consumes public library API. SpatialDock owns dock geometry, OS windows, maximize, detach and layout; content must not implement these itself. Read AGENTS, README and all relevant architecture, workspace, visualization, block, image, tag, export and acceptance docs and inspect actual code first.

## 2. One editor type, independent modes
One Object Cards dock type with independent instances. Mode selector below host header, left. Group dropdown in this order:
- Data + visualization: Card, Exporter.
- Data: Data editor, object information history.
- Visualization: View constructor.
Card is the default for a new instance unless explicitly configured or restored.
Card interactive/read-only is a local presentation toggle, not another dock type. Constructor edits view only; optional preview node is auxiliary, never a second edited resource. History reads object information changes (HP, text, tags, links, blocks, saved images), not view geometry, export settings or dock state. Keep domain undo and game journal distinct.
Existing viewer/editor registrations may need compatibility adapters; inspect host contract, do not break consumers.

## 3. Layout and visual language
Approved C: compact unified soft background with independent source/view selectors, centered labels and values, negative-space downward merge arrow formed by shape, no drawn connector, underline or Representation label. No auto view selection. Single-resource modes show only relevant selector. Preserve hover visual language, stable hit areas and focus. Exact arrow geometry polish against approved direction.
Wide:
```text
[Host dock header                                      ]
[Mode]       [ Source   (negative space)   View ] [Actions]
[                    scrollable work area               ]
[ optional embedded tools, only when useful             ]
[              floating tool palette       fit - 100% + ]
```
Narrow/vertical:
```text
[Host header                 ]
[Mode              Actions   ]
[ Source         View        ]
[                            ]
[ Scrollable work area       ]
[                            ]
[ optional embedded tools    ]
[      floating palette      ]
[              fit - 100% +  ]
```
Context moves as a whole to second row when minimum widths do not fit. No overlap, clipped copy icon, shrinking hit targets or arbitrary disappearance. Palette remains bottom center in both wide and narrow docks. Zoom is a vertical stack anchored to the right in both layouts (fit, plus, percentage/reset, minus); reserve space above the palette when necessary, never push palette to a separate upper row. Simplify merge mark to a compact downward triangular notch with short tips, preserving the unified background. Keep fixed controls outside scroll content; reserve end padding. Adapt by container size, not screen size. Test wide, tall narrow, short wide, minimum supported and continuous resize. Stable rectangular groups, no unnecessary frames. Long names truncate with accessible full label. Host header remains host-owned.

## 4. Mode layouts and operations
Card: live rendered selected node + selected view, no hardcoded characteristics or duplicate data form. Top right one-click unplaced blocks toggle. Palette interactive/read-only and quick PNG clipboard using saved export configuration; other commands only if justified. Direct value edits use existing confirmed commands; no global save for immediately committed values. Local portrait selection remains local until explicit save. Context menus for block/field/link/image actions. No auto-create missing blocks.
Data: source only. Compact sequential named blocks, collapsible, mandatory Identification/Tags, collection operations, direct editing, search as needed. Add block fixed accessible command, catalog without per-row ellipsis or unexplained pins. No layout/font size/color/width/spacing controls. Minimal semantic text formatting (bold/italic, lists, links, semantic headings) is provisional: preserve existing supported formatting, do not expand rich-text editor without approval. Text selection + right click exposes compact relevant commands. Save icon stable (star/dot dirty, not checkmark); discard via context command, no prominent save/cancel pair.
Constructor: view selector, optional auxiliary preview source. Compact structured composition editor using existing group/row/grid/tab and drag mechanisms. No freeform graphic editor. Structure tree optional embedded tool; element context menu for binding, layout, display, group, duplicate, remove and relevant existing operations. Common operations need not be permanent buttons. If expanded settings necessary, open compact embedded editor for that target, all relevant properties together; no mandatory Properties panel, no split of same element settings into composition/quick/individual panels. Context strip optional shortcut only, not another source of truth. Save view via stable icon, explicit shared-resource update or duplicate. Preserve missing-data rules and nested cycle checks.
Exporter: source+view, actual raster preview canvas, optional embedded settings area (side when wide, below or collapsible when narrow). Format presets and complete export presets; clipboard and download stable in palette, same render result. Logical size/density vs preview zoom independent. Physical mm+DPI determines pixels once. Explicit migration for 26.4.0 density semantics. Preserve existing fit/crop/background/theme/margins/visibility controls and renderer limits. Quick copy in Card uses same pipeline; no dialog or mode switch. Proposed fallback: if no valid saved configuration, offer explicit exporter setup, never silently choose unrelated preset. Exact preset association requires review.
History: source only, actual information changes with before/after when available; no fabricated old values from summary-only journal. Search/filter via compact contextual tools if supported. Existing journal limitations must be documented; do not silently invent persistence or historical snapshots.

## 5. Context menus and compact controls
Right click on actual target (text selection, field, block, visual element, group, image, link) exposes relevant operations. Keyboard accessible equivalent, touch alternative via contextual trigger, no ellipsis on every row. Native text editing shortcuts retained. Menus are transient command selectors, not popup editors. Advanced commands can open embedded content; no modal editor by default. Destructive operations follow existing validation and undo, confirmation only when genuinely needed. Context menu actions must respect permissions and current selection. Do not force all modes to have identical palettes. A (context strip), B (embedded inspector), C (switchable auxiliary tool area) are optional presentation mechanisms, not mandatory layers or separate property owners. Avoid duplicated controls and scattered settings.

## 6. State and persistence
Node owns information; view owns composition/bindings/rules; instance owns mode, source/view IDs, local preview source, zoom, scroll, pin/follow, local image selection, panel state, unplaced toggle. Changing source never resets view, changing view never resets source. No auto-pick. Missing references shown explicitly. Preserve independent instances, committed changes sync without flicker/focus loss. Drafts separate from committed state; retain on mode switch or explicit safe resolution, no silent loss. Stable save icon with dirty marker for draft-owning modes; disabled when invalid, no checkmark substitution. Export working configuration and presets persist across context changes/reopen/restart. Format preset geometry distinct from full export preset. Applying preset creates working copy; explicit update/save as. Scope hierarchy and quick-copy preset association remain decisions to verify with owner, not silently hardcode. Preserve existing storage migrations and public filtered-store privacy boundaries.
Zoom controls fit, minus, numeric/reset 100%, plus; optional fit width/height menu and modifier wheel in work area only. Card reflows as appropriate, exporter preview zoom never changes output pixels. UI scale independent.

## 7. Other existing spaces
Libraries (nodes, block definitions, views, tags, packs, categories, domains, images) retain existing functions and ownership. Apply compact context/search/filter/menu conventions where appropriate, not force into five modes or invent new subsystem. Preserve tag DAG, cartridge conflicts, asset adapter and link behavior. Existing definition editors and image selection must be checked for unnecessary modal/overflow issues; migrate to embedded or host-managed spaces where justified, preserve workflows. No automatic redesign of unrelated modules.

## 8. Interactive reference
See INTERFACE_PROTOTYPE_26.5.0.html in this directory (if present). It is a design reference, not production code, not proof of implemented behavior. Markdown layouts and this specification govern semantics. Do not copy mock data or mock persistence into library.

## 9. Astra execution and acceptance
1. Inspect branch HEAD and docs/code; record SHA, conflicts and existing behavior. Identify open decisions (preset binding, draft conflict behavior, semantic formatting, exact panel placement, history limitations). Ask owner only for material unresolved choices; do not block unrelated work.
2. Implement incrementally in existing architecture, preserve API or document compatible migration. Update docs and version 26.5.0 only after coherent implementation.
3. Test all five modes in wide/vertical/narrow/short docks, long labels, hover/focus, continuous resize, copy icon stability, context menu targets, keyboard, scroll end, zoom and mode transitions. Two or more independent instances with shared committed data, draft isolation, no auto-view selection, no flicker. Verify add block, shared view save/duplicate, missing data, local portrait, history scope, real PNG clipboard/download parity, preset persistence and density migration, offline/storage, permission boundaries. Run existing automated tests plus targeted regressions and browser scenarios. Check actual browser layout, not only DOM presence.
4. Build standalone demo and verify public API consumer. Report test commands/results, screenshots of each mode at wide/narrow widths, limitations and unresolved decisions, changed files and commit SHA. Do not claim Windows clipboard/browser coverage not tested. Commit only feature/object-cards; no main merge or release publication without explicit approval. Existing deployment workflow may be prepared but do not publish without authorization.

## 10. Decision record
Approved: one editor/modes, three resource categories, C visual controller, narrow two-row header, stable save icon, no auto-pick, quick PNG copy, real export canvas/presets, compact context menus, data vs layout separation, optional embedded tools, no popup editors, no mandatory Properties panel.
Provisional: exact command inventory, semantic text formatting beyond existing support, exact arrow geometry, preset binding/scope, draft restoration/conflict policy, exact auxiliary panel positioning. Earlier independent constructor/export dock requirement, technical history mode and three-way property distribution are superseded.
