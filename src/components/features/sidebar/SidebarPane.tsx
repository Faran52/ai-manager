import {
  type FC,
  type MouseEvent,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { AnimatePresence } from 'motion/react';

import { agentBadgeLabel } from '@config/agents';

import { ScreenReaderText, useMutationRunner } from '@ui/index';

import {
  PROJECTS_WIDTH,
  SESSIONS_WIDTH,
  usePaneLayout,
} from './hooks/usePaneLayout';
import { useSessionFilters } from './hooks/useSessionFilters';
import { useSessionSelection } from './hooks/useSessionSelection';
import {
  ColumnGap,
  ConfirmDeleteDialog,
  ConfirmDeleteProjectDialog,
  ProjectsColumn,
  type ProjectScope,
  RenameSessionDialog,
  SessionsColumn,
  SidebarContextMenu,
  type SidebarMenuTarget,
} from './partials';
import { chatsIn, type ProjectDeletion } from './utils/projectDeletionUtils';
import { countThreads } from './utils/sessionThreadUtils';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';
import type { AsyncStatus } from '../history-data';
import type { ChatRequests } from './hooks/useChatRequests';

export interface SessionDeleteFailure {
  readonly session: SessionSummary;
  readonly reason: string;
}

export interface SidebarMutations {
  readonly onDeleteProject: (project: ProjectSummary) => Promise<void>;
  readonly onRenameSession: (session: SessionSummary, title: string) => Promise<void>;
  // Tries every one, and answers with those that would not go.
  readonly onDeleteSessions: (sessions: readonly SessionSummary[]) => Promise<readonly SessionDeleteFailure[]>;
}

export interface SidebarPaneProps {
  readonly projects: readonly ProjectSummary[];
  readonly projectsStatus: AsyncStatus;
  // Looked up for a session row's project badge, shown only once sessions can
  // span more than one project (a report agent's own, across every project).
  readonly projectNames: ReadonlyMap<string, string>;
  readonly scope: ProjectScope;
  readonly sessions: readonly SessionSummary[];
  readonly sessionsStatus: AsyncStatus;
  readonly selectedFilePath: string | null;
  readonly nowMs: number;
  readonly onSelectSession: (session: SessionSummary) => void;
  readonly mutations: SidebarMutations;
  readonly requests: ChatRequests;
  // The session list belongs to the transcript beside it, so it rides along with
  // the Sessions view only. Health reads the projects column alone.
  readonly showSessions?: boolean;
  // The scope card is pinned above the list where a report can be global.
  readonly showAllProjects?: boolean;
  // Health reads a project as one folder, so its cards carry no agents or session counts.
  readonly showActivity?: boolean;
}

const styles = stylex.create({
  pane: {
    display: 'flex',
    flexShrink: 0,
    minHeight: 0,
    overflow: 'hidden',
  },
});

/*
 * The two folding columns, and the menus, dialogs and live regions above them.
 */
export const SidebarPane: FC<SidebarPaneProps> = ({
  projects,
  projectsStatus,
  projectNames,
  scope,
  sessions,
  sessionsStatus,
  selectedFilePath,
  nowMs,
  onSelectSession,
  mutations,
  requests,
  showSessions = true,
  showAllProjects = true,
  showActivity = true,
}) => {
  const { t } = useTranslation('sidebar');
  const { selectedProject, reportScope } = scope;
  const {
    renaming,
    deleting,
    onRename,
    onDelete,
  } = requests;
  const layout = usePaneLayout();
  const filters = useSessionFilters(sessions, nowMs);
  const { push: pushToast } = useToast();
  const mutation = useMutationRunner((message) => {
    pushToast({
      text: message,
      tone: 'error',
    });
  });
  const [menuTarget, setMenuTarget] = useState<SidebarMenuTarget | null>(null);
  const [copiedLabel, setCopiedLabel] = useState('');
  const [projectDeletion, setProjectDeletion] = useState<ProjectDeletion | null>(null);
  // Escape belongs to the delete dialog while it is up, not to selection mode.
  const selection = useSessionSelection(filters.visibleSessions, selectedFilePath, deleting.length > 0);

  // "All Projects" plus one report agent scopes the session list the same way
  // a single project does; only picking neither leaves it unscoped.
  const sessionsScoped = selectedProject != null || reportScope != null;

  // A project names the export as always; with none selected, a report agent's
  // sessions are named for that agent rather than the generic fallback.
  const scopeName = selectedProject?.name
    ?? (reportScope != null ? agentBadgeLabel(reportScope.agent, reportScope.profile) : undefined);

  const openMenu = (event: MouseEvent, target: SidebarMenuTarget): void => {
    // Picking many rows has actions of its own, along the bottom.
    if (selection.active) {
      event.preventDefault();
    }

    setMenuTarget(target);
  };

  // Changing scope drops any half-made selection: the rows it named are gone.
  const selectProject = (project: ProjectSummary): void => {
    selection.exit();
    scope.onSelectProject(project);
  };

  const selectAllProjects = (): void => {
    selection.exit();
    scope.onSelectAllProjects();
  };

  const columnScope: ProjectScope = {
    ...scope,
    onSelectProject: selectProject,
    onSelectAllProjects: selectAllProjects,
  };

  // Each dialog closes itself only once its action settled cleanly.
  const runRename = async (session: SessionSummary, title: string): Promise<void> => {
    const outcome = await mutation
      .run(() => {
        return mutations.onRenameSession(session, title);
      });

    if (outcome) {
      onRename(null);
    }
  };

  const runDeleteProject = async (deletion: ProjectDeletion): Promise<void> => {
    let left = deletion.projects;
    const outcome = await mutation
      .run(async () => {
        for (const project of deletion.projects) {
          await mutations.onDeleteProject(project);

          left = left.slice(1);
        }
      });

    if (outcome) {
      setProjectDeletion(null);
      pushToast({ text: t('chatsDeleted', { count: chatsIn(deletion) }) });
    }
    else {
      // The agents already done are gone, so another try asks about the rest.
      setProjectDeletion({
        ...deletion,
        projects: left,
        everything: deletion.everything && left.length === deletion.projects.length,
      });
    }
  };

  const runDelete = async (targets: readonly SessionSummary[]): Promise<void> => {
    await mutation
      .run(async () => {
        const failures = await mutations.onDeleteSessions(targets);
        const [failure] = failures;

        onDelete([]);

        // What could not go stays picked, ready for another try.
        if (failure == null) {
          selection.exit();
          pushToast({ text: t('chatsDeleted', { count: countThreads(targets) }) });

          return;
        }

        pushToast({
          text: `${t('chatsNotDeleted', { count: failures.length })} ${failure.reason}`,
          tone: 'error',
        });
      });
  };

  return (
    <aside data-sidebar {...stylex.props(styles.pane)}>
      <SidebarContextMenu
        target={menuTarget}
        onCopied={setCopiedLabel}
        onDeleteProject={setProjectDeletion}
        onRenameSession={onRename}
        onSelectSession={(row) => {
          selection.toggle(row.sessions);
        }}
        onDeleteSessions={onDelete}
      >
        <ProjectsColumn
          column={layout.projects}
          projects={projects}
          projectsStatus={projectsStatus}
          scope={columnScope}
          nowMs={nowMs}
          showAllProjects={showAllProjects}
          showActivity={showActivity}
          onDeleteProject={setProjectDeletion}
          onOpenMenu={(event, project, deletion) => {
            openMenu(event, {
              kind: 'project',
              project,
              deletion,
            });
          }}
        />
        <ColumnGap
          resizable={layout.projects.open}
          label={t('resize')}
          value={layout.projects.width}
          range={PROJECTS_WIDTH}
          onResize={layout.projects.onResize}
        />
        {/* The session list rides with the Sessions view alone: Health
          reads the projects column, and a list of sessions under a report it
          cannot open is one more thing to look past. */}
        <AnimatePresence initial={false}>
          {showSessions && (
            <SessionsColumn
              key="sessions-column"
              column={layout.sessions}
              sessions={sessions}
              sessionsStatus={sessionsStatus}
              scoped={sessionsScoped}
              scopeName={scopeName}
              filters={filters}
              selection={selection}
              selectedFilePath={selectedFilePath}
              projectNames={reportScope != null ? projectNames : null}
              nowMs={nowMs}
              onSelectSession={onSelectSession}
              onOpenMenu={(event, row) => {
                openMenu(event, {
                  kind: 'session',
                  row,
                });
              }}
              onDeleteSessions={onDelete}
            />
          )}
        </AnimatePresence>
        {showSessions && (
          <ColumnGap
            resizable={layout.sessions.open}
            label={t('resizeSidebar')}
            value={layout.sessions.width}
            range={SESSIONS_WIDTH}
            onResize={layout.sessions.onResize}
          />
        )}
      </SidebarContextMenu>
      <RenameSessionDialog
        open={renaming != null}
        session={renaming}
        busy={mutation.busy}
        onClose={() => {
          onRename(null);
        }}
        onConfirm={(session, title) => {
          void runRename(session, title);
        }}
      />
      <ConfirmDeleteProjectDialog
        deletion={projectDeletion}
        nowMs={nowMs}
        busy={mutation.busy}
        onClose={() => {
          setProjectDeletion(null);
        }}
        onConfirm={(deletion) => {
          void runDeleteProject(deletion);
        }}
      />
      <ConfirmDeleteDialog
        sessions={deleting}
        nowMs={nowMs}
        busy={mutation.busy}
        onClose={() => {
          onDelete([]);
        }}
        onConfirm={(targets) => {
          void runDelete(targets);
        }}
      />
      {copiedLabel.length > 0 && <ScreenReaderText role="status">{copiedLabel}</ScreenReaderText>}
    </aside>
  );
};
