import type { AgentId } from '@config/agents';
import type { ProjectSummary, SessionSummary } from '@services/history/historyService';

export interface OpenSessionSources {
  readonly selectedSession: SessionSummary | null;
  readonly selectedProject: ProjectSummary | null;
  readonly selectedFilePath: string | null;
  readonly fallbackTitle: string;
}

export interface OpenSessionFacts {
  readonly agent: AgentId;
  readonly profile: string | undefined;
  readonly title: string | undefined;
  readonly project: string;
  readonly transcriptTitle: string;
}

export const openSessionFacts = (sources: OpenSessionSources): OpenSessionFacts => {
  const {
    selectedSession,
    selectedProject,
    selectedFilePath,
    fallbackTitle,
  } = sources;
  const title = selectedSession?.title
    ?? selectedSession?.summary
    ?? selectedSession?.preview;

  const sessionFacts: OpenSessionFacts = {
    agent: selectedSession?.agent ?? selectedProject?.agent ?? 'claude',
    profile: selectedSession?.profile ?? selectedProject?.profile,
    title,
    project: selectedProject?.name ?? '',
    transcriptTitle: title ?? selectedFilePath
      ?.split('/')
      .at(-1) ?? fallbackTitle,
  };
  return sessionFacts;
};
