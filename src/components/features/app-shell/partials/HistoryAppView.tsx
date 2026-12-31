import {
  type FC,
  useCallback,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { motion, MotionConfig } from 'motion/react';

import { fadeTransition } from '@ui/index';

import { AppHeader, type AppView } from '../../app-header';
import { useProjects } from '../../history-data';
import {
  type ProjectScope,
  SidebarPane,
  useChatRequests,
} from '../../sidebar';
import { useTheme } from '../../theme';
import {
  UpdateBanner,
  UpdateMark,
  useUpdateProbe,
} from '../../updates';
import { useAppCommands } from '../hooks/useAppCommands';
import { useAppShortcuts } from '../hooks/useAppShortcuts';
import { useHistoryAppData } from '../hooks/useHistoryAppData';
import { useNativeMenu } from '../hooks/useNativeMenu';
import { useTitleBarColors } from '../hooks/useTitleBarColors';
import { useWorkspaceMutations } from '../hooks/useWorkspaceMutations';
import { useWorkspaceSelection } from '../hooks/useWorkspaceSelection';
import { openSessionFacts } from '../utils/openSessionUtils';

import { AppMenu } from './AppMenu';
import { HistoryAppDialogs } from './HistoryAppDialogs';
import { HistoryAppPane } from './HistoryAppPane';
import { NavRail } from './NavRail';

// The whole window: titlebar, rail, the sidebar pane and the view beside it,
// plus the dialogs that float over all of them.
export const HistoryAppView: FC = () => {
  const { t } = useTranslation('sidebar');
  // Settings writes the theme from its own window; this keeps this one in step.
  const { isDark } = useTheme();

  useTitleBarColors(isDark);

  const projects = useProjects();
  const [view, setView] = useState<AppView>('analytics');
  // Every way of opening a transcript lands on the Sessions view.
  const showSession = useCallback(() => {
    setView('sessions');
  }, []);
  const [nowMs] = useState(() => {
    return Date.now();
  });
  const dialogs = useAppShortcuts(setView, projects.reload);
  const updateProbe = useUpdateProbe();
  const { setShortcutsOpen } = dialogs;

  const runCommand = useAppCommands({
    setView,
    reloadProjects: projects.reload,
    setShortcutsOpen,
  });

  useNativeMenu(runCommand);
  // The preload marks the platform before the page mounts.
  const systemMenu = document.documentElement.dataset.desktop === 'darwin';

  const workspace = useWorkspaceSelection(projects.data, showSession);
  const {
    selectedProject,
    selectedFilePath,
  } = workspace;
  const requests = useChatRequests();
  const {
    visibleProjects,
    sessions,
    sessionList,
    shownProject,
    selectedSession,
    projectNames,
    stats,
    agentSetup,
    togglePlugin,
    edits,
    search,
    findingCount,
  } = useHistoryAppData(view, projects, workspace);

  const mutations = useWorkspaceMutations(workspace, projects.reload, sessions.reload);
  const scope: ProjectScope = {
    selectedProject: shownProject,
    wholeMachine: selectedProject == null,
    reportScope: workspace.reportScope,
    onSelectProject: workspace.selectProject,
    onSelectAllProjects: workspace.selectAllProjects,
    onSelectReportAgent: workspace.selectReportAgent,
  };

  const open = openSessionFacts({
    selectedSession,
    selectedProject,
    selectedFilePath,
    fallbackTitle: t('session', { ns: 'common' }),
  });
  const versionMark = <UpdateMark stage={updateProbe.stage} progress={updateProbe.progress} />;

  const initial = {
    opacity: 0,
    y: 6,
  };
  const animate = {
    opacity: 1,
    y: 0,
  };
  return (
    <MotionConfig reducedMotion="user">
      <div className="
        glass-canvas flex h-dvh flex-col overflow-hidden bg-recess
        text-foreground
      "
      >
        {/* The titlebar runs the full width, above the rail: the chrome
            frames the window, the rail is a control inside it. */}
        <AppHeader
          trafficLights={systemMenu}
          menu={systemMenu ? null : <AppMenu onCommand={runCommand} />}
          onOpenSearch={() => {
            dialogs.setSearchOpen(true);
          }}
          projectName={shownProject?.name ?? null}
          onReload={projects.reload}
        />
        {/* Below the titlebar, never above it: macOS puts the traffic lights at
            a fixed point in the window and only that row reserves room for them. */}
        <UpdateBanner />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/*
            * The rail sits at the window edge, ahead of the columns, so where
            * you are never scrolls away with what you are looking at.
            */}
          <NavRail
            flagged={findingCount}
            view={view}
            onViewChange={setView}
            versionMark={versionMark}
          />
          {/*
            * The sidebar sizes itself from the columns it holds open, so folding
            * one gives width back to the pane. The dividers are the gaps, so no gap class.
            */}
          <div className="flex min-h-0 min-w-0 flex-1 p-2">
            <SidebarPane
              scope={scope}
              showSessions={view === 'sessions'}
              showAllProjects={view === 'sessions'}
              showActivity={view !== 'health'}
              projects={visibleProjects}
              projectsStatus={projects.status}
              projectNames={projectNames}
              sessions={sessionList}
              sessionsStatus={sessions.status}
              selectedFilePath={selectedFilePath}
              nowMs={nowMs}
              onSelectSession={workspace.selectSession}
              mutations={mutations}
              requests={requests}
            />
            <motion.div
              key={view}
              initial={initial}
              animate={animate}
              transition={fadeTransition}
              className="
                flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg
                border border-border bg-background
              "
            >
              <HistoryAppPane
                view={view}
                nowMs={nowMs}
                selectedProject={shownProject}
                selectedSession={selectedSession}
                workspace={workspace}
                open={open}
                agentSetup={agentSetup}
                stats={stats}
                edits={edits}
                requests={requests}
                onPluginToggle={togglePlugin}
              />
            </motion.div>
          </div>
        </div>

        <HistoryAppDialogs
          dialogs={dialogs}
          search={search}
          projectNames={projectNames}
          onJump={workspace.jumpToHit}
        />
      </div>
    </MotionConfig>
  );
};
