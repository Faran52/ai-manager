import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { formatTokens } from '@utils/formatUtils';

import type { SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';

export interface TopSessionsProps {
  readonly onOpenSession: (session: SessionTokenTotals) => void;
  readonly sessions: readonly SessionTokenTotals[];
  readonly usageRecorded: boolean;
}

const styles = stylex.create({
  list: {
    marginInline: '-0.5rem',
  },
  item: {
    borderBlockEndColor: colors.hair,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: { 'default': '1px', ':last-child': 0 },
  },
  session: {
    display: 'flex',
    gap: '1rem',
    alignItems: 'center',
    padding: '0.5rem',
    borderRadius: radii.md,
    width: '100%',
    backgroundColor: { 'default': null, ':hover': { 'default': null, '@media (hover: hover)': colors.accent } },
    fontSize: textSizes.body,
    textAlign: 'start',
  },
  title: {
    overflow: 'hidden',
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: colors.foreground,
  },
  turns: {
    flexShrink: 0,
    color: colors.mutedForeground,
  },
  tokens: {
    flexShrink: 0,
    minWidth: '3rem',
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
  },
});

export const TopSessions: FC<TopSessionsProps> = ({
  sessions,
  onOpenSession,
  usageRecorded,
}) => {
  const { t } = useTranslation('analytics');

  return (
    <ul {...stylex.props(styles.list)} data-top-sessions>
      {sessions
        .map((session) => {
          const title = session.title ?? session.sessionId;

          return (
            <li key={session.sessionId} {...stylex.props(styles.item)}>
              <button
                type="button"
                onClick={() => {
                  onOpenSession(session);
                }}
                {...stylex.props(styles.session)}
              >
                <span
                  dir="auto"
                  title={title}
                  {...stylex.props(styles.title)}
                >
                  {title}
                </span>
                <span {...stylex.props(styles.turns)}>
                  {t('turnCount', { count: session.messages })}
                </span>
                {usageRecorded && (
                  <span {...stylex.props(styles.tokens)}>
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
