# Changelog

Release notes are composed from the `## <version>` section below, so every
released version needs one. The release workflow refuses to publish a tag whose
version is missing here rather than shipping empty notes.

## 0.3.0

### A desktop app only

- The app no longer runs a local web server: no port is opened, and nothing else
  on the machine can ask it for your sessions. The browser version is gone
- Theme, language, accent and the other preferences carry over by themselves

### Fewer agents, each read properly

- Eight agents are supported: Claude Code, Codex CLI, GitHub Copilot, Cursor,
  Antigravity, CodeBuddy Code, Pi and oh-my-pi. The others are gone, along with
  the generic file and SQLite readers that could only show their text. Their
  files on disk are untouched
- Pi and oh-my-pi sessions show tool calls, results, thinking, token usage and
  cost. An oh-my-pi subagent no longer appears as a session of its own
- Cursor covers both the editor and the command line agent, under one name
- The agent installer is gone

### Archives and retention are gone

- The archive manager, its retention policy and the archive actions on sessions
  are removed. Archives already on disk are left where they are, under
  `~/.ai-manager/archives`
- Settings moves from `5` to `4`

### The project list counts projects

- A worktree Claude Code has already removed stays under its repository instead
  of becoming a project of its own
- All projects counts a folder once, however many agents worked in it

### Flat or glass

- Settings has a Look: flat keeps every surface solid, glass lets the accent
  colour through the window's chrome and blurs what sits behind a menu. The six
  accents and the colour picker work with both

### One About, one Settings

- Both open in a window of their own on every platform, Windows included. The
  in-app dialog and sheet that repeated them are gone

### A title bar on Windows and Linux

- The app's own header is the title bar there too, with the system's window
  buttons drawn over it
- A menu icon at the top left holds what the macOS menu bar holds. The gear in
  the rail is gone

### Simpler analytics

- One column of figures and lists in place of the grid of cards: activity,
  models, tools and biggest sessions. Models and tools show the top five
- Analytics is about one project. The all-projects report is gone, and with no
  project picked the most recently used one shows
- Disk space, and freeing it, moved to its own pane in Settings
- Billing breakdown, pricing coverage, provider distribution, recorded usage,
  work rhythm, compute time, skills and subagents are gone
- Plugins are a plain list with a version and a switch. The estimated token and
  cost columns, and the wait for them, are gone

### Quieter Sessions

- A run of tool calls folds into one line that opens. Failed, interrupted and
  waiting calls stay visible, and a call that worked carries no badge
- Sessions are called chats throughout, and a row is its title, time, agent and
  message count
- A project opens to the agents used in it
- Ticking several chats is a mode of its own, and the boxes show only there
- Large histories open without running out of memory, and a growing chat reads
  only its new end

### Clearer Health

- Each problem comes first, with its reason in words and a button to the
  settings that fix it
- Agents are one list with a sentence each, opening to their servers, rules and
  model. Agents not set up are one line of names
- Session counts, trust badges and count chips are gone. Trust is mentioned only
  when Claude Code does not trust the project
- Plugins that ship with Claude Code no longer count as an unknown marketplace

### Renamed to AI Manager

- The scope is moving from reading history to managing agent setup, and the name
  now matches. The repository, the bundle identifier (`com.faran52.ai-manager`),
  the release artifacts and the on-disk state directory (`~/.ai-manager`) all
  moved. An existing 0.1.0 install is a separate app and does not upgrade in
  place.

### Health reads the whole machine

- Health answers for every project, not only the open one. With no project
  selected it reports the machine-level half of each agent's setup: user MCP
  servers, user rules, model auth and installed plugins. Trust and spend belong
  to one project, so neither is claimed there rather than guessed at
- The Health tab reports hook scripts that are missing or not executable,
  plugins enabled from a marketplace this machine does not know, project MCP
  servers that were never approved, and marketplace directories that no longer
  resolve

### Reveal in the file manager

- A project's right-click menu opens its folder where the OS opens things,
  named for the reader's own file manager: Reveal in Finder, Show in File
  Explorer, Show in File Manager

### Settings and empty states

- A preserved settings key shows what it holds, not just its name. A scalar
  reads as itself, an object as the names inside it, capped so a chip stays a
  chip. TOML surfaces still report a name alone, because their keys are read
  out of the text rather than parsed
- Empty states draw their icon on a tinted plate that follows the chosen
  accent, and a view that failed to load takes the error tone. The thirteen
  empty states no longer each pick their own icon size
- The Health lists of agents that are not installed, or not set up here, are
  the same card as the agents above them, with the same provider dot

### Updating

- An update download says how far it has got. The rail carries the installed
  version under the refresh button and that mark becomes a ring that fills as
  the download runs, while the banner folds the figure into its line and uses
  its own bottom edge as the track
- The install window is drawn rather than left as the packager's default, and
  says what to do when macOS refuses an unsigned build

### Faster, smaller desktop build

- The packaged app drops from 1.4 GB to about 70 MB and first launch from
  roughly twenty seconds to three: the build no longer embeds `node_modules`,
  and the unused Sharp image pipeline is gone

### Fixes

- The updater can reach the file it is told about. Every artifact carried a
  space, and a space is mangled twice and differently: the update feed replaced
  it with a hyphen, GitHub stored the asset with a dot, so the URL the app built
  from the feed was one nobody had uploaded and every update answered 404.
  Artifacts are named from the package name now, which has no space in it
- Cursor sessions are filed under the folder they were typed in, rather than all
  landing under Cursor's own storage directory
- The native menu installs on macOS only. Linux was being given the menu that
  has an outstanding fault, and keeps the in-app rail until that is found
- The storage panel no longer nests a list item inside another, which React
  flagged as a hydration error
- A tool call that made several edits at once shows all of them. Each edit is
  diffed against its own fragment, so every patch claimed to start at line one
  and they collided on the same key, which let React drop one
- Deleting an archive that is already gone answers "no such archive" rather
  than an unexpected server error, and so does saving project settings without
  a project selected

## 0.1.0

First public release.

### Reads your sessions, whichever agent wrote them

- Dedicated parsers for Claude Code, Codex CLI, GitHub Copilot and OpenCode,
  each recovering tool calls, thinking, model and token usage
- Gemini CLI and Antigravity CLI read from their own on-disk stores
- Cursor, Goose and Zed read from their SQLite stores; around twenty more agents
  render as text through the generic file parser
- Every agent normalises into one timeline model, so the viewer looks the same
  whichever tool produced the session

### Reading a session

- Markdown with syntax-highlighted code, collapsible thinking, per-tool cards
  carrying unified diffs, todo lists, images and stdout/stderr
- Message filters by participant and content type, incremental paging
- Cross-project full-text search that jumps to the message
- Export as Markdown or JSON

### Analytics

- Token and cost totals, models by request, tool call counts, activity heatmap
  and top sessions, per project

### Six languages

- English, العربية, 日本語, 한국어, 简体中文 and 繁體中文
- Arabic is right-to-left with a fully mirrored layout, and carries all six
  Arabic plural categories including the dual
- Relative timestamps come from `Intl.RelativeTimeFormat`, so they are correct
  per locale without translation keys

### Updates

- Checks a signed release feed and offers whole-artifact updates: macOS and
  Linux hand off to a helper that waits for exit, Windows hands the msi to
  `msiexec`
- The manifest is verified against an Ed25519 public key baked into the build, so
  an unsigned feed is rejected outright rather than trusted
