#!/bin/bash
# KobUI "Apply to app": turns an experiment from the Patch Bench into real code in that app's repo.
# Started by the KobUI Mac app, one job folder per experiment (it writes job.json there first):
#   kobui-apply.sh apply   <jobdir>   a headless Claude writes, builds and tests the change on a new branch
#                                     (in a separate worktree, so your own checkout is never touched)
#   kobui-apply.sh merge   <jobdir>   ONLY after the person confirmed "Are you sure?": merge into main,
#                                     update their copy if it's clean, rebuild and install
#   kobui-apply.sh discard <jobdir>   throw the branch (and its pull request) away
# Progress goes to <jobdir>/status.json, which the app shows as it changes.
set -u
KOBUI="$(cd "$(dirname "$0")/.." && pwd)"
[ -d "$KOBUI/samples" ] || KOBUI="$HOME/Claude Apps/KobUI"       # when run from inside KobUI.app
APPS="${KOBUI_APPS_DIR:-$HOME/Claude Apps}"
SUPPORT="$HOME/Library/Application Support/KobUI"
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
export KOBUI_SYNC=1

CMD="$1"; JOB="$2"
WORK="$JOB/work"; RENDERS="$SUPPORT/renders/$(basename "$JOB")"
LOG="$JOB/log.txt"
exec >>"$LOG" 2>&1
echo "== $(date) $CMD"

# status.json: merge the given key=value pairs into it (values are JSON)
status() { /usr/bin/python3 - "$JOB/status.json" "$@" <<'PY'
import json, sys, os
p = sys.argv[1]
d = json.load(open(p)) if os.path.exists(p) else {}
for kv in sys.argv[2:]:
    k, v = kv.split('=', 1)
    d[k] = json.loads(v)
tmp = p + '.tmp'; json.dump(d, open(tmp, 'w'), indent=1); os.replace(tmp, p)
PY
}
js() { /usr/bin/python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$1"; }
job() { /usr/bin/python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); v=d.get(sys.argv[2]); print("" if v is None else (v if isinstance(v,str) else json.dumps(v)))' "$JOB/job.json" "$1"; }
st() { /usr/bin/python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); v=d.get(sys.argv[2]); print("" if v is None else (v if isinstance(v,str) else json.dumps(v)))' "$JOB/status.json" "$1"; }
res() { /usr/bin/python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); v=d.get(sys.argv[2]); print("" if v is None else (v if isinstance(v,str) else json.dumps(v)))' "$JOB/result.json" "$1" 2>/dev/null; }
fail() { status state='"failed"' error="$(js "$1")"; notify "$(job name)" "$1"; echo "FAILED: $1"; exit 1; }
step() { status step="$1"; echo "-- step $1"; }
notify() { osascript -e "display notification \"${2//\"/\'}\" with title \"KobUI\" subtitle \"${1//\"/\'}\"" >/dev/null 2>&1; }

find_claude() {
  command -v claude && return
  local c
  c=$(ls -d "$HOME/Library/Application Support/Claude/claude-code/"*/*/claude.app/Contents/MacOS/claude 2>/dev/null | sort -V | tail -1)
  [ -x "$c" ] && { echo "$c"; return; }
  c="$HOME/Library/Application Support/Claude/claude-code-fixed/a/claude.app/Contents/MacOS/claude"
  [ -x "$c" ] && echo "$c"
}

# the app's own checkout on this Mac, found by its GitHub remote (never RD-8)
find_repo() {
  local want d url
  want=$(echo "$1" | tr '[:upper:]' '[:lower:]')
  for d in "$APPS"/*/; do
    d="${d%/}"
    case "$(basename "$d")" in RD-8*|KobUI) continue ;; esac
    url=$(git -C "$d" remote get-url origin 2>/dev/null | tr '[:upper:]' '[:lower:]') || continue
    url="${url%.git}"
    [ "${url##*/}" = "$want" ] && { echo "$d"; return; }
  done
}

NAME=$(job name); REPO_NAME=$(job repo)
REPO=$(find_repo "$REPO_NAME")
[ -n "$REPO" ] || fail "Couldn't find $NAME ($REPO_NAME) in ~/Claude Apps."
case "$REPO" in *RD-8*) fail "RD-8 Revival is off limits." ;; esac
BASE=$(git -C "$REPO" symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null); BASE="${BASE#origin/}"; BASE="${BASE:-main}"

case "$CMD" in
# ------------------------------------------------------------------ apply
apply)
  step 0
  git -C "$REPO" fetch -q origin "$BASE" || fail "Couldn't reach GitHub for $NAME."
  BRANCH="kob/$(job slug)"
  n=2; while git -C "$REPO" show-ref -q --verify "refs/heads/$BRANCH" || git -C "$REPO" ls-remote --exit-code -q origin "refs/heads/$BRANCH" >/dev/null 2>&1; do BRANCH="kob/$(job slug)-$n"; n=$((n+1)); done
  rm -rf "$WORK"
  git -C "$REPO" worktree add -q -b "$BRANCH" "$WORK" "origin/$BASE" || fail "Couldn't make a working copy of $NAME."
  status repo_dir="$(js "$REPO")" base="$(js "$BASE")" branch="$(js "$BRANCH")"
  # commits carry the same author as the app's own history (not this Mac's host name)
  export GIT_AUTHOR_NAME="$(git -C "$REPO" log -1 --format=%an "origin/$BASE")" GIT_AUTHOR_EMAIL="$(git -C "$REPO" log -1 --format=%ae "origin/$BASE")"
  export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
  mkdir -p "$RENDERS"
  CLAUDE=$(find_claude)
  { [ -n "$CLAUDE" ] && "$CLAUDE" auth status >/dev/null 2>&1; } || fail "Claude isn't signed in for background runs (see KobUI/automation/README.md)."

  step 1
  PROMPT="You are working in a fresh git worktree of the app \"$NAME\" (GitHub repo $REPO_NAME), on branch $BRANCH, made from origin/$BASE.
The person who owns it doesn't write code. In KobUI's Patch Bench they experimented with a map of this app and asked for the result to become real code:

$(job request)

Their own words: $(job notes)

The app's map in KobUI (stages, parts and cables) is in $KOBUI/maps/app-maps.js, entry key \"$(job key)\".

Do this, writing a progress line at each step with: echo 'STEP <n>' >> \"$JOB/progress.txt\"
STEP 2: read the code, then make the change in this worktree only. Keep the app's style. Change defaults, controls, the signal chain or the UI as asked. Where something is ambiguous, pick the most sensible reading and say so in notes.
STEP 3: build it and run its tests or checks (see its README). Build inside this worktree. Never overwrite the person's installed copies: for plugins turn off any copy-to-~/Library/Audio/Plug-Ins step (for example -DCOPY_PLUGIN_AFTER_BUILD=OFF, or the project's own option); if that's impossible, back up the installed copies first and put them back after. If it's an audio plugin, also render each test sound in $KOBUI/samples/*.wav through the built plugin at its default settings into $RENDERS/<same name>.wav (WAV, 44.1 kHz), using the project's own render or test tools if it has them, or a small offline render harness in a test target. Skip the renders if that would be a big job, and say why in notes.
STEP 4: commit everything on $BRANCH with a clear message (git add, git commit). Do not push, merge, open pull requests or touch any other branch or folder; KobUI does that after the person agrees.
Finally write $JOB/result.json, exactly this shape:
{\"build\": \"ok\" or \"failed\", \"tests\": \"passed\" / \"failed\" / \"none\" plus a few words, \"title\": \"short title for the change\", \"summary\": \"1-3 plain sentences for someone who doesn't code: what changed and how it will look or sound\", \"renders\": [\"beat.wav\", ...], \"open\": \"absolute path to a built .app worth trying, or null\", \"install_cmd\": \"one shell command, run from the repo root, that builds and installs this app or plugin for everyday use (as its README does), or null\", \"notes\": \"anything they should know, in plain words\"}
Never copy anything from RD-8 Revival."
  : > "$JOB/progress.txt"
  ( cd "$WORK" && "$CLAUDE" -p "$PROMPT" --max-turns 250 \
      --add-dir "$JOB" --add-dir "$RENDERS" --add-dir "$KOBUI/samples" --add-dir "$KOBUI/maps" \
      --allowedTools "Read" "Glob" "Grep" "Edit" "Write" "Bash" \
      --disallowedTools "Bash(git push:*)" "Bash(gh:*)" "Bash(git checkout main:*)" "Bash(git merge:*)" "Bash(git reset --hard:*)"
    echo "== claude exit $?" ) &
  CPID=$!
  while kill -0 $CPID 2>/dev/null; do
    s=$(grep -o 'STEP [0-9]' "$JOB/progress.txt" 2>/dev/null | tail -1 | cut -d' ' -f2)
    [ -n "$s" ] && [ "$s" != "$(st step)" ] && step "$s"
    sleep 3
  done
  wait $CPID
  [ -s "$JOB/result.json" ] || fail "Claude stopped without finishing. The log is in $LOG."
  ahead=$(git -C "$WORK" rev-list --count "origin/$BASE..HEAD" 2>/dev/null || echo 0)
  status title="$(js "$(res title)")" summary="$(js "$(res summary)")" notes="$(js "$(res notes)")" tests="$(js "$(res tests)")" \
         build="$(js "$(res build)")" open="$(js "$(res open)")" install_cmd="$(js "$(res install_cmd)")"
  rs=$(cd "$RENDERS" 2>/dev/null && ls *.wav 2>/dev/null | /usr/bin/python3 -c 'import json,sys; print(json.dumps([l.strip() for l in sys.stdin if l.strip()]))')
  status renders="${rs:-[]}"
  [ "$ahead" -gt 0 ] || fail "Claude didn't commit any change. $(res notes)"
  [ "$(res build)" = "ok" ] || fail "The build failed, so nothing was sent. $(res notes)"

  step 4
  if [ "$(job mode)" = "pr" ]; then
    git -C "$WORK" push -q -u origin "$BRANCH" || fail "Couldn't push the branch to GitHub."
    body="$(res summary)

Made in KobUI's Patch Bench from an experiment on the $NAME map.

What was asked:
$(job request)

Notes: $(res notes)
Tests: $(res tests)

🤖 Generated with [Claude Code](https://claude.com/claude-code)"
    pr=$(cd "$WORK" && gh pr create --base "$BASE" --head "$BRANCH" --title "$(res title)" --body "$body" 2>&1 | grep -Eo 'https://github.com/[^ ]+/pull/[0-9]+' | tail -1)
    [ -n "$pr" ] || fail "The branch is on GitHub, but the pull request couldn't be opened."
    status pr="$(js "$pr")"
  fi
  status state='"ready"' step=5
  notify "$NAME" "Your change is built and ready to try. Merging waits for you."
  ;;

# ------------------------------------------------------------------ merge (only after the person confirmed)
merge)
  [ "$(st state)" = "ready" ] || fail "This change isn't ready to merge."
  BRANCH=$(st branch)
  status state='"merging"' step=0
  if [ -n "$(st pr)" ]; then
    (cd "$WORK" && gh pr merge "$(st pr)" --merge) || fail "GitHub wouldn't merge the pull request. It may need updating first; open it on GitHub to see why."
    git -C "$REPO" push -q origin --delete "$BRANCH" 2>/dev/null
  else
    git -C "$WORK" fetch -q origin "$BASE"
    git -C "$WORK" rebase -q "origin/$BASE" || { git -C "$WORK" rebase --abort; fail "$NAME changed on GitHub in a way that clashes with this change. Make the experiment again from the latest version."; }
    git -C "$WORK" push -q origin "HEAD:$BASE" || fail "Couldn't push to $BASE on GitHub."
  fi
  step 1
  git -C "$REPO" fetch -q origin "$BASE"
  note=""
  if [ "$(git -C "$REPO" symbolic-ref --short HEAD 2>/dev/null)" = "$BASE" ] && [ -z "$(git -C "$REPO" status --porcelain)" ]; then
    git -C "$REPO" merge -q --ff-only "origin/$BASE" || note="Your copy in $REPO couldn't fast-forward; pull it when ready."
  else
    note="Your copy in $REPO has its own changes or another branch open, so it was left alone. Pull $BASE when you're ready."
  fi
  step 2
  ic=$(st install_cmd)
  if [ -n "$ic" ]; then
    git -C "$WORK" fetch -q origin "$BASE" && git -C "$WORK" checkout -q --detach "origin/$BASE"
    (cd "$WORK" && /bin/bash -lc "$ic") || note="$note Merged, but the rebuild and install failed; the log is in $LOG."
  fi
  git -C "$REPO" worktree remove --force "$WORK" 2>/dev/null
  git -C "$REPO" branch -D "$BRANCH" 2>/dev/null
  status state='"merged"' step=3 merge_note="$(js "$note")"
  notify "$NAME" "Merged into $BASE and reinstalled. ${note}"
  ;;

# ------------------------------------------------------------------ discard
discard)
  BRANCH=$(st branch)
  [ -n "$(st pr)" ] && (cd "$REPO" && gh pr close "$(st pr)" --delete-branch >/dev/null 2>&1)
  git -C "$REPO" worktree remove --force "$WORK" 2>/dev/null
  [ -n "$BRANCH" ] && git -C "$REPO" branch -D "$BRANCH" 2>/dev/null
  rm -rf "$RENDERS"
  status state='"discarded"'
  ;;
esac
