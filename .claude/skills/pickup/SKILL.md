---
name: pickup
description: Use at the start of a new ai-manager session or after /clear, to resume the work from the ledger without the user retelling anything.
---

## State, loaded when this skill runs

Queue, in order:

!`led -p ai-manager find '' 2>/dev/null || true`

Now:

!`led -p ai-manager show NOW-AM 2>/dev/null || true`

!`git status -sb | head -5; git log --oneline -6; git worktree list`

!`gh run list --limit 6 2>/dev/null || true`

## Steps

1. Compare the commits, the CI runs and any live agents (ListAgents) with the state above. Where they disagree, the
   commits win: correct the row (`led -p ai-manager set ID state=... next=...` or `done ID`).
2. Open the top row with `led -p ai-manager show ID`, read the rulings of its topic (`led -p ai-manager topic NAME`), and start it
   unless it waits on the user.
3. Reply in two lines: what runs now, and what comes next or waits on the user.
