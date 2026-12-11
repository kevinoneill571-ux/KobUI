# KobUI auto-sync

Whenever a push lands on GitHub from any of your app or plugin repos (made by you, Claude or Codex), KobUI picks up its new or changed UI controls by itself, within a few minutes.

1. A LaunchAgent runs `kobui-watch.sh` every 3 minutes and at login. It asks GitHub (with `gh`) which of your repos got new pushes, so it sees every push wherever it was made: Claude, Codex's own `~/Documents/Codex` folders, Terminal, or another Mac. For a repo with new commits it keeps a copy in `~/Library/Application Support/KobUI-sync/mirrors/`. The first time it sees a repo it only records where things stand, so old history isn't re-synced. The exception is a repo created in the last day, which is synced in full so brand-new apps and plugins are picked up.
2. If the new commits touch UI-type files (`.html`, `.js`, `.ts`, `.css`, `.swift`, `.cpp`, `.h` and similar), it hands them to `kobui-sync.sh`. A commit already synced from another copy is not synced again.
3. `kobui-sync.sh` runs a headless Claude session in KobUI that:
   - reads the pushed commits, without touching that app's repo;
   - adds or extends `kernel-*` parts, the catalogue, docs and Patch Bench as the library rule says;
   - checks that the JS parses, rebuilds the Mac app, then commits and pushes KobUI.

   If nothing new is a UI control, it changes nothing.
4. A Mac notification says what was added. Logs are in `~/Library/Logs/KobUI-sync/`.

**Skipped:** KobUI itself, anything named RD-8 / Revival (confidential), and **private repos** (KobUI is public, so private or contract work never flows into it).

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

**Turn it off:** `./automation/install.sh --off`

Earlier versions used a global git `pre-push` hook, then a scan of local folders. The hook missed pushes made from Codex's sandbox, and macOS blocks background jobs from reading `~/Documents`, where Codex works, so the watcher now asks GitHub instead.
