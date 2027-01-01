import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import { fetchRecentEdits } from '@lib/apis/apiClient';
import { sessionLabel, type SessionSummary } from '@services/history/historyService';

import {
  type AsyncResource,
  type AsyncSnapshot,
  runLoad,
} from '../utils/asyncResourceUtils';

import type { EditedFile } from '@services/edits/editsService';

const EMPTY: readonly EditedFile[] = [];
const NO_SESSION: AsyncSnapshot<readonly EditedFile[]> = {
  status: 'ready',
  data: EMPTY,
};

export const useRecentEdits = (session: SessionSummary | null): AsyncResource<readonly EditedFile[]> => {
  const [snapshot, setSnapshot] = useState<AsyncSnapshot<readonly EditedFile[]>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const sessionKey = session?.filePath;
  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);

  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setSnapshot({ status: 'loading' });
  }

  useEffect(() => {
    let active = true;

    void runLoad(
      async () => {
        if (session == null) {
          return EMPTY;
        }

        const recentEdits = await fetchRecentEdits({
          agent: session.agent,
          id: session.id,
          filePath: session.filePath,
          title: sessionLabel(session),
          modifiedMs: session.modifiedMs,
        });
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
    nonce,
    session,
  ]);

  const reload = useCallback(() => {
    setNonce((value) => {
      return value + 1;
    });
  }, []);

  const asyncResource: AsyncResource<readonly EditedFile[]> = {
    ...(session == null ? NO_SESSION : snapshot),
    reload,
  };
  return asyncResource;
};
