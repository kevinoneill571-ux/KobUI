#!/bin/bash
# KobUI push watcher. Run every 3 minutes by the LaunchAgent (see install.sh).
# Asks GitHub which of the user's repos got new pushes, so it sees every push wherever it was made
# (Claude, Codex's own folders, Terminal, another Mac). For branches whose new commits touch UI-type
# files it keeps a copy of the repo in Application Support and hands the commits to kobui-sync.sh.
# - The first time it sees a branch it only records it, so old history is never re-synced; but a repo
#   created in the last day is synced in full, so brand-new apps and plugins are picked up.
# - Skips KobUI itself, anything named RD-8 / Revival (confidential), private repos (KobUI is public), and the
#   repos named in skip.txt in the state folder, one name per line. That list is kept there because KobUI is public.
set -u
AUTO="$(cd "$(dirname "$0")" && pwd)"
STATE="$HOME/Library/Application Support/KobUI-sync"
SEEN="$STATE/seen-gh"; MIRRORS="$STATE/mirrors"; DONE="$STATE/done"
mkdir -p "$SEEN" "$MIRRORS" "$DONE"
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
UI_FILES='\.(html?|jsx?|tsx?|mjs|css|vue|svelte|swift|cpp|h|mm|m|json)$'
now=$(date +%s)
iso2s() { date -j -u -f "%Y-%m-%dT%H:%M:%SZ" "$1" +%s 2>/dev/null || echo 0; }

command -v gh >/dev/null || { echo "gh not found" >&2; exit 0; }
last_poll=$(cat "$STATE/last-poll" 2>/dev/null || echo "")
gh api "/user/repos?per_page=100&sort=pushed&affiliation=owner" \
   --jq '.[] | [.full_name, .private, .pushed_at, .created_at, .clone_url] | @tsv' 2>/dev/null > "$STATE/repos.tsv" || exit 0
date -u +%Y-%m-%dT%H:%M:%SZ > "$STATE/last-poll"

while IFS=$'\t' read -r -u 3 full private pushed created url; do
  name=${full#*/}
  case "$name" in KobUI|*RD-8*|*rd8*|*rd-8*|*Revival*|*revival*) continue;; esac
  grep -qxF -- "$name" "$STATE/skip.txt" 2>/dev/null && continue
  [ "$private" = "true" ] && continue
  # nothing pushed since the last poll (a minute of slack for clock skew)
  [ -n "$last_poll" ] && [ "$(iso2s "$pushed")" -lt $(( $(iso2s "$last_poll") - 60 )) ] && continue
  new_repo=0; [ $(( now - $(iso2s "$created") )) -lt 86400 ] && new_repo=1

  gh api "/repos/$full/branches?per_page=100" --jq '.[] | [.name, .commit.sha] | @tsv' 2>/dev/null |
  while IFS=$'\t' read -r branch sha; do
    key="$name __ $branch"; key=${key//\//_}
    old=$(cat "$SEEN/$key" 2>/dev/null)
    [ "$old" = "$sha" ] && continue
    if [ -z "$old" ] && [ $new_repo = 0 ]; then echo "$sha" > "$SEEN/$key"; continue; fi   # old repo, first sight
    [ -e "$DONE/$sha" ] && { echo "$sha" > "$SEEN/$key"; continue; }

    mirror="$MIRRORS/$name"
    if [ -d "$mirror" ]; then git -C "$mirror" fetch -q origin '+refs/heads/*:refs/heads/*' 2>/dev/null
    else git clone -q --bare --filter=blob:none "$url" "$mirror" 2>/dev/null || continue; fi
    git -C "$mirror" cat-file -e "$sha" 2>/dev/null || continue           # not fetched yet: retry next poll

    if [ -n "$old" ] && git -C "$mirror" merge-base --is-ancestor "$old" "$sha" 2>/dev/null; then range="$old..$sha"
    elif [ -n "$old" ]; then echo "$sha" > "$SEEN/$key"; continue           # rewritten history: skip
    else range="$sha"; fi                                                  # brand-new repo: all of it
    echo "$sha" > "$SEEN/$key"
    git -C "$mirror" log --name-only --format= "$range" 2>/dev/null | grep -qiE "$UI_FILES" || continue
    KOBUI_SYNC_NOW=1 "$AUTO/kobui-sync.sh" "$mirror" origin "$branch" "$sha" "$range" < /dev/null; touch "$DONE/$sha"
  done
done 3< "$STATE/repos.tsv"
