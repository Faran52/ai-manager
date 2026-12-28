import { useTranslation } from 'react-i18next';

import { formatTokens } from '@utils/formatUtils';

import type { SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';

export interface TopSessionsProps {
  readonly onOpenSession: (session: SessionTokenTotals) => void;
  readonly sessions: readonly SessionTokenTotals[];
  readonly usageRecorded: boolean;
}

export const TopSessions: FC<TopSessionsProps> = ({
  sessions,
  onOpenSession,
  usageRecorded,
}) => {
  const { t } = useTranslation('analytics');

  return (
    <ul className="-mx-2 divide-y divide-hair" data-top-sessions>
      {sessions
        .map((session) => {
          return (
            <li key={session.sessionId}>
              <button
                type="button"
                onClick={() => {
                  onOpenSession(session);
                }}
                className="
                  flex w-full items-center gap-4 rounded-md p-2 text-start
                  text-body
                  hover:bg-accent
                "
              >
                <span
                  dir="auto"
                  className="
                    min-w-0 flex-1 truncate foreign-line text-foreground
                  "
                >
                  {session.title ?? session.sessionId}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {t('turnCount', { count: session.messages })}
                </span>
                {usageRecorded && (
                  <span className="
                    min-w-12 shrink-0 text-end font-mono text-figure
                    tabular-nums
                  "
                  >
                    {formatTokens(session.tokens)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
    </ul>
  );
};
