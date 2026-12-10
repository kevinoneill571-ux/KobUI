# KobUI auto-sync

Whenever a push lands from any app on this Mac (made by you, Claude or Codex), KobUI picks up its new or changed UI controls by itself.

1. `git-hooks/pre-push` runs for every repo, because it is set as the global `core.hooksPath`. It never blocks or slows a push. A repo's own `.git/hooks/pre-push` still runs first.
2. If the pushed commits touch UI-type files (`.html`, `.js`, `.ts`, `.css`, `.swift`, `.cpp`, `.h` and similar), it starts `kobui-sync.sh` in the background.
3. `kobui-sync.sh` waits until the push has landed (and gives up quietly if it failed). Then it runs a headless Claude session in KobUI that:
   - reads the pushed commits, without touching that app's repo;
   - adds or extends `kernel-*` parts, the catalogue, docs and Patch Bench as the library rule says;
   - checks that the JS parses, rebuilds the Mac app, then commits and pushes KobUI.

   If nothing new is a UI control, it changes nothing.
4. A Mac notification says what was added. Logs are in `~/Library/Logs/KobUI-sync/`.

**Skipped:** pushes from KobUI itself, from the sync job's own pushes, and from anything named RD-8 / Revival (confidential).

**Rules for the headless session:** it may only edit inside KobUI, and run read-only git in the app repo, plus git, `./mac/install.sh` and a JS syntax check in KobUI. Anything else is refused.

## One-time setup

```bash
./automation/install.sh
```

Background Claude runs need their own sign-in (the desktop app's sign-in isn't shared). Run this once in Terminal and follow the browser prompt:

```bash
"$(ls -d ~/Library/Application\ Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude | sort -V | tail -1)" auth login
```

Pushes made while signed out are queued in `~/Library/Application Support/KobUI-sync/pending.tsv`. Run them with:

```bash
./automation/kobui-sync.sh --pending
```

**Turn it off:** `git config --global --unset core.hooksPath`
