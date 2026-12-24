#!/bin/bash
# KobUI auto-sync. Started in the background by the global pre-push hook, or by hand:
#   kobui-sync.sh <repo> <remote> <branch> <sha> <range>   sync one push
#   kobui-sync.sh --pending                                 run pushes queued while Claude was signed out
# After the push lands, a headless Claude session adds or extends the matching kernels in KobUI,
# rebuilds the Mac app, commits and pushes KobUI, then shows a notification.
set -u
KOBUI="$(cd "$(dirname "$0")/.." && pwd)"
STATE="$HOME/Library/Application Support/KobUI-sync"
LOGS="$HOME/Library/Logs/KobUI-sync"
QUEUE="$STATE/pending.tsv"
LOCK="$STATE/lock"
mkdir -p "$STATE" "$LOGS"
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
export KOBUI_SYNC=1   # the hook ignores pushes made by this job

notify() { osascript -e "display notification \"${2//\"/\'}\" with title \"KobUI sync\" subtitle \"${1//\"/\'}\"" >/dev/null 2>&1; }

find_claude() {
  command -v claude && return
  local c
  c=$(ls -d "$HOME/Library/Application Support/Claude/claude-code/"*/*/claude.app/Contents/MacOS/claude 2>/dev/null | sort -V | tail -1)
  [ -x "$c" ] && { echo "$c"; return; }
  c="$HOME/Library/Application Support/Claude/claude-code-fixed/a/claude.app/Contents/MacOS/claude"
  [ -x "$c" ] && echo "$c"
}

run_one() {   # repo remote branch sha range
  local repo="$1" remote="$2" branch="$3" sha="$4" range="$5" name log claude out
  name=$(basename "$repo")
  grep -qxF -- "$name" "$STATE/skip.txt" 2>/dev/null && return   # skipped like in kobui-watch.sh; this covers pushes queued earlier
  log="$LOGS/$(date +%Y%m%d-%H%M%S)-${name// /_}.log"
  claude=$(find_claude)
  if [ -z "$claude" ] || ! "$claude" auth status >/dev/null 2>&1; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$repo" "$remote" "$branch" "$sha" "$range" >> "$QUEUE"
    notify "$name" "Queued: Claude isn't signed in for background runs. See KobUI/automation/README.md."
    return
  fi
  local prompt="A push just landed in the app at \"$repo\" (\"$name\"), commits $range on branch $branch.

Follow the \"Keep the KobUI component library in step with my apps\" rule from my instructions. You are working in KobUI ($KOBUI).
1. Read what those commits changed: git -C \"$repo\" log -p $range (read only; never edit, commit or push in that repo).
2. Decide whether they add a new UI control or feature, or give an existing one a new ability. Skip pure logic, audio, data, build or style-only tweaks.
   If nothing qualifies, or KobUI already has it (check components/, index.html, bench/ and maps/app-maps.js, and git log in KobUI), change nothing.
3. Otherwise add or extend the kernels exactly as the rule says: components/kernel-<name>.js with its static meta (kind, does, apps naming \"$name\", events; the README kernel tables are written from it, never by hand), catalogue entry in index.html, and the Patch Bench: a Basic kernels tray entry in bench/kernels.js, plus the app's Kob preset in bench/kobs.js if it has one.
   Also keep the app's map in maps/app-maps.js true: if the commits add, remove, rename or reorder a control, or change what feeds what, update that app's entry (its stages, nodes and links; the file's header explains the format). A new app gets a new entry. A map-only change is enough reason to commit even when no kernel changed.
4. Check every JS file you touched parses: osascript -l JavaScript -e 'new Function(\$.NSString.stringWithContentsOfFileEncodingError(\"<path>\", 4, null).js)'. For HTML pages, check the inline <script> the same way if you changed it.
   Then run ./tools/catalogue.sh to rewrite the README tables; ./tools/catalogue.sh --check must end with Catalogue OK.
5. Run ./mac/install.sh --no-shortcut, then git add, commit (message names the app and the kernels) and git push in KobUI.
Never copy anything from RD-8 Revival. Finish with exactly one line: what you added, or \"No KobUI changes needed: <reason>\"."

  {
    echo "== $(date) $name $range"
    cd "$KOBUI" && "$claude" -p "$prompt" --max-turns 80 \
      --add-dir "$repo" \
      --allowedTools "Read" "Glob" "Grep" \
        "Edit(/$KOBUI/**)" \
        "Bash(git -C:*)" "Bash(git status:*)" "Bash(git diff:*)" "Bash(git log:*)" "Bash(git show:*)" \
        "Bash(git add:*)" "Bash(git commit:*)" "Bash(git push:*)" \
        "Bash(./mac/install.sh:*)" "Bash(./tools/catalogue.sh:*)" "Bash(osascript -l JavaScript:*)" "Bash(ls:*)" "Bash(grep:*)" "Bash(cat:*)" "Bash(head:*)" "Bash(sed -n:*)" "Bash(wc:*)"
    echo "== exit $?"
  } > "$log" 2>&1
  out=$(grep -v '^== ' "$log" | grep -v '^\s*$' | tail -1)
  notify "$name" "${out:-Finished. Log: $log}"
}

# one sync at a time
until mkdir "$LOCK" 2>/dev/null; do
  pid=$(cat "$LOCK/pid" 2>/dev/null); [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null && rm -rf "$LOCK"
  sleep 5
done
echo $$ > "$LOCK/pid"; trap 'rm -rf "$LOCK"' EXIT

if [ "${1:-}" = "--pending" ]; then
  [ -s "$QUEUE" ] || { echo "Nothing queued."; exit 0; }
  mv "$QUEUE" "$QUEUE.run"
  while IFS=$'\t' read -r repo remote branch sha range; do run_one "$repo" "$remote" "$branch" "$sha" "$range"; done < "$QUEUE.run"
  rm -f "$QUEUE.run"; exit 0
fi

repo="$1" remote="$2" branch="$3" sha="$4" range="$5"
# wait (up to 3 minutes) for the push to land; give up quietly if it failed (the watcher passes KOBUI_SYNC_NOW: already landed)
[ -n "${KOBUI_SYNC_NOW:-}" ] || for i in $(seq 36); do
  sleep 5
  [ "$(git -C "$repo" rev-parse -q --verify "refs/remotes/$remote/$branch" 2>/dev/null)" = "$sha" ] && break
  git -C "$repo" ls-remote "$remote" "refs/heads/$branch" 2>/dev/null | grep -q "^$sha" && break
  [ "$i" = 36 ] && exit 0
done
run_one "$repo" "$remote" "$branch" "$sha" "$range"
