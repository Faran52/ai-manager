import { useCallback } from 'react';

import {
  deleteProject,
  deleteSession,
  renameSession,
} from '@lib/apis/apiClient';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';
import type { SidebarMutations } from '../../sidebar';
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

  const onDeleteSession = useCallback(async (session: SessionSummary) => {
    await deleteSession({
      agent: session.agent,
      filePath: session.filePath,
      actualSessionId: session.actualSessionId,
    });

    if (selectedFilePath === session.filePath) {
      setSelectedFilePath(null);
    }

    reloadSessions();
    reloadProjects();
  }, [
    reloadProjects,
    reloadSessions,
    selectedFilePath,
    setSelectedFilePath,
  ]);

  const mutations: SidebarMutations = {
    onDeleteProject,
    onRenameSession,
    onDeleteSession,
  };
  return mutations;
};
