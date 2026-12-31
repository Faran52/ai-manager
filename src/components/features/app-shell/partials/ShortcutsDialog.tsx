import { useTranslation } from 'react-i18next';

import { Dialog } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  appShortcuts,
  type ShortcutId,
  shortcutOrder,
} from '@config/shortcuts';
import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { isApplePlatform } from '@utils/platformUtils';
import { shortcutLabel } from '@utils/shortcutUtils';

import type { FC } from 'react';

export interface ShortcutsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const styles = stylex.create({
  list: {
    display: 'grid',
    gap: '0.25rem',
  },
  row: {
    display: 'flex',
    gap: '1rem',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: '0.375rem',
    paddingInline: '0.5rem',
    borderRadius: radii.md,
    backgroundColor: {
      'default': null,
      ':nth-child(odd)': `color-mix(in oklab, ${colors.muted} 40%, transparent)`,
    },
  },
  action: {
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    color: colors.foreground,
  },
  shortcut: {
    paddingBlock: '0.125rem',
    paddingInline: '0.375rem',
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: '1px',
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    color: colors.mutedForeground,
    backgroundColor: colors.background,
  },
});

// Keys, not text, the map lives outside the component where t is unavailable.
const LABEL_KEYS: Record<ShortcutId, string> = {
  openSearch: 'shortcutOpenSearch',
  viewSessions: 'shortcutViewSessions',
  viewAnalytics: 'shortcutViewAnalytics',
  viewHealth: 'shortcutViewHealth',
  viewSettings: 'shortcutViewSettings',
  reload: 'shortcutReload',
  toggleNavigator: 'shortcutToggleNavigator',
  showShortcuts: 'shortcutShowShortcuts',
};

export const ShortcutsDialog: FC<ShortcutsDialogProps> = ({ open, onClose }) => {
  const { t } = useTranslation('common');
  const apple = isApplePlatform();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('shortcuts')}
      note={t('shortcutsHint')}
    >
      <dl {...stylex.props(styles.list)} data-shortcut-list>
        {shortcutOrder
          .map((id) => {
            return (
              <div
                key={id}
                {...stylex.props(styles.row)}
              >
                <dt {...stylex.props(styles.action)}>{t(LABEL_KEYS[id])}</dt>
                <dd>
                  <kbd {...stylex.props(styles.shortcut)}>
                    {shortcutLabel(appShortcuts[id], apple)}
                  </kbd>
                </dd>
              </div>
            );
          })}
      </dl>
    </Dialog>
  );
};
