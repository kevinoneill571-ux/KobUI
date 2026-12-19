#!/bin/bash
# Writes the kernel tables in components/README.md from each kernel's `static meta`, and checks the catalogue is complete:
# every kernel has valid meta, a card in index.html and (unless its meta says bench: false) an entry in the Patch Bench (bench/).
#   ./tools/catalogue.sh           rewrite the README tables
#   ./tools/catalogue.sh --check   change nothing; list what is missing or out of date and fail if anything is
# Needs nothing installed: it reads the kernels with macOS's own JavaScriptCore and edits with the system Python.
set -euo pipefail
cd "$(dirname "$0")/.."
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
meta=$("$JSC" tools/kernel-stub.js components/kernel-*.js \
  -e 'print(JSON.stringify(Object.fromEntries(Object.entries(reg).map(([t, c]) => [t, c.meta ?? null]))))')
printf '%s' "$meta" | /usr/bin/python3 -I -B tools/catalogue.py "$@"
