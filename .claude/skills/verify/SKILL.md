---
name: verify
description: The user pass before a pull request. Use when a card that changes anything users see is built, before asking about or opening its PR. Screenshots at 375 and 1280 px, an honest look, numbered fixes for the owner to pick.
---

# User pass

Use the app as one of its users would, then tell the owner what you saw. The specs say whether it works; this says whether
it's good. Skip it only when nothing users see changed, and say so.

**This never opens the pull request.** "Go" to build isn't "open the PR", and neither is picking fixes.

## 1. Take the screenshots

From the repo root (first time in a session: `cd tests && npm ci`):

```sh
node .claude/skills/verify/shots.mjs --out /mnt/project-files/<card> --tabs lineup,scoreboard
```

It starts its own server and saves `<name>-<tab>-375.png` and `<name>-<tab>-1280.png`. It also reports page errors and
any tab that scrolls sideways. The options are at the top of `shots.mjs`. Cover:

- **What changed**, in each state it can be in: empty (`--empty`), normal, error, and the longest names and numbers. Reach
  a state with `--steps file.mjs` (click, stub a route, scroll to the part); keep that file out of the repo.
- **The screens around it**, since a new row pushes others down.
- **The owner's real leagues**, for a Lineup Strategist change: `--backup <file> --league "<name>"`. Uploads are in
  `/mnt/project-files/uploads/hearth/` with no file names; the backup is the newest file starting with `"app": "MLS"`. It
  uses live Sleeper data, so the week is the real one. Player photos show as initials in a cloud session.

The repo is public. Backups and screenshots of real leagues stay in `/mnt/project-files/`: never commit them or put them on
GitHub.

## 2. Look at every one

Open each PNG and read it, the phone first (most users are on one). Then use the feature start to finish, counting taps.

- **Looks:** aligned, evenly spaced, nothing cut off, wrapped badly or too faint; matches the cards beside it.
- **Feels:** you can tell what to tap; something visibly happens when you do; Back and switching leagues do what you'd expect.
- **Clunky:** extra taps, repeated words, jumps, a wall of text, a control far from what it changes.
- **Helpful:** would someone setting a lineup on Sunday morning notice it and use it? Is anything missing, or not needed?

Fix plain mistakes (a typo, an overflow) yourself and take the shot again. Everything else is the owner's call.

## 3. Report

Post one message, with the phone and desktop screenshots attached:

1. Your honest take in a sentence or two, weak points included.
2. Numbered fixes, best first, five at most: what a user would notice, and what you'd do. Mark the ones you recommend.
3. "Which would you like?" If there's nothing worth fixing, say that instead of inventing some.

Build the ones picked, retake those screenshots, and list what was picked and what wasn't in the card's LOG entry. Then
wait for the owner to ask for the pull request (`CLAUDE.md`, "Before pushing").
