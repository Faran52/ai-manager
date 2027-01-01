import {
  type FC,
  type MouseEvent,
  useMemo,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  EmptyState,
  IconButton,
  Spinner,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import { agentBadgeLabel, type AgentId } from '@config/agents';
import { motion as motionTokens } from '@styles/tokens.stylex';

import { formatTimeAgo, tildePath } from '@utils/formatUtils';

import {
  arriveInSequence,
  FolderIcon,
  TrashIcon,
} from '@ui/index';

import { deletionOf, type ProjectDeletion } from '../utils/projectDeletionUtils';
import { buildProjectTree, type TreeAgentBranch } from '../utils/projectTreeUtils';

import { AgentBranchButton } from './AgentBranchButton';
import { ScopeRow } from './ScopeRow';

import type { ProjectSummary } from '@services/history/historyService';
import type { AsyncStatus } from '../../history-data';
import type { DateFilter } from '../utils/dateFilterUtils';
import type { FunnelOrder } from './FunnelMenu';

export interface ProjectTreeProps {
  readonly projects: readonly ProjectSummary[];
  readonly projectsStatus: AsyncStatus;
  readonly agentFilter: readonly AgentId[];
  readonly textFilter: string;
  readonly dateFilter: DateFilter;
  readonly order: FunnelOrder;
  readonly selectedProject: ProjectSummary | null;
  readonly nowMs: number;
  readonly onSelectProject: (project: ProjectSummary) => void;
  readonly onOpenMenu: (event: MouseEvent, project: ProjectSummary, deletion: ProjectDeletion) => void;
  readonly onDelete: (deletion: ProjectDeletion) => void;
  // The per-agent tally chips under a card. Health reads the project as one
  // folder, so it leaves them off.
  readonly showActivity?: boolean;
}

const styles = stylex.create({
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '2rem',
  },
  empty: {
    paddingBlock: '2rem',
    paddingInline: '0.75rem',
  },
  list: {
    paddingBottom: '0.75rem',
    paddingInline: '0.75rem',
    minHeight: 0,
    overflowY: 'auto',
  },
  card: {
    position: 'relative',
    marginBlockEnd: '0.5rem',
  },
  bin: {
    position: 'absolute',
    insetBlockStart: '0.1875rem',
    insetInlineEnd: '1.8125rem',
    opacity: {
      default: 0,
      [stylex.when.ancestor(':focus-within')]: 1,
      [stylex.when.ancestor(':hover')]: 1,
    },
    transitionDuration: motionTokens.fast,
    transitionProperty: 'opacity',
    transitionTimingFunction: motionTokens.ease,
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

const cardMarker = stylex.defaultMarker();

const branchKey = ({ agent, projectId }: TreeAgentBranch): string => {
  return `${agent}:${projectId}`;
};

export const ProjectTree: FC<ProjectTreeProps> = ({
  projects,
  projectsStatus,
  agentFilter,
  textFilter,
  dateFilter,
  order,
  selectedProject,
  nowMs,
  onSelectProject,
  onOpenMenu,
  onDelete,
  showActivity = true,
}) => {
  const { t, i18n } = useTranslation('sidebar');
  const groups = useMemo(() => {
    return buildProjectTree(projects, {
      agentFilter,
      textFilter,
      dateFilter,
      order,
      nowMs,
    })
      .filter((group) => {
        return group.matchesFilter;
      });
  }, [
    agentFilter,
    dateFilter,
    nowMs,
    order,
    projects,
    textFilter,
  ]);

  if (projectsStatus === 'loading') {
    return (
      <div data-projects-loading {...stylex.props(styles.loading)}>
        <Spinner size="sm" label={t('loading', { ns: 'common' })} />
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div data-projects-empty {...stylex.props(styles.empty)}>
        <EmptyState
          icon={<FolderIcon />}
          title={projects.length === 0 ? t('noProjectSelected') : t('noProjectsMatch')}
          hint={projects.length === 0 ? t('selectProjectHint') : t('noProjectsMatchHint')}
        />
      </div>
    );
  }

  return (
    <ul
      aria-label={t('projects')}
      data-project-navigator
      {...stylex.props(styles.list)}
    >
      {groups
        .map((group, index) => {
          const [primaryBranch] = group.agents;
          const sources = group.agents
            .map((branch) => {
              return branch.source;
            });
          const wholeGroup = deletionOf(group, sources);

          const active = group.agents
            .some((branch) => {
              return selectedProject?.agent === branch.agent && selectedProject.id === branch.projectId;
            });

          const twin = groups
            .some((other) => {
              return other !== group && other.name === group.name;
            });

          const openMenu = (event: MouseEvent): void => {
            const path = event.nativeEvent.composedPath();
            const branch = group.agents
              .find((candidate) => {
                const key = branchKey(candidate);
                return path
                  .some((node) => {
                    return node instanceof Element && node.getAttribute('data-branch') === key;
                  });
              });

            onOpenMenu(
              event,
              (branch ?? primaryBranch).source,
              branch == null ? wholeGroup : deletionOf(group, [branch.source]),
            );
          };

          return (
            <motion.li
              data-active={active}
              data-menu-row
              onContextMenu={openMenu}
              key={group.key}
              {...arriveInSequence(index)}
              {...stylex.props(styles.card, cardMarker)}
            >
              <ScopeRow
                name={group.name}
                path={group.actualPath == null ? undefined : tildePath(group.actualPath)}
                showPath={twin}
                sessionCount={showActivity ? group.sessionCount : undefined}
                active={active}
                settled={active}
                onSelect={() => {
                  onSelectProject(primaryBranch.source);
                }}
              >
                {showActivity && group.agents.length > 1
                  ? group.agents
                      .map((branch) => {
                        const selected = selectedProject?.agent === branch.agent
                          && selectedProject.id === branch.projectId;
                        const label = agentBadgeLabel(branch.agent, branch.source.profile);
                        // A worktree makes the same agent appear twice in one group, so
                        // the row is named and keyed by the project it reads, not the agent.
                        const branchName = branch.worktree == null
                          ? label
                          : `${label} · ${branch.worktree}`;

                        const branchCount = t('sessionCount', { count: branch.sessionCount });

                        return (
                          <AgentBranchButton
                            key={branchKey(branch)}
                            agent={branch.agent}
                            branch={branchKey(branch)}
                            label={label}
                            worktree={branch.worktree}
                            count={branch.sessionCount}
                            selected={selected}
                            spokenName={`${group.name}, ${branchName}, ${branchCount}`}
                            title={`${branchName} · ${branchCount} · ${formatTimeAgo(
                              branch.lastActivityMs,
                              nowMs,
                              i18n.language,
                            )}`}
                            onSelect={() => {
                              onSelectProject(branch.source);
                            }}
                          />
                        );
                      })
                  : null}
              </ScopeRow>
              {showActivity && (
                <span {...stylex.props(styles.bin)}>
                  <IconButton
                    size="sm"
                    label={t('deleteProjectChats', { name: group.name })}
                    onClick={() => {
                      onDelete(wholeGroup);
                    }}
                  >
                    <TrashIcon {...stylex.props(styles.icon)} />
                  </IconButton>
                </span>
              )}
            </motion.li>
          );
        })}
    </ul>
  );
};
