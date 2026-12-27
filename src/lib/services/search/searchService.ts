import { appConfig } from '@config/appConfig';

import {
  type AgentRoots,
  listAgentProjects,
  listAgentSessions,
  pathsFor,
} from '../agents/agentsService';
import { projectKeyOf } from '../history/utils/lookupUtils';
import { loadSessionEntriesOrEmpty } from '../session/utils/loaderUtils';

import type { AgentId } from '@config/agents';
import type {
  AssistantTurnEntry,
  HistoryEntry,
  SessionSummary,
} from '../history/types';

export interface SearchHit {
  readonly agent: AgentId;
  readonly filePath: string;
  readonly projectId: string;
  readonly sessionId: string;
  readonly profile?: string | undefined;
  readonly role: 'user' | 'assistant' | 'system' | 'summary';
  readonly timestampMs: number;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

export interface SearchOutcome {
  readonly hits: readonly SearchHit[];
  readonly truncated: boolean;
}

interface SearchableTexts {
  readonly primary: string;
  readonly extras: readonly string[];
}

interface SessionContext {
  readonly agent: AgentId;
  readonly filePath: string;
  readonly projectId: string;
  readonly sessionId: string;
  readonly profile?: string | undefined;
}

interface SessionHitOutcome {
  readonly capped: boolean;
  readonly hits: readonly SearchHit[];
}

type SearchSession = Pick<SessionSummary, 'filePath' | 'id' | 'profile'>;

const assistantText = (entry: AssistantTurnEntry): string => {
  return entry.blocks
    .map((block) => {
      if (block.blockType === 'text') {
        return block.text;
      }

      return block.blockType === 'thinking' ? block.thinking : '';
    })
    .join('\n');
};

const searchableFor = (entry: HistoryEntry): SearchableTexts => {
  switch (entry.kind) {
    case 'user': {
      const searchableTexts: SearchableTexts = {
        primary: entry.command ?? entry.text,
        extras: entry.outcomes
          .flatMap((outcome) => {
            const pair = [
              outcome.text ?? '',
              outcome.stdout ?? '',
              outcome.stderr ?? '',
            ];
            return pair;
          }),
      };
      return searchableTexts;
    }

    case 'assistant': {
      const searchableTexts: SearchableTexts = {
        primary: assistantText(entry),
        extras: [],
      };
      return searchableTexts;
    }

    case 'system':

    case 'summary': {
      const searchableTexts: SearchableTexts = {
        primary: entry.text,
        extras: [],
      };
      return searchableTexts;
    }
  }
};

const firstMatchIndex = (haystack: string, needle: string): number => {
  return haystack
    .toLowerCase()
    .indexOf(needle);
};

const hitFrom = (
  entry: HistoryEntry,
  texts: SearchableTexts,
  needle: string,
  session: SessionContext,
): SearchHit | undefined => {
  const candidates = [texts.primary, ...texts.extras];

  for (const candidate of candidates) {
    if (candidate.length === 0) {
      continue;
    }

    const index = firstMatchIndex(candidate, needle);

    if (index < 0) {
      continue;
    }

    const from = Math.max(0, index - appConfig.snippetPadding);
    const to = Math.min(candidate.length, index + needle.length + appConfig.snippetPadding);
    const timestampMs = entry.kind === 'summary' ? 0 : Date.parse(entry.timestamp);

    const searchHit: SearchHit | undefined = {
      ...session,
      role: entry.kind,
      timestampMs: Number.isNaN(timestampMs) ? 0 : timestampMs,
      before: candidate.slice(from, index),
      match: candidate.slice(index, index + needle.length),
      after: candidate.slice(index + needle.length, to),
    };
    return searchHit;
  }

  return undefined;
};

const sessionHits = async (
  session: SearchSession,
  projectId: string,
  needle: string,
  agent: AgentId,
  allowedRoots: readonly string[],
): Promise<SessionHitOutcome> => {
  const entries = await loadSessionEntriesOrEmpty(session.filePath, agent, allowedRoots);
  const context: SessionContext = {
    agent,
    filePath: session.filePath,
    projectId,
    sessionId: session.id,
    profile: session.profile,
  };
  const hits: SearchHit[] = [];

  for (const entry of entries) {
    if (hits.length >= appConfig.maxMatchesPerFile) {
      const sessionHitOutcome: SessionHitOutcome = {
        hits,
        capped: true,
      };
      return sessionHitOutcome;
    }

    const hit = hitFrom(entry, searchableFor(entry), needle, context);

    if (hit != null) {
      hits.push(hit);
    }
  }

  const hitOutcome: SessionHitOutcome = {
    hits,
    capped: false,
  };
  return hitOutcome;
};

export const searchAgentHistory = async (
  roots: AgentRoots,
  query: string,
  projectId?: string,
): Promise<SearchOutcome> => {
  const needle = query
    .trim()
    .toLowerCase();

  if (needle.length === 0) {
    const searchOutcome: SearchOutcome = {
      hits: [],
      truncated: false,
    };
    return searchOutcome;
  }

  const hits: SearchHit[] = [];
  const agentProjects = (await listAgentProjects(roots));
  const projects = agentProjects
    .filter((project) => {
      return projectId == null || project.id === projectId;
    });
  const projectKeys = new Set(projects
    .map((project) => {
      return projectKeyOf(project.agent, project.id);
    }));
  const mapped = projects
    .map((project) => {
      return project.agent;
    });
  const agents = [...new Set(mapped)];

  for (const agent of agents) {
    const agentSessions = (await listAgentSessions(roots, agent));
    const sessions = agentSessions
      .filter((session) => {
        const projectKey = projectKeyOf(agent, session.projectId);
        return projectKeys.has(projectKey);
      });

    for (const session of sessions) {
      const found = await sessionHits(session, session.projectId, needle, agent, pathsFor(roots, agent));

      hits.push(...found.hits);

      if (hits.length >= appConfig.maxSearchResults) {
        const searchOutcome: SearchOutcome = {
          hits: hits.slice(0, appConfig.maxSearchResults),
          truncated: true,
        };
        return searchOutcome;
      }

      if (found.capped) {
        const searchOutcome: SearchOutcome = {
          hits,
          truncated: true,
        };
        return searchOutcome;
      }
    }
  }

  const outcome: SearchOutcome = {
    hits,
    truncated: false,
  };
  return outcome;
};
