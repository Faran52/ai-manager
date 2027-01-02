# LintelJS project

- Open work is in this repo's own ledger: `led -p ai-manager`.
- Follow the `linteljs` skill (from the linteljs plugin) for project structure, types, state, and tests.
- Read `docs/DESIGN.md` before adding a screen, a component, or any styling.
- Read `package.json` for exact scripts and dependency versions.
- Read the documentation before editing, not after a guess fails. burni-ui
  (`faran52.github.io/burni-ui`), StyleX (`stylexjs.com/docs`), Motion
  (`motion.dev/docs`) and MDN for anything CSS or DOM. Verify against it: a claim about what a
  library or the platform does needs a quote or a compiled artefact behind it.
- No workarounds. Fix the layer that owns the behaviour, using the API that owns it. A nudge that
  makes a symptom go away in the layer you happen to be looking at is not a fix, and every one of
  them so far has moved the bug rather than removed it.
- A commit runs the quick checks on the staged files. The full `pnpm check` runs in CI on every push, so do not run it before a commit.
- Run `pnpm lint:fix`, not lint without fixes.
- Never use `git stash`, `git reset`, `--no-verify`, `--amend`, `git add -A`, or `git add .`.
- Commit messages carry no `Co-Authored-By` or tool-attribution trailers.
- Default to no comments. Add one only where the reason cannot be read off the code, and keep it to one line. Count what you added before declaring work complete; a refactor adds zero.
- No em dashes in comments. Use a comma, a colon, parentheses, or a second sentence.
