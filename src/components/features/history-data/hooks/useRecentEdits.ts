import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import { fetchRecentEdits } from '@lib/apis/apiClient';
import { projectKeyOf, type ProjectSummary } from '@services/history/historyService';

import {
  type AsyncResource,
  type AsyncSnapshot,
  runLoad,
} from '../utils/asyncResourceUtils';

import type { EditedFile } from '@services/edits/editsService';

const EMPTY: readonly EditedFile[] = [];

/*
 * A null project asks about the whole machine rather than nothing at all, so
 * the board answers in both scopes; `enabled` is what decides whether to ask.
 */
export const useRecentEdits = (
  project: ProjectSummary | null,
  enabled = true,
): AsyncResource<readonly EditedFile[]> => {
  const [snapshot, setSnapshot] = useState<AsyncSnapshot<readonly EditedFile[]>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const chosen = project == null ? '' : projectKeyOf(project.agent, project.id);
  const projectKey = `${String(enabled)} ${chosen}`;
  const [prevProjectKey, setPrevProjectKey] = useState(projectKey);

  if (projectKey !== prevProjectKey) {
    setPrevProjectKey(projectKey);
    setSnapshot({ status: 'loading' });
  }

  useEffect(() => {
    let active = true;

    void runLoad(
      async () => {
        if (!enabled) {
          return EMPTY;
        }

        const value = project == null
          ? {}
          : {
              agent: project.agent,
              projectId: project.id,
            };
        const recentEdits = (await fetchRecentEdits(value));
        return recentEdits.files;
      },
      (next) => {
        if (active) {
          setSnapshot(next);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [
    enabled,
    nonce,
    project,
  ]);

  const reload = useCallback(() => {
    setNonce((value) => {
      return value + 1;
    });
  }, []);

  const asyncResource: AsyncResource<readonly EditedFile[]> = {
    ...snapshot,
    reload,
  };
  return asyncResource;
};
