import { localDayOf } from '@lib/utils/dayUtils';

import {
  listSessionsUnder,
  type ModelCost,
  readModelCosts,
} from '../agents/agentsService';
import { loadSessionEntriesOrEmpty } from '../session/utils/loaderUtils';

import {
  type Accumulator,
  aggregateByDay,
  aggregateSince,
  cachedAggregate,
  createAccumulator,
  type DailyAggregates,
  type DayActivity,
  foldAggregate,
  type SessionTokenTotals,
  type ToolUsage,
} from './utils/aggregateUtils';
import { type PricedModelUsage, summarizePricing } from './utils/pricingUtils';

import type { AgentId } from '@config/agents';
import type { SessionSummary } from '../history/types';

export type StatsModelUsage = PricedModelUsage;

export interface StatsTotals {
  readonly usageRecorded: boolean;
  readonly sessions: number;
  readonly messages: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheCreationTokens: number;
  readonly cacheReadTokens: number;
  readonly billingTokens: number;
  readonly costUsd: number;
}

export interface ProjectStats {
  readonly projectId: string;
  // The last day the report covers, on this computer's calendar.
  readonly today: string;
  readonly totals: StatsTotals;
  readonly models: readonly StatsModelUsage[];
  readonly tools: readonly ToolUsage[];
  readonly activity: readonly DayActivity[];
  readonly topSessions: readonly SessionTokenTotals[];
}

const TOP_SESSIONS = 5;

export type {
  DayActivity,
  SessionTokenTotals,
  ToolUsage,
} from './utils/aggregateUtils';

// Counters keyed by name, heaviest first, which is the shape every usage list
// in the report reads from.
const rankedUsage = (counts: ReadonlyMap<string, number>): readonly ToolUsage[] => {
  const toolUsages: readonly ToolUsage[] = [...counts.entries()]
    .map(([tool, count]) => {
      const entry = {
        tool,
        count,
      };
      return entry;
    })
    .sort((left, right) => {
      return right.count - left.count;
    });
  return toolUsages;
};

const aggregateFor = async (
  session: SessionSummary,
  agent: AgentId,
  agentDirs: readonly string[],
): Promise<DailyAggregates> => {
  return cachedAggregate(session, async () => {
    const sessionEntriesOrEmpty = await loadSessionEntriesOrEmpty(session.filePath, agent, agentDirs);
    return aggregateByDay(sessionEntriesOrEmpty);
  });
};

const addSession = async (
  accumulator: Accumulator,
  session: SessionSummary,
  agent: AgentId,
  agentDirs: readonly string[],
  since: string | undefined,
): Promise<void> => {
  const daily = await aggregateFor(session, agent, agentDirs);
  const aggregate = aggregateSince(daily, since);
  const days = Object.keys(aggregate.days);

  // A chat with nothing in the span is not one of its chats.
  if (since == null || days.length > 0) {
    foldAggregate(accumulator, aggregate, session);
  }
};

const projectStatsFrom = (
  projectId: string,
  accumulator: Accumulator,
  costs: ReadonlyMap<string, ModelCost>,
): ProjectStats => {
  const pricing = summarizePricing(accumulator.pricingEntries, costs);
  const topSessions = [...accumulator.perSession]
    .sort((left, right) => {
      return right.tokens - left.tokens || right.messages - left.messages;
    })
    .slice(0, TOP_SESSIONS);
  const activity = [...accumulator.days.values()]
    .sort((left, right) => {
      return left.date.localeCompare(right.date);
    });

  const today = localDayOf(Date.now());

  const projectStats: ProjectStats = {
    projectId,
    today,
    totals: {
      usageRecorded: accumulator.usageRecorded,
      sessions: accumulator.sessions,
      messages: accumulator.messages,
      inputTokens: accumulator.inputTokens,
      outputTokens: accumulator.outputTokens,
      cacheCreationTokens: accumulator.cacheCreationTokens,
      cacheReadTokens: accumulator.cacheReadTokens,
      billingTokens: accumulator.billingTokens,
      costUsd: pricing.costUsd,
    },
    models: pricing.models,
    tools: rankedUsage(accumulator.tools),
    activity,
    topSessions,
  };
  return projectStats;
};

export const computeProjectStats = async (
  agentDir: string | readonly string[],
  projectId: string,
  agent: AgentId = 'claude',
  // The first day counted, as YYYY-MM-DD. Left out, the report covers everything.
  since?: string,
): Promise<ProjectStats | undefined> => {
  const agentDirs = typeof agentDir === 'string' ? [agentDir] : agentDir;
  const sessions = await listSessionsUnder(agent, agentDirs, projectId);

  if (sessions.length === 0) {
    return undefined;
  }

  const accumulator = createAccumulator();

  for (const session of sessions) {
    await addSession(accumulator, session, agent, agentDirs, since);
  }

  const modelCosts = await readModelCosts();
  return projectStatsFrom(projectId, accumulator, modelCosts);
};
