#!/bin/bash
# Turns on KobUI auto-sync for every git repo on this Mac (sets the global core.hooksPath).
# Undo with: git config --global --unset core.hooksPath
set -euo pipefail
HOOKS="$(cd "$(dirname "$0")" && pwd)/git-hooks"
cur=$(git config --global --get core.hooksPath || true)
if [ -n "$cur" ] && [ "$cur" != "$HOOKS" ]; then echo "core.hooksPath is already $cur; not changing it." >&2; exit 1; fi
chmod +x "$HOOKS"/* "$(dirname "$0")/kobui-sync.sh"
git config --global core.hooksPath "$HOOKS"
echo "KobUI auto-sync is on: $HOOKS"
