import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';
import { sumBy } from 'es-toolkit';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { talliedBy } from '../utils/agentTallyUtils';

import { AgentBranchButton } from './AgentBranchButton';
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

const styles = stylex.create({
  pin: {
    flexShrink: 0,
    paddingBottom: '0.5rem',
    paddingInline: '0.75rem',
    paddingTop: '0.25rem',
  },
});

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
    <div {...stylex.props(styles.pin)}>
      <div data-active={selected}>
        <ScopeRow
          name={t('allProjects')}
          sessionCount={sessions}
          active={selected}
          settled={selected && selectedScope == null}
          onSelect={onSelect}
        >
          {tallies.length > 1
            ? tallies
                .map((tally) => {
                  // An agent id is never undefined, so no scope can never match.
                  const active = tally.agent === selectedScope?.agent
                    && tally.profile === selectedScope.profile;
                  const label = agentBadgeLabel(tally.agent, tally.profile);

                  return (
                    <AgentBranchButton
                      key={`${tally.agent}:${tally.profile ?? ''}`}
                      agent={tally.agent}
                      profile={tally.profile}
                      label={label}
                      count={tally.sessions}
                      selected={active}
                      spokenName={`${label}, ${t('sessionTally', {
                        count: tally.sessions,
                      })}`}
                      onSelect={() => {
                        onSelectAgent(tally.agent, tally.profile);
                      }}
                    />
                  );
                })
            : null}
        </ScopeRow>
      </div>
    </div>
  );
};
