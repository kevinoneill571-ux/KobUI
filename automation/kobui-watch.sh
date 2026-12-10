#!/bin/bash
# KobUI push watcher. Run every few minutes by the LaunchAgent (see install.sh).
# Finds pushes in any repo under ~/Claude Apps, from you, Claude or Codex alike, by watching each
# repo's remote-tracking branches, and hands UI changes to kobui-sync.sh.
# The first time it sees a branch it only records it, so old history is never re-synced.
set -u
AUTO="$(cd "$(dirname "$0")" && pwd)"
APPS="${KOBUI_APPS_DIR:-$HOME/Claude Apps}"
SEEN="$HOME/Library/Application Support/KobUI-sync/seen"
mkdir -p "$SEEN"
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$PATH"
UI_FILES='\.(html?|jsx?|tsx?|mjs|css|vue|svelte|swift|cpp|h|mm|m|json)$'

for repo in "$APPS"/*/; do
  repo="${repo%/}"
  [ -e "$repo/.git" ] || continue
  case "$repo" in */KobUI|*RD-8*|*rd8*|*Revival*) continue;; esac       # the library itself; confidential RD-8
  git -C "$repo" remote -v 2>/dev/null | grep -qiE 'rd8|rd-8|revival' && continue
  git -C "$repo" for-each-ref --format='%(refname) %(objectname)' refs/remotes | while read -r ref sha; do
    case "$ref" in */HEAD) continue;; esac
    key=$(printf '%s %s' "$repo" "$ref" | shasum | cut -c1-16)
    old=$(cat "$SEEN/$key" 2>/dev/null)
    [ "$old" = "$sha" ] && continue
    echo "$sha" > "$SEEN/$key"
    [ -z "$old" ] && continue                                  # first sight: just remember it
    git -C "$repo" merge-base --is-ancestor "$old" "$sha" 2>/dev/null || continue   # rewritten history: skip
    range="$old..$sha"
    git -C "$repo" log --name-only --format= "$range" 2>/dev/null | grep -qiE "$UI_FILES" || continue
    remote=${ref#refs/remotes/}; branch=${remote#*/}; remote=${remote%%/*}
    "$AUTO/kobui-sync.sh" "$repo" "$remote" "$branch" "$sha" "$range"
  done
done
