import {
  type FC,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  IconButton,
  Input,
  SectionHeader,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { toggleInArray } from '@utils/arrayUtils';

import {
  FolderIcon,
  LayersIcon,
  SidebarLeftIcon,
} from '@ui/index';

import { buildProjectTree, countProjects } from '../utils/projectTreeUtils';

import { AllProjectsCard } from './AllProjectsCard';
import { CollapsedStrip, type StripItem } from './CollapsedStrip';
import { FoldingColumn } from './FoldingColumn';
import { FunnelMenu, type FunnelOrder } from './FunnelMenu';
import { ProjectTree, type ProjectTreeProps } from './ProjectTree';

import type { AgentId } from '@config/agents';
import type { ProjectSummary } from '@services/history/historyService';
import type { AsyncStatus, ReportScope } from '../../history-data';
import type { ColumnLayout } from '../hooks/usePaneLayout';
import type { DateFilter } from '../utils/dateFilterUtils';

// What the lists beside the transcript are narrowed to, and the ways to change it.
export interface ProjectScope {
  readonly selectedProject: ProjectSummary | null;
  // True while nothing is picked, so every project counts.
  readonly wholeMachine: boolean;
  // The agent (and profile) the All Projects card is scoped to, distinct from the funnel's own filter.
  readonly reportScope: ReportScope | null;
  readonly onSelectProject: (project: ProjectSummary) => void;
  readonly onSelectAllProjects: () => void;
  readonly onSelectReportAgent: (agent: AgentId, profile?: string) => void;
}

export interface ProjectsColumnProps {
  readonly column: ColumnLayout;
  readonly projects: readonly ProjectSummary[];
  readonly projectsStatus: AsyncStatus;
  readonly scope: ProjectScope;
  readonly nowMs: number;
  readonly showAllProjects: boolean;
  readonly showActivity: boolean;
  readonly onOpenMenu: ProjectTreeProps['onOpenMenu'];
  readonly onDeleteProject: ProjectTreeProps['onDelete'];
}

const styles = stylex.create({
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  tools: {
    display: 'flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    paddingBottom: '0.5rem',
    paddingInline: '0.75rem',
  },
  search: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
});

// The left column: the project tree, its filters, and the scope card pinned above it.
export const ProjectsColumn: FC<ProjectsColumnProps> = ({
  column,
  projects,
  projectsStatus,
  scope,
  nowMs,
  showAllProjects,
  showActivity,
  onOpenMenu,
  onDeleteProject,
}) => {
  const {
    selectedProject,
    wholeMachine,
    reportScope,
    onSelectProject,
    onSelectAllProjects,
    onSelectReportAgent,
  } = scope;
  const { t } = useTranslation('sidebar');
  const [textFilter, setTextFilter] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [order, setOrder] = useState<FunnelOrder>('newest');
  const [activeAgents, setActiveAgents] = useState<readonly AgentId[]>([]);

  const agentCounts = useMemo(() => {
    const counts = new Map<AgentId, number>();

    for (const project of projects) {
      counts.set(project.agent, (counts.get(project.agent) ?? 0) + 1);
    }

    return counts;
  }, [projects]);

  const projectCount = useMemo(() => {
    return countProjects(projects);
  }, [projects]);

  /*
   * Empty means every agent, so the first pick narrows and clearing the last widens
   * back out. The all-projects tallies and the Agents submenu both drive it.
   */
  const toggleAgent = (agent: AgentId): void => {
    setActiveAgents((current) => {
      if (current.length === 0) {
        const items = [agent];
        return items;
      }

      return toggleInArray(current, agent);
    });
  };

  /*
   * A strip reads the same filtered list its open column does, so folding a
   * column away never changes what is in it.
   */
  const stripItems = (): readonly StripItem[] => {
    const stripItems: readonly StripItem[] = [
      ...showAllProjects
        ? [{
            id: 'all-projects',
            label: t('allProjects'),
            mark: <LayersIcon {...stylex.props(styles.icon)} />,
            selected: wholeMachine,
            onSelect: onSelectAllProjects,
          }]
        : [],
      ...buildProjectTree(projects, {
        agentFilter: activeAgents,
        textFilter,
        dateFilter,
        order,
        nowMs,
      })
        .flatMap((group) => {
          const [branch] = group.agents;

          const pair = group.matchesFilter
            ? [{
                id: group.key,
                label: group.name,
                selected: group.agents
                  .some((option) => {
                    return selectedProject?.agent === option.agent
                      && selectedProject.id === option.projectId;
                  }),
                onSelect: (): void => {
                  onSelectProject(branch.source);
                },
              }]
            : [];
          return pair;
        }),
    ];
    return stripItems;
  };

  const agents = {
    counts: agentCounts,
    active: activeAgents,
    onToggle: toggleAgent,
    onClear: () => {
      setActiveAgents([]);
    },
  };
  return (
    <FoldingColumn
      open={column.open}
      width={column.width}
      surface="sidebar"
      strip={(
        <CollapsedStrip
          expandLabel={t('showProjects')}
          listLabel={t('projects')}
          items={stripItems()}
          onExpand={column.onOpen}
        />
      )}
    >
      <SectionHeader
        icon={<FolderIcon {...stylex.props(styles.icon)} />}
        label={t('projects')}
        count={projectCount}
        casing="plain"
        action={(
          <IconButton
            label={t('hideProjects')}
            onClick={column.onClose}
            size="sm"
          >
            <SidebarLeftIcon {...stylex.props(styles.icon)} />
          </IconButton>
        )}
      />
      <div {...stylex.props(styles.tools)}>
        <Input
          value={textFilter}
          onValueChange={setTextFilter}
          label={t('filterProjects')}
          hideLabel
          placeholder={t('filterProjects')}
          {...stylex.props(styles.search)}
        />
        <FunnelMenu
          label={t('filterAndSortProjects')}
          align="start"
          agents={agents}
          dateFilter={dateFilter}
          onDateFilterChange={setDateFilter}
          order={order}
          onOrderChange={setOrder}
        />
      </div>
      {/* Pinned above the scroller: a scope control that scrolls away with
          the list it scopes has become a list item. */}
      {showAllProjects && (
        <AllProjectsCard
          projects={projects}
          selected={wholeMachine}
          onSelect={onSelectAllProjects}
          selectedScope={reportScope}
          onSelectAgent={onSelectReportAgent}
        />
      )}
      <ProjectTree
        projects={projects}
        projectsStatus={projectsStatus}
        agentFilter={activeAgents}
        textFilter={textFilter}
        dateFilter={dateFilter}
        order={order}
        selectedProject={selectedProject}
        nowMs={nowMs}
        showActivity={showActivity}
        onSelectProject={onSelectProject}
        onOpenMenu={onOpenMenu}
        onDelete={onDeleteProject}
      />
    </FoldingColumn>
  );
};
