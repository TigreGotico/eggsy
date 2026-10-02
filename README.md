# Eggsy

A kid-friendly Blockly visual editor that emits
[Eggscript](https://github.com/TigreGotico/eggscript), TigreGotico's tiny markup
language that compiles to an OpenVoiceOS skill.

Eggsy implements the prescriptive spec in
`eggscript/docs/spec/visual-editor.md` (v0.1, codename Eggsy): blocks -> byte-exact
`.eggscript` -> `OVOSSkillCompiler` -> OVOS skill.

## Status

Milestone 1 (done):

- block categories 1-3 of spec section 2 (About, When user..., Bot says)
- deterministic, byte-exact generator (spec section 4) on blockly@13
- spec section 10 starter project "Say hello" compiles byte-exactly
- reference round-trip verified: generated output lints clean and exports as an
  OVOS skill through the reference compiler
- read-only source pane (spec 1.5) + download `.eggscript`

Design decision for M1: "Bot says" alternates are adjacent `Bot says` blocks -
consecutive `-` lines are an alternates group in the language, so no mutator is
needed yet. Dedicated `Bot says one of` / `in order` blocks with a proper
alternates list are M2.

## Develop

```
npm install
npm test        # vitest: byte-exact generation, determinism, naming, ordering
npm run dev     # vite dev server
```

## Reference round-trip check

Spec 4.3: generated output must lint with zero errors and zero warnings in the
reference parser. eggscript is not on PyPI yet, so point the checker at a local
checkout:

```
EGGSCRIPT_REPO=../eggscript scripts/check_reference.sh
```

It lints every fixture in `fixtures/` and exports each as an OVOS skill to
prove the whole pipeline. CI picks this up once eggscript ships to PyPI.

## Milestones

- [x] M1 blocks 1-3 + byte-exact generator + reference verification
- [ ] M2 Variables + Layers categories, slot pills, authoring constraints (spec 9)
- [ ] M3 importer (.eggscript -> blocks, subset refusal) + round-trip property CI
- [ ] M4 Pyodide runtime: simulator pane, "Try saying" strip, block flash (spec 6)
- [ ] M5 export to OVOS skill / chatbot, graduate-to-text (spec 11), Code category
- [ ] M6 themes, locales, accessibility audit, 5 starter projects, offline PWA

Full plan: `docs/PLAN.md`. Reference specs live in the eggscript repo.
