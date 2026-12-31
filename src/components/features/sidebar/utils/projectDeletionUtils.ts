import { sumBy } from 'es-toolkit';

import type { ProjectSummary } from '@services/history/historyService';
import type { TreeProjectGroup } from './projectTreeUtils';

// One folder's stored chats, over every agent about to lose them.
export interface ProjectDeletion {
  readonly name: string;
  readonly path: string | undefined;
  readonly projects: readonly ProjectSummary[];
  // False when a filter or a single agent leaves some of the folder's chats out.
  readonly everything: boolean;
}

export const chatsIn = (deletion: ProjectDeletion): number => {
  return sumBy(deletion.projects, (project) => {
    return project.sessionCount;
  });
};

export const deletionOf = (
  group: TreeProjectGroup,
  projects: readonly ProjectSummary[],
): ProjectDeletion => {
  const deletion: ProjectDeletion = {
    name: group.name,
    path: group.actualPath,
    projects,
    everything: projects.length === group.storedCount,
  };
  return deletion;
};
