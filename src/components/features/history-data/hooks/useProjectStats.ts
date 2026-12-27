import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import { fetchStats } from '@lib/apis/apiClient';
import { projectKeyOf, type ProjectSummary } from '@services/history/historyService';

import {
  type AsyncResource,
  type AsyncSnapshot,
  runLoad,
} from '../utils/asyncResourceUtils';

import type { ProjectStats } from '@services/stats/statsService';

const NO_STATS = null;

export const useProjectStats = (project: ProjectSummary | null): AsyncResource<ProjectStats | null> => {
  const [snapshot, setSnapshot] = useState<AsyncSnapshot<ProjectStats | null>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const projectKey = project == null ? '' : projectKeyOf(project.agent, project.id);
  const [prevProjectKey, setPrevProjectKey] = useState(projectKey);

  if (projectKey !== prevProjectKey) {
    setPrevProjectKey(projectKey);
    setSnapshot({ status: 'loading' });
  }

  useEffect(() => {
    let active = true;

    void runLoad(
      async () => {
        if (project == null) {
          return NO_STATS;
        }

        const response = await fetchStats({
          projectId: project.id,
          agent: project.agent,
        });

        return response.stats;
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
  }, [nonce, project]);

  const reload = useCallback(() => {
    setNonce((value) => {
      return value + 1;
    });
  }, []);

  const asyncResource: AsyncResource<ProjectStats | null> = {
    ...snapshot,
    reload,
  };
  return asyncResource;
};
