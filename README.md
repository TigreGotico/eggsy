# Eggsy

A kid-friendly Blockly visual editor that emits
[Eggscript](https://github.com/TigreGotico/eggscript), TigreGotico's tiny markup
language that compiles to an OpenVoiceOS skill.

Eggsy implements the prescriptive spec in
`eggscript/docs/spec/visual-editor.md` (v0.1, codename Eggsy): blocks -> byte-exact
`.eggscript` -> `OVOSSkillCompiler` -> OVOS skill. The reference eggscript
parser, interpreter and compilers run in the browser via Pyodide, so the
simulator, the round-trip checks and both exports execute the actual reference
implementation - no semantic drift.

## Status: milestones 1-6 done

- **M1** block categories 1-5 + Code (spec section 2), deterministic byte-exact
  generator (section 4), reference round-trip verified against the real parser
- **M2** slot pills with live scope-aware dropdowns (9.2/9.5), layer topics with
  stable integers (3.5/9.4), authoring constraints at snap and generation time
- **M3** importer with subset refusal and kid-readable reasons (section 5),
  property tests: random block trees survive generate -> import -> generate
- **M4** always-visible simulator pane (6.1) driven by the reference
  CliInterpreter in Pyodide; Try-saying chips (6.2), 400ms block flash (6.3),
  honest miss message (6.4), restart-on-edit
- **M5** export to OVOS skill and standalone chatbot as zip downloads via the
  reference compilers (section 11); .eggscript download is the graduate path;
  Run-Python block, hidden until opted in (3.6/7)
- **M6** themes bright/high-contrast/dark (7), English + Portuguese labels
  (12.3), the five starter projects with a no-network guided walkthrough (10),
  keyboard navigation toggle (12.1), PWA manifest + offline service worker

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
npm test                                     # 37 tests incl. the Pyodide runtime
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

## Milestones

- [x] M1 blocks + byte-exact generator + reference verification
- [x] M2 Variables + Layers + authoring constraints (spec 9)
- [x] M3 importer + round-trip property CI
- [x] M4 Pyodide simulator pane
- [x] M5 export + graduate + Code category
- [x] M6 themes, locales (en/pt), starters + tour, keyboard mode, PWA

Not yet done (honest gaps): full accessibility audit (12) beyond Blockly's
built-in keyboard navigation, read-aloud mode (12.4), `.eggsy.json` sidecar for
block positions (8.2), icons in the manifest. The "When..." trigger category
is deliberately deferred - it needs a spec revision (section 2) and pairs with
the planned ovos-triggers-phal work.

Full plan: `docs/PLAN.md`. Reference specs live in the eggscript repo.
