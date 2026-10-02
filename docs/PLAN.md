# Plan: Eggsy — standalone Blockly editor for eggscript
# Reference spec: eggscript/docs/spec/visual-editor.md v0.1 (Eggsy) + ide.md; eggscript v0.2 (pure-stdlib Python)

## Q: Does latest Blockly allow registering new blocks + languages easily?
Latest is blockly@13.3.0 (npm). Answer: yes, both are first-class supported paths:
- **Custom blocks**: JSON definitions via `Blockly.common.defineBlocksWithJsonArray` (or JS init). Stable API for years.
- **Custom language**: instantiate `new Blockly.Generator('eggscript')` and register `generator.forBlock['block_type'] = fn` handlers (API since v10, stable). Eggscript becomes a generator exactly like the built-in JS/Python/Lua ones — eggscript is "just another target language."
- **Custom fields**: `Blockly.fieldRegistry.register` — needed for Slot-Decl/Slot-Ref pills and the Layer topic pill (spec §3.4/§3.5).
- **Connection-check functions**: enable the §9 "you can't break it" guarantees (Bot-say only inside When-Utterance, non-empty dropdown refusal, last-utterance-row undeletable).
- Built in already: fixed-hue toolbox categories (§2), themes incl. high-contrast + dark (§7), keyboard nav accessibility (§12.1), Msg-based UI localization (§12.3), workspace JSON serialization (for the §8.2 sidecar).

## Architecture: fully standalone = static web app, zero backend
Single repo: **eggsy**. Stack: Vite + TypeScript + blockly@13 (pinned) + Pyodide running the REAL eggscript package.

```
eggsy/
  src/
    blocks/        JSON definitions, 6 categories per spec §2 (fixed hues), custom fields
    generator/    EggscriptGenerator extends Blockly.Generator
                  - forBlock mappings, deterministic byte-exact output (§4.1/4.2)
                  - header comments (§4.4), topic->integer layer map manager (§3.5)
                  - formatter matching ide.md §6.1 (§4.5 re-format = no-op)
    constraints/  connection checks + validators (spec §9 authoring constraints)
    importer/     eggscript text -> block tree (subset only; refuse + "Open in IDE" per §5)
                  via pyodide reference parser for structure, JS mapping to blocks
    sim/          pyodide CliInterpreter driven stepwise (get_best_intent/execute_intent,
                  no stdin), "Try saying" strip (§6.2), 400ms block flash on output (§6.3),
                  codeTimeoutMs=1000 guard (§7)
    export/       pyodide OVOSSkillCompiler.compile -> zip download / File System Access API
                  (§11 export to OVOS skill, standalone chatbot via CliCompiler, graduate)
    ui/           workspace + always-visible simulator pane (§6.1), read-only source pane (§1.5),
                  settings (§7), themes, locales (en + one more per §12.3)
  pyodide/        load eggscript wheel/py into the pyodide filesystem at build time
  tests/          vitest for generator determinism; round-trip property test per §4.3:
                  random valid block trees -> generate -> reference parse zero-warnings ->
                  byte-identical regen; 11 eggscript example scripts as import fixtures
  e2e/            playwright: kid flows from spec §10 starter projects
```

Why pyodide instead of a JS reimplementation of eggscript: zero semantic drift from the
reference parser/interpreter/compilers (single source of truth), and eggscript is
stdlib-only so it loads fast. The whole app is static — hostable on GitHub Pages,
offline PWA, no telemetry (§13), no network for walkthroughs (§10).

## Key implementation notes
- §8.1 native save format IS the .eggscript text; sidecar .eggsy.json = Blockly workspace JSON (positions/zoom only).
- Slot-Ref dropdowns populated from enclosing intent's declarations + scope writes in earlier Code blocks (§9.5) — needs workspace introspection walk on every connection change.
- Code block (advanced, hidden by default §3.6): custom field with modal editor + syntax highlighting; static-check the `scope["x"] =` pattern per language.md §8.4.
- Read ide.md §6.1 (formatter) + §8 (simulator contract) before M1 — generator must be byte-faithful to both.
- Pin blockly exact version; generator API is stable across 10->13 but pin anyway.

## Milestones
- M1: scaffold; blocks for categories 1-3 (About, When, Bot says) + generator; "Say hello" compiles byte-exact
- M2: categories 4-5 (Variables, Layers) + custom pill fields + authoring constraints (§9)
- M3: importer + round-trip CI property test (§4.3/§5)
- M4: pyodide runtime; simulator pane + Try-saying strip + block flash (§6)
- M5: export (OVOS skill zip, chatbot), graduate-to-text (§11); Code block advanced category (§3.6)
- M6: themes, locales, keyboard nav audit (§12), 5 starter projects + guided walkthrough (§10), PWA/offline

## Coordination + future
- Spec is TigreGotico's, prescriptive v0.1 — implement as-is, PR fixes upstream if spec bugs found
- "When..." trigger category = spec revision (§2 forbids new categories without revision) — ties into ovos-triggers-phal; propose `@trigger` language construct together
- Later: server-side build_skill equivalent can reuse OVOSSkillCompiler headlessly; not needed for standalone
