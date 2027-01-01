// Byte-level markers the Claude Code JSONL format is scanned with.
export const TIMESTAMP_PREFIX = '"timestamp":"';
export const SUMMARY_MARKER = '"type":"summary"';
export const TITLE_MARKER = '"customTitle"';
export const USER_MARKER = '"type":"user"';
export const ASSISTANT_MARKER = '"type":"assistant"';
export const SIDECHAIN_MARKER = '"isSidechain":true';
export const CWD_PREFIX = '"cwd":"';
export const BRANCH_PREFIX = '"gitBranch":"';
// The leading quote keeps this off `"parentUuid":"` and `"leafUuid":"`.
export const UUID_PREFIX = '"uuid":"';
export const NEWLINE = 10;
// Enough of the text before a stopping point to tell a grown transcript from a replaced one.
export const ANCHOR_BYTES = 256;
export const READ_BYTES = 4 * 1024 * 1024;
export const JSONL_SUFFIX = '.jsonl';

/*
 * Dependency and build directories cannot hold agent history and hold most of the
 * files, so pruning them is the difference between a one-second scan and not.
 */
export const SKIPPED_SCAN_DIRS: ReadonlySet<string> = new Set([
  '.cache',
  '.git',
  '.gradle',
  '.next',
  '.nuxt',
  '.pnpm',
  '.pnpm-store',
  '.svelte-kit',
  '.terraform',
  '.tox',
  '.turbo',
  '.venv',
  '__pycache__',
  'bower_components',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'pnpm-store',
  'Pods',
  'target',
  'venv',
  'vendor',
]);

// One file per session, so this covers a long history of them.
export const COPILOT_CACHED_SESSIONS = 2_048;

export const COPILOT_WORKSPACE_DEPTH = 3;

export const COPILOT_CHAT_SESSIONS_DIR = 'chatSessions';

export const COPILOT_REQUESTS_KEY = 'requests';

export const COPILOT_RESPONSE_KEY = 'response';

export const COPILOT_TOOL_NAMES = new Map<string, string>([
  ['copilot_readFile', 'Read'],
  ['copilot_replaceString', 'Edit'],
  ['copilot_multiReplaceString', 'MultiEdit'],
  ['run_in_terminal', 'Bash'],
  ['copilot_findFiles', 'Glob'],
  ['copilot_findTextInFiles', 'Grep'],
  ['copilot_fetchWebPage', 'WebFetch'],
  ['vscode_fetchWebPage_internal', 'WebFetch'],
  ['manage_todo_list', 'TodoWrite'],
]);

export const COPILOT_LINK_PATTERN = /\]\(([^)\s]+)\)/u;

export const COPILOT_INCLUDE_PATTERN = /\(`([^`]*)`\)/u;

export const COPILOT_BACKTICK_PATTERN = /`([^`]*)`/gu;

export const COPILOT_URL_PATTERN = /https?:\/\/[^\s`)\]]+/iu;

export const COPILOT_FILE_URL_PREFIX = 'file://';

export const COPILOT_TRAILING_PUNCTUATION = new Set([
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  ')',
]);

export const ANTIGRAVITY_BRAIN = 'brain';

export const ANTIGRAVITY_CONVERSATIONS = 'conversations';

export const ANTIGRAVITY_MANIFEST = 'manifest.json';

export const ANTIGRAVITY_TASK = 'task.md';

export const ANTIGRAVITY_UNPLACED = 'unplaced';

/* Read in this order: the first heading found is the session's label. */
export const ANTIGRAVITY_ARTIFACTS = [
  'task.md',
  'implementation_plan.md',
  'walkthrough.md',
];

/*
 * The tool phrases Antigravity writes into a conversation's protobuf as plain text.
 * The phrase is the handle: the enum around it has no published schema.
 */
export const ANTIGRAVITY_TOOL_PHRASES: readonly (readonly [string, string])[] = [
  ['opening url', 'BrowserOpenUrl'],
  ['getting dom', 'BrowserGetDom'],
  ['getting console logs', 'BrowserGetConsoleLogs'],
  ['clicking', 'BrowserClick'],
  ['taking screenshot', 'BrowserScreenshot'],
  ['scrolling mouse wheel', 'BrowserScrollMouseWheel'],
];

export const ANTIGRAVITY_PRINTABLE_MIN = 32;

export const ANTIGRAVITY_PRINTABLE_MAX = 126;

export const ANTIGRAVITY_SPACE = 32;

export const ANTIGRAVITY_KEPT = new Set([
  9,
  10,
  13,
]);

export const CODEX_PATCH_OPEN = '*** Begin Patch';

export const CODEX_PATCH_CLOSE = '*** End Patch';

export const CODEX_FILE_HEADER = /^\*\*\* (?:Add|Update|Delete) File: /u;

export const CODEX_HELPER = /\btools\.([A-Za-z_$][\w$]*)\s*\(/u;

export const CODEX_SHELL_FIELD = /[{,]\s*["']?(?:cmd|command)["']?\s*:\s*/gu;

// A "key": "value" pair from a JSON argument blob or an embedded object literal.
// A value holding an escaped quote is cut at it, fine for a display row.
export const CODEX_JSON_PAIR = /"([A-Za-z_$][\w$]*)"\s*:\s*"([^"]*)"/gu;

export const CODEX_ROW_LIMIT = 300;

export const CODEX_ESCAPES = new Map([
  ['n', '\n'],
  ['t', '\t'],
  ['r', '\r'],
]);
