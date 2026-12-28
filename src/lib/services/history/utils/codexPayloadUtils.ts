import { diffLines, parseUnifiedDiff } from './diffUtils';

import type {
  AssistantTurnEntry,
  ChangedFile,
  PatchHunk,
  ToolOutcome,
} from '../types';
import type { RawToolInput } from './claudeRawUtils';
import type { CodexScan } from './codexScanUtils';

interface CodexContentPart {
  readonly text?: string | undefined;
  readonly type?: string | undefined;
}

interface CodexMcpInvocation {
  readonly server?: string | undefined;
  readonly tool?: string | undefined;
  readonly arguments?: RawToolInput | undefined;
}

interface CodexMcpOk {
  readonly content?: readonly CodexContentPart[] | undefined;
}

interface CodexMcpResult {
  readonly Ok?: CodexMcpOk | undefined;
  readonly Err?: string | undefined;
}

interface CodexFileChange {
  readonly type?: string | undefined;
  readonly content?: string | undefined;
  readonly unified_diff?: string | undefined;
}

interface CodexRepository {
  readonly branch?: string | undefined;
}

export interface CodexPayload {
  readonly arguments?: string | undefined;
  readonly call_id?: string | undefined;
  readonly content?: readonly CodexContentPart[] | undefined;
  readonly cwd?: string | undefined;
  readonly changes?: Readonly<Record<string, CodexFileChange>> | undefined;
  readonly git?: CodexRepository | undefined;
  readonly id?: string | undefined;
  readonly info?: CodexTokenInfo | undefined;
  readonly input?: string | undefined;
  readonly invocation?: CodexMcpInvocation | undefined;
  readonly model?: string | undefined;
  readonly result?: CodexMcpResult | undefined;
  readonly name?: string | undefined;
  readonly output?: string | readonly CodexContentPart[] | undefined;
  readonly role?: string | undefined;
  readonly summary?: readonly CodexContentPart[] | undefined;
  readonly type?: string | undefined;
}

interface CodexRawTokenUsage {
  readonly cached_input_tokens?: number | undefined;
  readonly cache_write_input_tokens?: number | undefined;
  readonly input_tokens?: number | undefined;
  readonly output_tokens?: number | undefined;
}

interface CodexTokenInfo {
  readonly last_token_usage?: CodexRawTokenUsage | undefined;
}

export interface CodexLine {
  readonly payload?: CodexPayload | undefined;
  readonly timestamp?: string | undefined;
  readonly type?: string | undefined;
}

interface CodexCommandOutput {
  readonly output?: string | undefined;
}

// A patch_apply_end event ids itself from a different namespace than the call
// it belongs to (exec-1 against call-1), so it has no callId to match on.
export interface PendingPatch {
  readonly callId: string | undefined;
  readonly patch: readonly PatchHunk[] | undefined;
  readonly changed: readonly ChangedFile[] | undefined;
}

export const isCodexLine = (value: unknown): value is CodexLine => {
  return typeof value === 'object' && value !== null;
};

// Any other JSON shape keeps its raw string: reading .output off it loses the lot.
const isCommandOutput = (value: unknown): value is CodexCommandOutput => {
  return typeof value === 'object'
    && value !== null
    && 'output' in value
    && typeof value.output === 'string';
};

export const parsedJson = (text: string): object | undefined => {
  try {
    const parsed: unknown = JSON.parse(text);

    return typeof parsed === 'object' && parsed !== null ? parsed : undefined;
  }
  catch {
    return undefined;
  }
};

export const textContent = (payload: CodexPayload): string => {
  return (payload.content ?? [])
    .flatMap((part) => {
      const pair = part.text == null ? [] : [part.text];
      return pair;
    })
    .join('\n\n');
};

/*
 * Codex reports a failed run in its runner banner, not a status field: success ends
 * with an Output: line, failure often stops at Script error:. Both are stripped.
 */
const CODEX_RUNNER_BANNER = /^Script (?:completed|failed|error)[\s\S]*?\nOutput:[ \t]*\n?/u;

const CODEX_ERROR_BANNER = /^Script (?:failed|error):?[ \t]*\n?/u;

const rawOutput = (payload: CodexPayload): string => {
  if (typeof payload.output === 'string') {
    return payload.output;
  }

  return (payload.output ?? [])
    .flatMap((part) => {
      const pair = part.text == null ? [] : [part.text];
      return pair;
    })
    .join('\n');
};

const outputContent = (payload: CodexPayload): string => {
  return rawOutput(payload)
    .replace(CODEX_RUNNER_BANNER, '')
    .replace(CODEX_ERROR_BANNER, '')
    .trim();
};

const outputFailed = (payload: CodexPayload): boolean => {
  const trimStart = rawOutput(payload).trimStart();
  return /^Script (?:failed|error)\b/u.test(trimStart);
};

// A patch that named a call goes to that call alone; one that named none is
// positional and the next outcome takes it.
export const takePatch = (scan: CodexScan, payload: CodexPayload): PendingPatch | undefined => {
  const { pending } = scan;

  if (pending == null || (pending.callId != null && pending.callId !== payload.call_id)) {
    return undefined;
  }

  scan.pending = undefined;

  return pending;
};

export const outcomeFrom = (payload: CodexPayload, pending: PendingPatch | undefined): ToolOutcome => {
  const output = outputContent(payload);
  const parsed = output.length === 0 ? undefined : parsedJson(output);
  const text = isCommandOutput(parsed) ? parsed.output : (output || undefined);
  const patch = pending?.patch;
  const changed = pending?.changed;

  const toolOutcome: ToolOutcome = {
    toolUseId: payload.call_id ?? '',
    status: outputFailed(payload) ? 'error' : 'ok',
    text,
    images: [],
    ...patch == null ? {} : { patch },
    ...changed == null ? {} : { changed },
  };
  return toolOutcome;
};

// A written file has no earlier version to compare against and a removed one
// has no later version, so each is shown whole against nothing.
export const hunksOfChange = (change: CodexFileChange): readonly PatchHunk[] => {
  if (change.unified_diff != null) {
    return parseUnifiedDiff(change.unified_diff);
  }

  const content = change.content ?? '';

  if (content.length === 0) {
    return [];
  }

  return change.type === 'delete' ? diffLines(content, '') : diffLines('', content);
};

export const usageFrom = (payload: CodexPayload): AssistantTurnEntry['usage'] => {
  const usage = payload.info?.last_token_usage;

  if (usage == null) {
    return undefined;
  }

  const value: AssistantTurnEntry['usage'] = {
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheCreationTokens: usage.cache_write_input_tokens ?? 0,
    cacheReadTokens: usage.cached_input_tokens ?? 0,
  };
  return value;
};
