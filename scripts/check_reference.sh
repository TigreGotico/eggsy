#!/usr/bin/env bash
# Spec 4.3: every fixture must lint with zero errors and zero warnings in the
# reference eggscript parser, and export as an OVOS skill.
set -u
REPO="${EGGSCRIPT_REPO:?set EGGSCRIPT_REPO to a local eggscript checkout}"
OUT="$(mktemp -d)"
fail=0
for f in fixtures/*.eggscript; do
  abs="$(cd "$(dirname "$f")" && pwd)/$(basename "$f")"
  base="$(basename "$f" .eggscript)"
  echo "== $f"
  ( cd "$REPO" && PYTHONPATH=. python3 -m eggscript.lint "$abs" ) || fail=1
  ( cd "$REPO" && PYTHONPATH=. python3 -c "
from eggscript.compilers.skills import OVOSSkillCompiler
c = OVOSSkillCompiler()
c.load_eggscript_file('$abs')
c.export('$OUT/$base-skill')
print('exported: $base')
" ) || fail=1
done
rm -rf "$OUT"
exit $fail
