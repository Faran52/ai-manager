import { LruCache } from '@utils/lruCacheUtils';

import type { AgentId } from '@config/agents';
import type {
  AssistantTurnEntry,
  HistoryEntry,
  SessionSummary,
  TokenUsage,
} from '../../history/types';
import type { PricingEntry } from './pricingUtils';

export interface ToolUsage {
  readonly tool: string;
  readonly count: number;
}

export interface DayActivity {
  readonly date: string;
  readonly messages: number;
  readonly tokens: number;
}

export interface SessionTokenTotals {
  readonly filePath: string;
  readonly sessionId: string;
  readonly title?: string | undefined;
  readonly tokens: number;
  readonly messages: number;
  readonly lastTimestampMs: number;
  // A top session can come from a per-agent global rollup, not just the
  // project already on screen, so opening one needs to resolve its own project.
  readonly projectId: string;
  readonly agent: AgentId;
  readonly profile?: string | undefined;
}

interface DayCount {
  messages: number;
  tokens: number;
}

// Everything one transcript contributes, folded to counters. It stays small because
// it is held for every session at once and cached against unchanged files.
export interface SessionAggregate {
  readonly usageRecorded: boolean;
  readonly messages: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheCreationTokens: number;
  readonly cacheReadTokens: number;
  readonly billingTokens: number;
  readonly pricing: readonly PricingEntry[];
  readonly tools: Readonly<Record<string, number>>;
  readonly days: Readonly<Record<string, DayCount>>;
}

export interface Accumulator {
  usageRecorded: boolean;
  sessions: number;
  messages: number;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  billingTokens: number;
  pricingEntries: PricingEntry[];
  tools: Map<string, number>;
  days: Map<string, DayActivity>;
  perSession: SessionTokenTotals[];
}

interface Draft {
  usageRecorded: boolean;
  messages: number;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  billingTokens: number;
}

interface CachedAggregate {
  readonly fingerprint: string;
  readonly aggregate: SessionAggregate;
}

const EMPTY_USAGE: TokenUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheCreationTokens: 0,
  cacheReadTokens: 0,
};

const totalTokens = (usage: TokenUsage): number => {
  return usage.inputTokens + usage.outputTokens + usage.cacheCreationTokens + usage.cacheReadTokens;
};

export const createAccumulator = (): Accumulator => {
  return {
    usageRecorded: false,
    sessions: 0,
    messages: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    billingTokens: 0,
    pricingEntries: [],
    tools: new Map(),
    days: new Map(),
    perSession: [],
  };
};

const createDraft = (): Draft => {
  return {
    usageRecorded: false,
    messages: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    billingTokens: 0,
  };
};

const addAssistant = (
  draft: Draft,
  entry: AssistantTurnEntry,
  pricing: PricingEntry[],
  tools: Record<string, number>,
): void => {
  const usage = entry.usage ?? EMPTY_USAGE;
  const billingTokens = totalTokens(usage);

  draft.messages += 1;
  draft.usageRecorded ||= entry.usage != null || entry.costUsd != null;
  draft.inputTokens += usage.inputTokens;
  draft.outputTokens += usage.outputTokens;
  draft.cacheCreationTokens += usage.cacheCreationTokens;
  draft.cacheReadTokens += usage.cacheReadTokens;
  draft.billingTokens += billingTokens;
  pricing.push({
    model: entry.model ?? 'unknown',
    inputTokens: usage.inputTokens + usage.cacheCreationTokens + usage.cacheReadTokens,
    outputTokens: usage.outputTokens,
    costUsd: entry.costUsd,
  });

  for (const block of entry.blocks) {
    if (block.blockType !== 'tool-use') {
      continue;
    }

    const { call } = block;

    tools[call.name] = (tools[call.name] ?? 0) + 1;
  }
};

const addDay = (days: Record<string, DayCount>, day: string, tokens: number): void => {
  const existing = days[day] ?? {
    messages: 0,
    tokens: 0,
  };

  days[day] = {
    messages: existing.messages + 1,
    tokens: existing.tokens + tokens,
  };
};

export const aggregateSession = (
  entries: readonly HistoryEntry[],
): SessionAggregate => {
  const draft = createDraft();
  const pricing: PricingEntry[] = [];
  const tools: Record<string, number> = {};
  const days: Record<string, DayCount> = {};

  for (const entry of entries) {
    if (entry.kind !== 'user' && entry.kind !== 'assistant') {
      continue;
    }

    const tokens = entry.kind === 'assistant' ? totalTokens(entry.usage ?? EMPTY_USAGE) : 0;
    const day = entry.timestamp.slice(0, 10);

    if (entry.kind === 'assistant') {
      addAssistant(draft, entry, pricing, tools);
    }

    if (day.length === 10) {
      addDay(days, day, tokens);
    }
  }

  return {
    ...draft,
    pricing,
    tools,
    days,
  };
};

export const foldAggregate = (
  accumulator: Accumulator,
  aggregate: SessionAggregate,
  session: SessionSummary,
): void => {
  accumulator.usageRecorded ||= aggregate.usageRecorded;
  accumulator.sessions += 1;
  accumulator.messages += aggregate.messages;
  accumulator.inputTokens += aggregate.inputTokens;
  accumulator.outputTokens += aggregate.outputTokens;
  accumulator.cacheCreationTokens += aggregate.cacheCreationTokens;
  accumulator.cacheReadTokens += aggregate.cacheReadTokens;
  accumulator.billingTokens += aggregate.billingTokens;
  accumulator.pricingEntries.push(...aggregate.pricing);

  for (const [tool, count] of Object.entries(aggregate.tools)) {
    accumulator.tools.set(tool, (accumulator.tools.get(tool) ?? 0) + count);
  }

  for (const [date, day] of Object.entries(aggregate.days)) {
    const existing = accumulator.days.get(date) ?? {
      date,
      messages: 0,
      tokens: 0,
    };

    accumulator.days.set(date, {
      date,
      messages: existing.messages + day.messages,
      tokens: existing.tokens + day.tokens,
    });
  }

  accumulator.perSession.push({
    filePath: session.filePath,
    sessionId: session.id,
    title: session.title ?? session.summary ?? session.preview,
    tokens: aggregate.billingTokens,
    messages: aggregate.messages,
    lastTimestampMs: session.lastTimestampMs,
    projectId: session.projectId,
    agent: session.agent,
    profile: session.profile,
  });
};

// Aggregates are counters rather than transcripts, so a generous cap still
// costs far less memory than one page of parsed entries.
const aggregates = new LruCache<CachedAggregate>(4096);

// A transcript that has neither grown nor been touched cannot have new counters,
// and every format reports both from its listing without re-reading the file.
const fingerprintOf = (session: SessionSummary): string => {
  return [session.modifiedMs, session.sizeBytes, session.messageCount].join(':');
};

export const cachedAggregate = async (
  session: SessionSummary,
  compute: () => Promise<SessionAggregate>,
): Promise<SessionAggregate> => {
  const fingerprint = fingerprintOf(session);
  const cached = aggregates.get(session.filePath);

  if (cached?.fingerprint === fingerprint) {
    return cached.aggregate;
  }

  const aggregate = await compute();

  aggregates.set(session.filePath, {
    fingerprint,
    aggregate,
  });

  return aggregate;
};
