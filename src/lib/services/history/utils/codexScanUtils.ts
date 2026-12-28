import { appConfig } from '@config/appConfig';

import { humanPreview } from '@utils/titleUtils';

import { parseToolInput } from '../../session/utils/toolInputUtils';
import { splitUserText } from '../../session/utils/userTextUtils';

import {
  type CodexLine,
  type CodexPayload,
  hunksOfChange,
  outcomeFrom,
  type PendingPatch,
  takePatch,
  textContent,
  usageFrom,
} from './codexPayloadUtils';
import { decodeCodexTool } from './codexToolCallUtils';

import type { HistoryEntry } from '../types';

export interface CodexScan {
  actualSessionId: string;
  cwd: string;
  fallbackCwd: string;
  entries: HistoryEntry[];
  firstTimestampMs: number;
  lastTimestampMs: number;
  model: string | undefined;
  title: string | undefined;
  gitBranch: string | undefined;
  // Codex reports what a patch did as its own event, between the tool call and
  // the call's output, so this waits here for the outcome it belongs to.
  pending: PendingPatch | undefined;
  counter: number;
}

const absorbPatchApply = (scan: CodexScan, payload: CodexPayload): void => {
  const changes = Object.entries(payload.changes ?? {});
  const hunks = changes
    .flatMap(([path, change]) => {
      return hunksOfChange(change)
        .map((hunk) => {
          // Tag the hunk with its file only when the patch touched more than one, so
          // the diff can be split by file. A single-file patch names it on the card.
          const entry = changes.length > 1
            ? {
                ...hunk,
                file: path,
              }
            : hunk;
          return entry;
        });
    });
  const changed = changes
    .map(([path, change]) => {
      const entry = {
        path,
        added: change.type === 'add',
      };
      return entry;
    });

  scan.pending = {
    callId: undefined,
    patch: hunks.length > 0 ? hunks : undefined,
    changed: changed.length > 0 ? changed : undefined,
  };
};

// Codex reports an MCP call only once it has finished, one event carrying both, so
// the call and its outcome are built from the same payload rather than paired later.
const absorbMcpCall = (scan: CodexScan, payload: CodexPayload, timestamp: string): void => {
  const { invocation } = payload;

  if (invocation == null) {
    return;
  }

  scan.counter += 1;

  const uuid = `${scan.actualSessionId}-mcp-${String(scan.counter)}`;
  const tool = invocation.tool ?? 'tool';
  const callId = payload.call_id ?? uuid;
  const { result } = payload;
  const text = (result?.Ok?.content ?? [])
    .flatMap((part) => {
      const pair = part.text == null ? [] : [part.text];
      return pair;
    })
    .join('\n\n');

  scan.entries.push({
    kind: 'assistant',
    uuid,
    timestamp,
    sidechain: false,
    model: scan.model,
    blocks: [{
      blockType: 'tool-use',
      call: {
        id: callId,
        name: tool,
        serverName: invocation.server ?? 'mcp',
        input: parseToolInput(tool, invocation.arguments ?? {}),
      },
    }],
  });

  scan.entries.push({
    kind: 'user',
    uuid: `${uuid}-out`,
    timestamp,
    sidechain: false,
    meta: true,
    text: '',
    outcomes: [{
      toolUseId: callId,
      status: result?.Err == null ? 'ok' : 'error',
      text: result?.Err ?? (text.length > 0 ? text : undefined),
      images: [],
    }],
  });
};

const absorbUsage = (scan: CodexScan, payload: CodexPayload): void => {
  const usage = usageFrom(payload);
  const index = scan.entries
    .findLastIndex((entry) => {
      return entry.kind === 'assistant';
    });
  const entry = scan.entries[index];

  if (usage != null && entry?.kind === 'assistant') {
    scan.entries[index] = {
      ...entry,
      usage,
    };
  }
};

const absorbTimestamp = (scan: CodexScan, timestamp: string): void => {
  const timestampMs = Date.parse(timestamp);

  if (!Number.isNaN(timestampMs)) {
    scan.firstTimestampMs = Math.min(scan.firstTimestampMs, timestampMs);
    scan.lastTimestampMs = Math.max(scan.lastTimestampMs, timestampMs);
  }
};

const absorbMessage = (scan: CodexScan, payload: CodexPayload, timestamp: string, uuid: string): void => {
  const text = textContent(payload);

  if (payload.role === 'user') {
    const splitText = splitUserText(text);

    if (!splitText.meta) {
      scan.title ??= humanPreview(splitText.text, appConfig.previewLength);
    }

    scan.entries.push({
      kind: 'user',
      uuid,
      timestamp,
      sidechain: false,
      meta: splitText.meta,
      text: splitText.text,
      ...(splitText.injectedText == null ? {} : { injectedText: splitText.injectedText }),
      outcomes: [],
    });
  }
  else if (payload.role === 'assistant') {
    scan.entries.push({
      kind: 'assistant',
      uuid,
      timestamp,
      sidechain: false,
      model: scan.model,
      blocks: text.length > 0
        ? [{
            blockType: 'text',
            text,
          }]
        : [],
    });
  }
};

const absorbResponseItem = (scan: CodexScan, payload: CodexPayload, timestamp: string): void => {
  scan.counter += 1;
  const uuid = payload.id ?? `${scan.actualSessionId}-${String(scan.counter)}`;

  if (payload.type === 'message') {
    absorbMessage(scan, payload, timestamp, uuid);

    return;
  }

  if (payload.type === 'compaction') {
    scan.entries.push({
      kind: 'summary',
      text: 'Conversation compacted',
    });

    return;
  }

  if (payload.type === 'function_call' || payload.type === 'custom_tool_call') {
    const callId = payload.call_id ?? payload.id ?? '';
    const decoded = decodeCodexTool(payload.name, payload.input ?? payload.arguments, callId);

    // apply_patch keeps its diff in the call source, so it waits here for the
    // output it pairs with, the same slot patch_apply_end fills.
    if (decoded.patch != null || decoded.changed != null) {
      scan.pending = {
        callId,
        patch: decoded.patch,
        changed: decoded.changed,
      };
    }

    scan.entries.push({
      kind: 'assistant',
      uuid,
      timestamp,
      sidechain: false,
      model: scan.model,
      blocks: [{
        blockType: 'tool-use',
        call: decoded.call,
      }],
    });
  }
  else if (payload.type === 'function_call_output' || payload.type === 'custom_tool_call_output') {
    const pending = takePatch(scan, payload);

    scan.entries.push({
      kind: 'user',
      uuid,
      timestamp,
      sidechain: false,
      meta: true,
      text: '',
      outcomes: [outcomeFrom(payload, pending)],
    });
  }
  else if (payload.type === 'reasoning') {
    const thinking = (payload.summary ?? [])
      .flatMap((part) => {
        const pair = part.text == null ? [] : [part.text];
        return pair;
      })
      .join('\n\n');

    if (thinking.length > 0) {
      scan.entries.push({
        kind: 'assistant',
        uuid,
        timestamp,
        sidechain: false,
        model: scan.model,
        blocks: [{
          blockType: 'thinking',
          thinking,
        }],
      });
    }
  }
};

// Codex writes an empty branch outside a repository, which is not a branch.
const nonEmptyBranch = (branch: string | undefined): string | undefined => {
  return branch != null && branch.length > 0 ? branch : undefined;
};

export const absorbCodexLine = (scan: CodexScan, line: CodexLine): void => {
  const { payload } = line;
  const timestamp = line.timestamp ?? '';

  absorbTimestamp(scan, timestamp);

  if (line.type === 'session_meta' && scan.actualSessionId.length === 0) {
    scan.actualSessionId = payload?.id ?? '';
    scan.cwd = payload?.cwd ?? '';
    scan.gitBranch = nonEmptyBranch(payload?.git?.branch);
  }
  else if (line.type === 'turn_context') {
    scan.model = payload?.model ?? scan.model;
    scan.fallbackCwd = payload?.cwd ?? scan.fallbackCwd;
  }
  else if (line.type === 'compacted') {
    scan.entries.push({
      kind: 'summary',
      text: 'Conversation compacted',
    });
  }
  else if (line.type === 'response_item' && payload != null) {
    absorbResponseItem(scan, payload, timestamp);
  }
  else if (line.type === 'event_msg' && payload?.type === 'token_count') {
    absorbUsage(scan, payload);
  }
  else if (line.type === 'event_msg' && payload?.type === 'mcp_tool_call_end') {
    absorbMcpCall(scan, payload, timestamp);
  }
  else if (line.type === 'event_msg' && payload?.type === 'patch_apply_end') {
    absorbPatchApply(scan, payload);
  }
};
