# Roadmap: a kid-friendly voice-assistant platform, OVOS-native

STEALTH MODE: no public releases, no announcements, no public repos. The
work is functionality-first: new blocks, deeper language coverage, device
integration. Revisit visibility only when there is a reason to.

Where this is all going: kids learn AI by building skills for their own
voice assistant - on OpenVoiceOS.

Current state: Eggsy (TigreGotico/eggsy, private) is feature complete against
visual-editor spec v0.1, documented, screenshot, 43 tests. The triggers plan
is written. Everything below builds on those two.

## Phase 0 - Keep building (stealth)

No public release. The repo stays private; nothing is announced.

- [ ] CI on the private repo: GitHub Actions - npm test, tsc, build,
      check_reference.sh against a pinned eggscript commit
- [ ] New blocks and deeper language coverage (see the phases below);
      every addition keeps the byte-exact round-trip guarantee
- [ ] Internal preview builds only; screenshots regenerate per feature

Exit criteria: a CI-green repo where each new block ships with tests.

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

OpenVoiceOS/ovos-triggers-phal (private): done through M3.

- [x] plugin skeleton: activity via the handler-lifecycle trio + session_id,
      SchedulerClient for all timing, passive run()
- [x] hardcoded triggers: idle/busy per session, time, random, passthrough;
      composable trackers (per-trigger windows, xor, session scoping,
      XDG persistence); open vocabulary - any client may emit
      ovos.trigger.fired; 17 FakeBus tests
- [ ] bus-client contribution: tracker.py is written bus-agnostic and is
      destined for ovos_bus_client/apis/triggers.py; PR when the API settles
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

- [ ] Nothing goes public without an explicit decision to leave stealth mode

## Risks / open decisions

- Spec-fit first: new blocks must be expressible in eggscript v0.2 or
  parked until the language supports them; nothing speculative ships.
- Keep Eggsy a standalone static app; resist any server-side feature asks -
  the no-backend property is the trust story for parents.
