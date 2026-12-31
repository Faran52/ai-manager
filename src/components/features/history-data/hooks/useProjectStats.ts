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

export type StatsRange = '7' | '30' | 'all';

export interface ProjectStatsResource extends AsyncResource<ProjectStats | null> {
  readonly range: StatsRange;
  readonly setRange: (range: StatsRange) => void;
}

const NO_STATS = null;

export const useProjectStats = (project: ProjectSummary | null): ProjectStatsResource => {
  const [range, setRange] = useState<StatsRange>('30');
  const [snapshot, setSnapshot] = useState<AsyncSnapshot<ProjectStats | null>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const projectKey = project == null ? '' : projectKeyOf(project.agent, project.id);
  const reportKey = `${range}:${projectKey}`;
  const [prevReportKey, setPrevReportKey] = useState(reportKey);

  if (reportKey !== prevReportKey) {
    setPrevReportKey(reportKey);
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
          ...range === 'all' ? {} : { days: Number(range) },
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
  }, [
    nonce,
    project,
    range,
  ]);

  const reload = useCallback(() => {
    setNonce((value) => {
      return value + 1;
    });
  }, []);

  const resource: ProjectStatsResource = {
    ...snapshot,
    reload,
    range,
    setRange,
  };
  return resource;
};
