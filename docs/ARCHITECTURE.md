# Eggsy architecture

Eggsy is a static web app. There is no backend, no build-time server, and no
telemetry. Everything - including the eggscript interpreter - runs in the
browser.

```
                browser
 ┌──────────────────────────────────────────────────────────┐
 │  main thread                    worker thread (worker.ts) │
 │                                                            │
 │  Blockly workspace ──generate──► .eggscript text          │
 │        ▲   (byte-exact,       │       (load/say/export)  │
 │        │    deterministic)     ▼                           │
 │  importer ◄── Open/autosave ── Pyodide                      │
 │  (subset refusal)              ├─ eggscript.interpreters   │
 │                                │  .CliInterpreter          │
 │  UI: toolbox, source pane,     ├─ eggscript.compilers      │
 │  simulator chat, chips, tour,  │  .OVOSSkillCompiler       │
 │  themes, locales, read-aloud   │  .CliCompiler             │
 │        │                       └─ eggscript.lint           │
 │        │ say()/export() via postMessage, guarded by         │
 │        ▼ codeTimeoutMs (spec 7: kill + respawn on hang)    │
 └──────────────────────────────────────────────────────────┘
```

## The core guarantee: no semantic drift

Eggsy never reimplements eggscript. The parser, interpreter and both compilers
are the reference Python package (vendored under `public/eggscript` by
`scripts/vendor_python.sh`), executed by Pyodide. Three properties follow:

- the source pane always shows what the reference parser will accept,
- the simulator answers the way a compiled skill will, and
- both exports are produced by the real compilers, not a lookalike.

One documented patch: `interpreters/cli.py` imports `match_one` from
`ovos_utils`; the browser build ships a stdlib `difflib` shim with the same
scoring (`eggscript/_match_one.py`). The vendor script fails loudly if that
import line ever moves.

## Generation contract (spec section 4)

`EggscriptGenerator extends Blockly.Generator` (`src/generator/eggscript.ts`):

- `forBlock` handlers per block type; `scrub_` chains stacked blocks
- top blocks sort by (y, x), ties by block id - same tree, same bytes
- intent names auto-generate from the first utterance row that emits
  (slugified, `_2` dedup); kids never see or type them
- refusals over silent corruption: stray top-level blocks, typed `{}`,
  empty/backticked Run-Python, duplicate About blocks, undeclared slot refs

## Importer (spec section 5)

`src/importer/eggscriptToBlocks.ts` parses the text subset the blocks can
express and rebuilds a Blockly workspace state. Anything else (code fences,
unknown directives, mid-line slots, hand-written intent names) refuses with a
kid-readable reason. Property tests (tests/m3.test.ts) prove
generate -> import -> generate is byte-identical for random trees.

## The worker (spec section 7)

`say()` runs against a 1000ms watchdog. A runaway `while True: ...` in a
Run-Python block terminates the worker; `Simulator` respawns a fresh brain and
the kid gets a plain-language message. The message protocol lives at the top of
`src/sim/worker.ts`; the Python glue it executes is shared with the in-process
runtime (`src/sim/glue.ts`) that the tests drive.

## Persistence (spec sections 8.1/8.2)

The `.eggscript` text itself is the save format - debounced to
`localStorage`, restored on boot, downloadable at any time. A separate UX-only
sidecar (`eggsy.layout`) stores block positions and zoom; losing it never
changes what the program does.

## Vendoring

| Artifact        | Script                    | Source                          |
|-----------------|---------------------------|---------------------------------|
| eggscript (py)  | scripts/vendor_python.sh  | a local eggscript checkout       |
| pyodide runtime | scripts/vendor_pyodide.sh | node_modules/pyodide (pinned)    |

Both are gitignored derived artifacts; run `npm run vendor` after pulling
changes to either. `scripts/check_reference.sh` lints every fixture with the
reference parser and exports it as an OVOS skill.
