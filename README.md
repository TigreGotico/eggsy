# Eggsy

**A kid-friendly block editor that builds OpenVoiceOS skills.** Drag blocks,
watch the bot answer in the live simulator, export a real installable OVOS
skill - all in the browser, no account, no server, no code to type.

![Eggsy - the Say hello starter with a live simulator exchange](docs/screenshots/hero.png)

Eggsy is the visual editor for
[Eggscript](https://github.com/TigreGotico/eggscript), TigreGotico's tiny markup
language that compiles to an OpenVoiceOS skill. It implements the prescriptive
[visual-editor spec](https://github.com/TigreGotico/eggscript/blob/main/docs/spec/visual-editor.md)
(v0.1): blocks -> byte-exact `.eggscript` -> `OVOSSkillCompiler` -> OVOS skill.

The whole reference eggscript toolchain - parser, interpreter, both compilers -
runs in your browser via Pyodide inside a Web Worker. Nothing is reimplemented,
nothing is sent anywhere, and a runaway Python block can never freeze the page.

## Why it is different

- **The real thing, not a lookalike.** The simulator runs the actual reference
  interpreter; the exports come out of the actual `OVOSSkillCompiler`. What the
  kid tests in the browser is what the voice assistant will do.
- **No syntax to remember.** Intent names are auto-generated, layer numbers are
  never typed, slot references are picked from dropdowns. If blocks can't
  express something, the editor says so in kid-readable words - nothing ever
  fails silently or corrupts.
- **Graduates, not traps.** The `.eggscript` text is always visible, always
  downloadable, and always the save format. When a kid outgrows blocks, the
  text opens in the (separate) eggscript IDE and keeps working.

## What it can do

| | |
|---|---|
| **Build** | All six spec'd block categories - utterances, replies, typed slots, topics, advanced Python |
| **Talk** | Always-visible simulator: Try-saying chips, matched-block flash, honest "I didn't understand" |
| **Layers** | Kids name topics, the skill unlocks them mid-conversation |
| ![Layers](docs/screenshots/layers.png) | *the animals starter: answering "tell me about dogs" unlocks the cats question* |
| **Slots** | Typed slots catch what the person says and the bot says it back |
| ![Slots](docs/screenshots/slots.png) | *"my name is Mia" -> "nice to meet you Mia"* |
| **Save & open** | Autosave, restore, open any `.eggscript` within the block subset |
| **Export** | OVOS skill package or standalone chatbot as a zip - from the real compilers |
| **For kids** | Five starter projects with a guided tour, English and Portuguese, bright/high-contrast/dark themes, keyboard mode, read-aloud |
| ![Dark](docs/screenshots/dark.png) | ![Português](docs/screenshots/portugues.png) |
| **Install** | A PWA that works offline after the first visit - the pyodide runtime is vendored |

## Quick start

```
git clone https://github.com/TigreGotico/eggsy && cd eggsy
npm install
EGGSCRIPT_REPO=../eggscript npm run vendor   # vendor the reference package + pyodide
npm run dev                                  # http://localhost:5173
```

A local [eggscript](https://github.com/TigreGotico/eggscript) checkout is
required by `npm run vendor`; both vendored artifacts are gitignored derived
files, and the vendor script fails loudly if the one import it patches moves.

## Testing

```
npm test
```

43 tests: byte-exact generation, determinism, ordering, slot/topic rules,
subset refusals, generate -> import -> generate round-trips on seeded random
trees, all five starters, plus the reference runtime itself (the browser worker
shares its Python glue) and real zip exports.

For the reference-parser check (spec 4.3):

```
EGGSCRIPT_REPO=../eggscript scripts/check_reference.sh
```

## Documentation

| Doc | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Data flow, the worker protocol, the no-drift guarantee, vendoring |
| [docs/BLOCKS.md](docs/BLOCKS.md) | Every block, what it means to a kid, what it emits |
| [docs/SPEC-COMPLIANCE.md](docs/SPEC-COMPLIANCE.md) | Section-by-section compliance with the visual-editor spec |
| [docs/PLAN.md](docs/PLAN.md) | The original plan and milestones |
| [scripts/screenshot.mjs](scripts/screenshot.mjs) | Regenerates `docs/screenshots` from the built app |

## Status

Feature complete against visual-editor spec v0.1. Remaining honest gaps:

- a full manual accessibility audit beyond the built-in keyboard navigation
- the simulator uses `_match_intent` from the reference interpreter - a
  private seam worth an upstream ask
- the "When..." trigger category is deliberately deferred: it needs a spec
  revision (spec section 2) and pairs with the planned ovos-triggers-phal work

## License

MIT - see [LICENSE](LICENSE). Eggscript is (c) its authors, MIT.
