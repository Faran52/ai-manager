import { useTranslation } from 'react-i18next';

import { sumBy } from 'es-toolkit';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { talliedBy } from '../utils/agentTallyUtils';

import { ScopeRow } from './ScopeRow';

import type { ProjectSummary } from '@services/history/historyService';
import type { FC } from 'react';
import type { ReportScope } from '../../history-data';

export interface AllProjectsCardProps {
  readonly projects: readonly ProjectSummary[];
  readonly selected: boolean;
  readonly onSelect: () => void;
  // The agent and profile a tally chip is currently scoping the report to.
  readonly selectedScope: ReportScope | null;
  readonly onSelectAgent: (agent: AgentId, profile?: string) => void;
}

// Not a project, so it sits outside the scroller and never scrolls away with them.
export const AllProjectsCard: FC<AllProjectsCardProps> = ({
  projects,
  selected,
  onSelect,
  selectedScope,
  onSelectAgent,
}) => {
  const { t } = useTranslation('sidebar');
  const tallies = talliedBy(projects);
  const sessions = sumBy(projects, (project) => {
    return project.sessionCount;
  });

  return (
    <div className="all-projects-pin">
      <div className="project-card" data-active={selected}>
        <ScopeRow
          name={t('allProjects')}
          sessionCount={sessions}
          active={selected}
          settled={selected && selectedScope == null}
          onSelect={onSelect}
        >
          {tallies.length > 0
            ? (
                <div className="project-providers">
                  {tallies
                    .map((tally) => {
                      // An agent id is never undefined, so no scope can never match.
                      const active = tally.agent === selectedScope?.agent
                        && tally.profile === selectedScope.profile;
                      const label = agentBadgeLabel(tally.agent, tally.profile);

                      return (
                        <button
                          type="button"
                          key={`${tally.agent}:${tally.profile ?? ''}`}
                          data-agent={tally.agent}
                          data-profile={tally.profile}
                          data-selected={active}
                          aria-pressed={active}
                          aria-label={`${label}, ${t('sessionTally', {
                            count: tally.sessions,
                          })}`}
                          onClick={() => {
                            onSelectAgent(tally.agent, tally.profile);
                          }}
                          className="project-provider"
                        >
                          <span className="project-provider-dot" aria-hidden />
                          <span className="project-provider-name">
                            {label}
                          </span>
                          <span className="project-provider-count">{tally.sessions}</span>
                        </button>
                      );
                    })}
                </div>
              )
            : null}
        </ScopeRow>
      </div>
    </div>
  );
};
