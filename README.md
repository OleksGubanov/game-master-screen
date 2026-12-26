# Nexus Feature Kit 0.1.0
Standalone browser prototype, no runtime dependencies. Run `python -m http.server 8000` and open http://localhost:8000. Tests: `node --test` (Node 20+).
Four levels: Board (presentation), Node (entity), Block (instance of template), Field (typed value). Board order is independent of node identity. Local storage is demo only. JSON export/import for portability. No Electron or SpatialDock dependency yet. See SPEC.md. 

## Next version
[Canonical 0.2.0 specification](SPEC.md) and [implementation handoff](docs/IMPLEMENTATION_0.2.0.md). These are requirements, not implemented features. Existing launch instructions remain valid for 0.1.0.
