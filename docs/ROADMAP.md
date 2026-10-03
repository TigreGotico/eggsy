# Roadmap: a kid-friendly voice-assistant platform, OVOS-native

Where this is all going: kids learn AI by building skills for their own
voice assistant - on OpenVoiceOS, in the open, as community work.

Current state: Eggsy (TigreGotico/eggsy, private) is feature complete against
visual-editor spec v0.1, documented, screenshot, 43 tests. The triggers plan
is written. Everything below builds on those two.

## Phase 0 - Ship Eggsy (short)

Make the editor public and alive.

- [ ] Coordinate with TigreGotico: eggsy references eggscript's spec and
      vendors its python; the repo lives in his org, so the reveal should be
      a joint one (he is in the OVOS dev chat; he wrote the editor spec)
- [ ] Tag v0.1.0, flip to public, add a README link from eggscript once he agrees
- [ ] GitHub Pages deployment (it is a static PWA - push dist/, done)
- [ ] CI: GitHub Actions - npm test, tsc, build, check_reference.sh against a
      pinned eggscript commit, screenshots regeneration as an artifact
- [ ] Announce: OVOS chat + community meeting; the demo is the walkthrough
      tour + "export OVOS skill" on stage

Exit criteria: a public URL a kid can open, an installable skill exported in
front of witnesses.

## Phase 1 - Upstream seams (in parallel with Phase 2)

Remove the private-import risk and open the two spec doors this project needs.

- [ ] eggscript: PR to expose the interpreter's exact-match function as a
      stable seam (kills the _match_intent private import)
- [ ] eggscript on PyPI (vendor script + CI lose the EGGSCRIPT_REPO dependency)
- [ ] ovos-bus-client: apis/triggers.py - TriggerTracker + ovos.trigger.* /
      ovos.tracker.* wrappers, FakeBus tests, PR early
- [ ] Spec revision with TigreGotico: the "When..." block category (visual-editor
      spec section 2 forbids new categories without revision) + the
      @trigger language construct in eggscript

Exit criteria: nothing in Eggsy depends on a private function; the trigger
message names have an OVOS message-spec PR in flight.

## Phase 2 - ovos-triggers-phal (the device side)

The plan exists (triggers-ovos-plan.md); execute it.

- [ ] M1 bus-client API merged; M2 plugin skeleton: activity via the
      handler-lifecycle trio + session_id, SchedulerClient for all timing
- [ ] M3 hardcoded triggers: idle/busy per session, time, random, passthrough
- [ ] M4 HiveMind satellite validation - triggers fire on the satellite;
      message-spec documentation
- [ ] M5 optional ovos-workshop @triggers decorator

Exit criteria: a skill (or any bus client) can register "when idle and after
6pm" and get called on real hardware, including a satellite.

## Phase 3 - The connection: When-blocks end to end

The moment the platform becomes whole.

- [ ] eggscript @trigger construct + compiler emission (registers a tracker
      on skill load)
- [ ] Eggsy "When..." category: When [idle] [and] [6pm] blocks compiling to
      @trigger declarations - kids compose conditions visually
- [ ] The closing demo: kid builds a bedtime-reminder skill in blocks,
      exports it, installs it, the box actually speaks at bedtime

Exit criteria: the full loop - blocks -> text -> skill -> device behavior on
"when" - works on a real OVOS install.

## Phase 4 - The kid product layer

In value order:

- [ ] Kid persona: an ovos-persona with child-appropriate dialog + a curated
      default skill bundle
- [ ] Extend the blockly palette into eggscript libraries behind new
      spec-revisioned categories: math first (typed slots mostly cover it),
      then timers/alarms (bridge to ovos-skill-alerts)
- [ ] Local admin shell (the device-admin gap): logs viewer, config editor,
      factory reset - a PHAL companion service, no cloud
- [ ] Button UX: pairing, admin menu on hold, 40-second factory reset - a
      PHAL plugin, works on satellites
- [ ] Distribution: raspOVOS image recipe with Eggsy preinstalled as the
      skill builder; one flash, one boot, kid builds

Exit criteria: a parent can hand a kid a box and the kid builds skills for
it the same afternoon, offline.

## Phase 5 - The education mission

- [ ] Lesson packs: the five starters become a graded series (hello -> slots
      -> sequences -> layers -> python), each with teacher notes, pt + en
- [ ] Classroom mode only if a school asks for it (spec section 13: opt-in,
      default off, privacy non-negotiable)
- [ ] A teachable-sound skill demo (on-device, tiny model) - exploratory,
      only with a partner school to keep it honest

Exit criteria: one real classroom, one real lesson, kids teaching the box.

## Standing items

- [ ] Every public step gets announced as OVOS community work

## Risks / open decisions

- TigreGotico coordination is the only human dependency; everything else is
  engineering. He wrote the spec Eggsy implements, so treat him as co-owner.
- The spec revision (new categories) must be his call - implementing first
  and spec-revising later is the wrong order for a spec-first project.
- Keep Eggsy a standalone static app; resist any server-side feature asks -
  the no-backend property is the trust story for parents.
