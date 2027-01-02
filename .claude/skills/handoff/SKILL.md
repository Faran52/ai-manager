---
name: handoff
description: Use in ai-manager before /clear, a compaction or a task switch, or when the user closes the chat, so the next session resumes without anything being retold.
---

1. Gather the facts: `git status -sb`, `git log --oneline -10`, `git worktree list`, the CI runs, and live agents
   (ListAgents).
2. Bring the rows in line: `led -p ai-manager done ID` for what the commits finished, `set ID state=... next=...` for the
   rest, each field written whole, `add` for new open work. Update `NOW-AM`. Hashes come from `git log`.
3. Run `led -p ai-manager stale` and look at each row it lists before changing it. Every running agent and pending
   question has a row.
4. Agents still running report only to this session, so suggest a compaction, never /clear. With none running, suggest
   /clear, then `/pickup`.
5. Tell the user in one line that it is saved and which of the two fits.
