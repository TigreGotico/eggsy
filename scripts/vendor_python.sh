#!/usr/bin/env bash
# Vendor the eggscript python package (reference implementation) into
# public/eggscript for the pyodide simulator and in-browser export.
# One patch: interpreters/cli.py imports match_one from ovos_utils; the
# browser build ships a stdlib difflib shim with the same behaviour for the
# fuzzy fallback path. Deviation is documented in README.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO="${EGGSCRIPT_REPO:?set EGGSCRIPT_REPO to a local eggscript checkout}"
mkdir -p public/eggscript
rm -rf public/eggscript/eggscript
cp -r "$REPO/eggscript" public/eggscript/eggscript
rm -rf public/eggscript/eggscript/__pycache__ public/eggscript/eggscript/*/__pycache__
sed -i 's/^from ovos_utils.parse import match_one$/from eggscript._match_one import match_one/' \
   public/eggscript/eggscript/interpreters/cli.py
# the patch above is load-bearing: fail loudly if the import changed upstream
if grep -q 'ovos_utils' public/eggscript/eggscript/interpreters/cli.py; then
  echo "ERROR: eggscript's cli.py no longer has the expected ovos_utils import." >&2
  echo "       Update scripts/vendor_python.sh for the new import line." >&2
  exit 1
fi
cat > public/eggscript/eggscript/_match_one.py <<'PYEOF'
"""Stdlib stand-in for ovos_utils.parse.match_one (browser build).

Only used by the interpreter's fuzzy fallback when no utterance regex
matches; SequenceMatcher ratio is the same scoring ovos_utils uses.
"""
from difflib import SequenceMatcher


def match_one(query, choices):
    best = None
    score = 0.0
    for choice in choices:
        s = SequenceMatcher(None, query, choice).ratio()
        if s > score:
            best, score = choice, s
    return best, score
PYEOF
echo "vendored eggscript python into public/eggscript"
node -e "const fs=require('fs');const paths=[];const walk=d=>{for(const f of fs.readdirSync(d)){const p=d+'/'+f;fs.statSync(p).isDirectory()?walk(p):paths.push(p)}};walk('public/eggscript/eggscript');fs.writeFileSync('public/eggscript/manifest.json',JSON.stringify(paths.map(p=>p.replace(/^public\/eggscript\//,'')).sort()))"
echo "manifest: $(node -p "JSON.parse(require('fs').readFileSync('public/eggscript/manifest.json')).length") files"
