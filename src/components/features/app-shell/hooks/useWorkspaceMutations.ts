import { useCallback } from 'react';

import {
  deleteProject,
  deleteSession,
  renameSession,
} from '@lib/apis/apiClient';
import { toErrorMessage } from '@utils/errorUtils';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';
import type { SessionDeleteFailure, SidebarMutations } from '../../sidebar';
import type { WorkspaceSelection } from './useWorkspaceSelection';

// Renames and deletes, each followed by letting go of what is gone and rereading the lists.
export const useWorkspaceMutations = (
  workspace: WorkspaceSelection,
  reloadProjects: () => void,
  reloadSessions: () => void,
): SidebarMutations => {
  const {
    selectedProject,
    selectedFilePath,
    setSelectedProject,
    setSelectedFilePath,
  } = workspace;

  const onDeleteProject = useCallback(async (project: ProjectSummary) => {
    const wasSelected = selectedProject?.id === project.id && selectedProject.agent === project.agent;

    await deleteProject({
      agent: project.agent,
      projectId: project.id,
    });

    if (wasSelected) {
      setSelectedProject(null);
      setSelectedFilePath(null);
    }

    reloadProjects();
  }, [
    reloadProjects,
    selectedProject,
    setSelectedFilePath,
    setSelectedProject,
  ]);

  const onRenameSession = useCallback(async (session: SessionSummary, title: string) => {
    await renameSession({
      agent: session.agent,
      filePath: session.filePath,
      actualSessionId: session.actualSessionId,
      title,
    });

    reloadSessions();
  }, [reloadSessions]);

  const onDeleteSessions = useCallback(async (sessions: readonly SessionSummary[]) => {
    const failures: SessionDeleteFailure[] = [];

    for (const session of sessions) {
      try {
        await deleteSession({
          agent: session.agent,
          filePath: session.filePath,
          actualSessionId: session.actualSessionId,
        });

        if (selectedFilePath === session.filePath) {
          setSelectedFilePath(null);
        }
      }
      catch (cause: unknown) {
        const failure: SessionDeleteFailure = {
          session,
          reason: toErrorMessage(cause),
        };

        failures.push(failure);
      }
    }

    reloadSessions();
    reloadProjects();

    return failures;
  }, [
    reloadProjects,
    reloadSessions,
    selectedFilePath,
    setSelectedFilePath,
  ]);

  const mutations: SidebarMutations = {
    onDeleteProject,
    onRenameSession,
    onDeleteSessions,
  };
  return mutations;
};
