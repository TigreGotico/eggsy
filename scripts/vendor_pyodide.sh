#!/usr/bin/env bash
# Copy the pyodide runtime out of node_modules into public/pyodide so the
# editor works offline. Add-ons are not needed: eggscript is stdlib-only.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/pyodide
cp node_modules/pyodide/pyodide.mjs node_modules/pyodide/pyodide.asm.mjs \
   node_modules/pyodide/pyodide.asm.wasm node_modules/pyodide/python_stdlib.zip \
   node_modules/pyodide/pyodide-lock.json public/pyodide/
echo "vendored pyodide $(node -p "require('pyodide/package.json').version") into public/pyodide"
