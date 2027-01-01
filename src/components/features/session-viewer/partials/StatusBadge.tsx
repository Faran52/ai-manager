import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import {
  ClockIcon,
  ProhibitedIcon,
  WarningIcon,
} from '@ui/index';

import type { ToolStatus } from '@services/history/historyService';
import type { FC, ReactNode } from 'react';

export interface StatusBadgeProps {
  readonly status: ToolStatus;
  readonly pending: boolean;
}

interface StatusLook {
  readonly icon: ReactNode;
  readonly labelKey: string;
}

const styles = stylex.create({
  badge: {
    borderRadius: '9999px',
    gap: '0.25rem',
    paddingBlock: '0.125rem',
    paddingInline: '0.375rem',
    alignItems: 'center',
    display: 'inline-flex',
    flexShrink: 0,
    fontFamily: fonts.sans,
    fontSize: textSizes.figure,
    fontWeight: 500,
  },
  pending: {
    backgroundColor: `color-mix(in oklab, ${colors.warn} 15%, transparent)`,
    color: colors.warn,
  },
  error: {
    backgroundColor: `color-mix(in oklab, ${colors.destructive} 15%, transparent)`,
    color: colors.destructive,
  },
  interrupted: {
    backgroundColor: colors.muted,
    color: colors.mutedForeground,
  },
  icon: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

const LOOKS: Record<Exclude<ToolStatus, 'ok'> | 'pending', StatusLook> = {
  pending: {
    icon: <ClockIcon {...stylex.props(styles.icon)} />,
    labelKey: 'statusPending',
  },
  error: {
    icon: <WarningIcon {...stylex.props(styles.icon)} />,
    labelKey: 'statusError',
  },
  interrupted: {
    icon: <ProhibitedIcon {...stylex.props(styles.icon)} />,
    labelKey: 'statusInterrupted',
  },
};

export const StatusBadge: FC<StatusBadgeProps> = ({ status, pending }) => {
  const { t } = useTranslation('session');
  const state = pending ? 'pending' : status;

  if (state === 'ok') {
    return null;
  }

  const look = LOOKS[state];

  return (
    <span
      data-status-badge={state}
      {...stylex.props(styles.badge, styles[state])}
    >
      {look.icon}
      {t(look.labelKey)}
    </span>
  );
};
