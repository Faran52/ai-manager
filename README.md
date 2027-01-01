# AI Manager

**English** ·
[العربية](docs/readme/README.ar.md) ·
[日本語](docs/readme/README.ja.md) ·
[한국어](docs/readme/README.ko.md) ·
[简体中文](docs/readme/README.zh-CN.md) ·
[繁體中文](docs/readme/README.zh-TW.md)

A fast, local-first viewer for AI coding-session history. Reads transcripts
straight off disk: no daemon, no account, no telemetry.

A desktop app built with [Electron](https://www.electronjs.org/) and React.

![Session transcript with expandable tool cards](docs/screenshots/en/sessions.jpg)

## Supported agents

| Agent | Reads | Tool calls |
|---|---|---|
| Claude Code | `~/.claude/projects` JSONL | yes |
| Codex CLI | `~/.codex` JSONL | yes |
| GitHub Copilot | VS Code `chatSessions` journals | yes |
| Cursor | `state.vscdb` (`cursorDiskKV`) | yes |
| Antigravity CLI | `~/.gemini/antigravity-cli` brain transcripts | step markers |
| CodeBuddy Code | `~/.codebuddy/projects` JSONL | yes |
| Pi | `~/.pi/agent/sessions` JSONL | yes |
| oh-my-pi | `~/.omp/agent/sessions` JSONL | yes |

Every agent normalises into one timeline model, so the viewer looks the same
whichever tool produced the session.

## Screenshots

| Analytics | Agent health |
|---|---|
| ![Token and tool analytics](docs/screenshots/en/analytics.jpg) | ![Per-agent setup](docs/screenshots/en/health.jpg) |

## Install

Download the build for your platform from the
[latest release](https://github.com/Faran52/ai-manager/releases/latest).

Builds are not signed with a paid Developer ID, so the OS quarantines the
download until you clear it once. The file is fine; the OS just distrusts
publishers who have not paid for a certificate.

- **macOS.** Clear the quarantine flag, then open the app normally:
  ```bash
  xattr -dr com.apple.quarantine "/Applications/AI Manager.app"
  ```
  Use `sudo` if the app is in `/Applications` and your account is not an
  administrator, or move it to `~/Applications` first. The GUI route is
  **System Settings → Privacy & Security → Open Anyway**, under the notice that
  appears after the first blocked launch.
- **Windows.** SmartScreen shows *Windows protected your PC* → *More info* →
  *Run anyway*.
- **Linux.** `chmod +x AIManager-linux.AppImage`, then run it.

A build you compiled yourself never carries the quarantine flag, so it skips
all of this.

On macOS this is a one-time step. The app installs its own updates rather than
handing them to Squirrel, which would refuse an unsigned bundle, so every later
version arrives through a download the app made itself and carries no quarantine
flag to clear. Each release is still checked against the sha512 its own
`latest-mac.yml` publishes before it replaces anything.

## Develop

```bash
pnpm install

pnpm dev            # the app with hot reload
pnpm check          # lint, stylelint, types, tests (100%), build
pnpm desktop        # build once, then launch it
```

Structure is the LintelJS layout, with
[`SKILL.md`](https://github.com/Faran52/linteljs/blob/main/packages/create/templates/project/plugins/linteljs/skills/linteljs/SKILL.md) as the contract:

```
electron/             main process, preload, and the worker that reads the disk
src/
  windows/              one HTML page and entry per window
  components/ui/        primitives
  components/features/  app-shell, sidebar, session-viewer, analytics, ...
  lib/services/         on-disk readers, one <domain>Service.ts per folder
  lib/apis/             message contracts, request handlers, typed client
  i18n/                 runtime, config, locale namespaces
```

Data flows `window → preload → worker → service → on-disk histories`.
No port is opened; a domain is reached only through its
`@services/<domain>` facade, which lint enforces.

## Features

- Projects and chats browsing with filters and custom titles
- Rich transcript rendering: markdown, syntax-highlighted code, collapsible
  thinking, per-tool cards with unified diffs, todo lists, images, stdout/stderr
- Agent-sidechain toggle, incremental paging
- Cross-project full-text search with jump-to-message
- Token analytics per project: activity by day, models, tools, biggest chats and
  an estimated cost
- See the disk space agents hold, and free what they can rebuild
- Agent health: hooks, plugins, MCP servers, rules and trust
- Export sessions as Markdown or JSON
- Six UI languages including right-to-left Arabic with a mirrored layout
- Flat or glass look, six accent colours and one of your own
- Dark / light / system theme, keyboard search (`/`, ⌘K)
- Update checks against a signed release feed ([RELEASE.md](RELEASE.md))

## Internationalisation

A language is a folder under `src/i18n/locales/<lang>/` plus one line in
`src/i18n/config.ts`. Set `dir: 'rtl'` and the layout mirrors itself, because
the styles use logical properties (`marginInlineStart`, `paddingInlineEnd`,
`textAlign: 'start'`). A test asserts every language ships the same keys with nothing blank.

## License

[MIT](LICENSE)
