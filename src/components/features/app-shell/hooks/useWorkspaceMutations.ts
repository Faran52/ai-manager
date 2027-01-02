import { useCallback } from 'react';

import {
  deleteProject,
  deleteSessions,
  renameSession,
} from '@lib/apis/apiClient';
import { toErrorMessage } from '@utils/errorUtils';

import { deletionBatchesOf } from '../utils/deletionBatchUtils';

import type { SessionMutationBody } from '@lib/apis/contracts';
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

    try {
      await deleteProject({
        agent: project.agent,
        projectId: project.id,
      });

      if (wasSelected) {
        setSelectedProject(null);
        setSelectedFilePath(null);
      }
    }
    finally {
      // A deletion that stops halfway has still taken some of the chats.
      reloadSessions();
      reloadProjects();
    }
  }, [
    reloadProjects,
    reloadSessions,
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

    for (const batch of deletionBatchesOf(sessions)) {
      const targets = batch
        .map((session) => {
          const target: SessionMutationBody = {
            agent: session.agent,
            filePath: session.filePath,
            actualSessionId: session.actualSessionId,
          };
          return target;
        });

      try {
        await deleteSessions({ sessions: targets });

        const isOpenDeleted = batch
          .some((session) => {
            return session.filePath === selectedFilePath;
          });

        if (isOpenDeleted) {
          setSelectedFilePath(null);
        }
      }
      catch (cause: unknown) {
        const reason = toErrorMessage(cause);

        for (const session of batch) {
          failures.push({
            session,
            reason,
          });
        }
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
