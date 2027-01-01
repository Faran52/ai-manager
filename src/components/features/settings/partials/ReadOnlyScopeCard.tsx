import { useTranslation } from 'react-i18next';

import { Panel } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { LockIcon } from '@ui/index';

import { KeyChips } from './KeyChips';
import { SettingsFilePath } from './SettingsFilePath';

import type { ScopeSettings } from '@services/settings/settingsService';
import type { FC } from 'react';

export interface ReadOnlyScopeCardProps {
  readonly scope: ScopeSettings;
}

const styles = stylex.create({
  card: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.75rem',
  },
  notice: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'flex-start',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.mutedForeground,
  },
  icon: {
    flexShrink: 0,
    marginTop: '0.125rem',
    width: '0.875rem',
    height: '0.875rem',
  },
  readOnly: {
    fontWeight: 500,
    color: colors.foreground,
  },
  nothing: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

export const ReadOnlyScopeCard: FC<ReadOnlyScopeCardProps> = ({ scope }) => {
  const { t } = useTranslation('settings');

  return (
    <Panel {...stylex.props(styles.card)}>
      <SettingsFilePath scope={scope} />
      {/* One quiet line, not a warning banner: nothing has gone wrong. */}
      <p {...stylex.props(styles.notice)}>
        <LockIcon {...stylex.props(styles.icon)} />
        <span>
          <span {...stylex.props(styles.readOnly)}>{t('readOnly')}</span>
          {` ${t('readOnlyHint')}`}
        </span>
      </p>
      <div data-holds>
        {/*
          A file that is not on disk holds nothing by definition, so the
          two together said the same thing twice.
        */}
        {scope.preservedKeys.length === 0
          ? (
              <p {...stylex.props(styles.nothing)}>
                {scope.exists ? t('holdsNothing') : t('notPresentHint')}
              </p>
            )
          : <KeyChips label={t('holds')} keys={scope.preservedKeys} />}
      </div>
    </Panel>
  );
};
