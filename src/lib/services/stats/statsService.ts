import { listSessionsUnder, readModelCosts } from '../agents/agentsService';
import { loadSessionEntriesOrEmpty } from '../session/utils/loaderUtils';

import {
  aggregateSession,
  cachedAggregate,
  createAccumulator,
  foldAggregate,
} from './utils/aggregateUtils';
import { summarizePricing } from './utils/pricingUtils';

import type { AgentId } from '@config/agents';
import type { ModelCost } from '../agents/agentsService';
import type { SessionSummary } from '../history/types';
import type {
  Accumulator,
  DayActivity,
  SessionAggregate,
  SessionTokenTotals,
  ToolUsage,
} from './utils/aggregateUtils';
import type { PricedModelUsage } from './utils/pricingUtils';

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
  readonly totals: StatsTotals;
  readonly models: readonly StatsModelUsage[];
  readonly tools: readonly ToolUsage[];
  readonly activity: readonly DayActivity[];
  readonly topSessions: readonly SessionTokenTotals[];
}

export type {
  DayActivity,
  SessionTokenTotals,
  ToolUsage,
} from './utils/aggregateUtils';
// Counters keyed by name, heaviest first, which is the shape every usage list
// in the report reads from.
const rankedUsage = (counts: ReadonlyMap<string, number>): readonly ToolUsage[] => {
  return [...counts.entries()]
    .map(([tool, count]) => {
      return {
        tool,
        count,
      };
    })
    .sort((left, right) => {
      return right.count - left.count;
    });
};

const aggregateFor = async (
  session: SessionSummary,
  agent: AgentId,
  agentDirs: readonly string[],
): Promise<SessionAggregate> => {
  return cachedAggregate(session, async () => {
    return aggregateSession(await loadSessionEntriesOrEmpty(session.filePath, agent, agentDirs));
  });
};

const addSession = async (
  accumulator: Accumulator,
  session: SessionSummary,
  agent: AgentId,
  agentDirs: readonly string[],
): Promise<void> => {
  const aggregate = await aggregateFor(session, agent, agentDirs);

  foldAggregate(accumulator, aggregate, session);
};

const projectStatsFrom = (
  projectId: string,
  accumulator: Accumulator,
  costs: ReadonlyMap<string, ModelCost>,
): ProjectStats => {
  const pricing = summarizePricing(accumulator.pricingEntries, costs);
  const topSessions = [...accumulator.perSession].sort((left, right) => {
    return right.tokens - left.tokens || right.messages - left.messages;
  }).slice(0, 5);
  const activity = [...accumulator.days.values()].sort((left, right) => {
    return left.date.localeCompare(right.date);
  });

  return {
    projectId,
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
};

export const computeProjectStats = async (
  agentDir: string | readonly string[],
  projectId: string,
  agent: AgentId = 'claude',
): Promise<ProjectStats | undefined> => {
  const agentDirs = typeof agentDir === 'string' ? [agentDir] : agentDir;
  const sessions = await listSessionsUnder(agent, agentDirs, projectId);

  if (sessions.length === 0) {
    return undefined;
  }

  const accumulator = createAccumulator();

  for (const session of sessions) {
    await addSession(accumulator, session, agent, agentDirs);
  }

  return projectStatsFrom(projectId, accumulator, await readModelCosts());
};
