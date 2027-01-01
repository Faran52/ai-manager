import * as stylex from '@stylexjs/stylex';

import { AgentSetupPanel } from '../../agent-setup';
import { AnalyticsView } from '../../analytics';
import { editsInSession, SessionViewer } from '../../session-viewer';

import type {
  ProjectSummary,
  SessionSummary,
} from '@services/history/historyService';
import type { ComponentProps, FC } from 'react';
import type { AppView } from '../../app-header';
import type {
  useAgentSetup,
  useProjectStats,
  useRecentEdits,
} from '../../history-data';
import type { PaneLayout } from '../../pane-layout';
import type { ChatRequests } from '../../sidebar';
import type { WorkspaceSelection } from '../hooks/useWorkspaceSelection';
import type { OpenSessionFacts } from '../utils/openSessionUtils';

export interface HistoryAppPaneProps {
  readonly view: AppView;
  readonly layout: PaneLayout;
  readonly nowMs: number;
  readonly selectedProject: ProjectSummary | null;
  readonly selectedSession: SessionSummary | null;
  readonly workspace: WorkspaceSelection;
  readonly open: OpenSessionFacts;
  readonly agentSetup: ReturnType<typeof useAgentSetup>;
  readonly stats: ReturnType<typeof useProjectStats>;
  readonly edits: ReturnType<typeof useRecentEdits>;
  readonly requests: ChatRequests;
  readonly onPluginToggle: ComponentProps<typeof AgentSetupPanel>['onPluginToggle'];
}

const styles = stylex.create({
  session: {
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  health: {
    padding: '1rem',
    height: '100%',
    overflowY: 'auto',
  },
});

const NO_TRUST: ComponentProps<typeof AgentSetupPanel>['trust'] = {
  known: false,
  trusted: false,
  onboarded: false,
};

export const HistoryAppPane: FC<HistoryAppPaneProps> = ({
  view,
  layout,
  nowMs,
  selectedProject,
  selectedSession,
  workspace,
  open,
  agentSetup,
  stats,
  edits,
  requests,
  onPluginToggle,
}) => {
  if (view === 'sessions') {
    return (
      <div {...stylex.props(styles.session)}>
        <SessionViewer
          layout={layout}
          filePath={workspace.selectedFilePath}
          agent={open.agent}
          profile={open.profile}
          sessionTitle={open.title}
          gitBranch={selectedSession?.gitBranch}
          highlightTimestamp={workspace.highlightTimestamp}
          sourceModifiedMs={selectedSession?.modifiedMs ?? 0}
          editedFiles={editsInSession(edits.data ?? [], workspace.selectedFilePath ?? undefined)}
          editsStatus={edits.status}
          editsError={edits.error}
          projectPath={selectedProject?.actualPath}
          nowMs={nowMs}
          onOpenEdit={workspace.openEditedSession}
          session={selectedSession}
          projectName={open.project}
          onRename={requests.onRename}
          onDelete={(session) => {
            requests.onDelete([session]);
          }}
        />
      </div>
    );
  }

  if (view === 'analytics') {
    return (
      <AnalyticsView
        stats={stats.data}
        status={stats.status}
        project={selectedProject}
        range={stats.range}
        onRangeChange={stats.setRange}
        onOpenSession={workspace.openStatsSession}
      />
    );
  }

  return (
    <div {...stylex.props(styles.health)}>
      <AgentSetupPanel
        projectSelected={selectedProject != null}
        projectPath={selectedProject?.actualPath ?? ''}
        status={agentSetup.status}
        error={agentSetup.error}
        setups={agentSetup.data?.setups ?? []}
        findings={agentSetup.data?.findings ?? []}
        trust={agentSetup.data?.trust ?? NO_TRUST}
        nowMs={nowMs}
        onPluginToggle={onPluginToggle}
        onRetry={agentSetup.reload}
      />
    </div>
  );
};
