# Eggsy

A kid-friendly Blockly visual editor that emits
[Eggscript](https://github.com/TigreGotico/eggscript), TigreGotico's tiny markup
language that compiles to an OpenVoiceOS skill.

Eggsy implements the prescriptive spec in
`eggscript/docs/spec/visual-editor.md` (v0.1, codename Eggsy): blocks -> byte-exact
`.eggscript` -> `OVOSSkillCompiler` -> OVOS skill. The reference eggscript
parser, interpreter and compilers run in the browser via Pyodide **inside a Web
Worker**, so the simulator, the round-trip checks and both exports execute the
actual reference implementation - no semantic drift - and a runaway Run-Python
block can never freeze the page.

## Status: feature complete against visual-editor spec v0.1

- **Blocks** all six categories with fixed spec hues; the Code category is
  hidden until opted in (section 3.6/7)
- **Generator** deterministic, byte-exact (section 4); nothing silently
  disappears - stray blocks, typed braces, empty code and duplicate About
  blocks are refused with kid-readable errors
- **Importer** subset refusal with reasons (section 5), exposed in the UI as
  "Open .eggscript"; property tests: random block trees survive
  generate -> import -> generate byte-identically
- **Simulator** always visible (6.1), reference CliInterpreter in a worker;
  Try-saying chips (6.2), 400ms block flash (6.3), honest miss (6.4),
  restart-on-edit, codeTimeoutMs=1000 with worker respawn (7)
- **Persistence** the generated `.eggscript` text is the save format (8.1):
  debounced autosave, restore on boot; a UX-only layout sidecar keeps block
  positions and zoom (8.2); Open / New / Download (graduate, section 11)
- **Export** OVOS skill and standalone chatbot as zip downloads via the
  reference compilers in the worker (section 11)
- **Settings** advanced blocks, keyboard navigation (12.1), read-aloud mode
  (12.4), themes bright/high-contrast/dark (7), English + Portuguese (12.3)
- **Starters** the five spec'd projects with a no-network guided tour (10)
- **Offline** PWA manifest + service worker (documents network-first, assets
  cache-first), no telemetry (13)

Design decisions worth knowing:

- "Bot says" alternates are adjacent `Bot says` blocks - consecutive `-` lines
  are an alternates group in the language. No mutators needed.
- One Run-Python block = one line of Python: the field is single-line and
  kid-legible; each emits its own fenced code action.
- The reference interpreter fuzzy-matches everything by design; the simulator
  treats a weak fuzzy match as an honest miss instead (spec 6.4).
- One documented patch to the vendored eggscript copy: `match_one` from
  ovos_utils becomes a stdlib difflib shim (browser build only).

## Develop

```
npm install
EGGSCRIPT_REPO=../eggscript npm run vendor   # sync public/eggscript + public/pyodide
npm test                                     # 43 tests incl. the reference runtime
npm run dev
```

`public/eggscript` and `public/pyodide` are derived artifacts (gitignored):
run `npm run vendor` after changing the eggscript checkout or pyodide.

## Reference round-trip check

Spec 4.3: generated output must lint with zero errors and zero warnings in the
reference parser, and every starter must open in blocks:

```
EGGSCRIPT_REPO=../eggscript scripts/check_reference.sh
```

eggscript is not on PyPI yet; CI picks this up when it ships.

## Honest gaps

- A full manual accessibility audit (12) beyond Blockly's built-in keyboard
  navigation - the read-aloud mode is best-effort via the browser TTS voices.
- The simulator glue imports `_match_intent` from the reference interpreter -
  a private seam; worth an upstream ask for a stable function.
- The "When..." trigger category is deliberately deferred - it needs a spec
  revision (section 2) and pairs with the planned ovos-triggers-phal work.

Full plan: `docs/PLAN.md`. Reference specs live in the eggscript repo.
