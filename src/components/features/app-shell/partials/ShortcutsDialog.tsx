import { useTranslation } from 'react-i18next';

import { Dialog } from '@burni-ui/react';

import {
  appShortcuts,
  type ShortcutId,
  shortcutOrder,
} from '@config/shortcuts';

import { isApplePlatform } from '@utils/platformUtils';
import { shortcutLabel } from '@utils/shortcutUtils';

import type { FC } from 'react';

export interface ShortcutsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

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
      <dl className="grid gap-1" data-shortcut-list>
        {shortcutOrder
          .map((id) => {
            return (
              <div
                key={id}
                className="
                  flex items-center justify-between gap-4 rounded-md px-2 py-1.5
                  odd:bg-muted/40
                "
              >
                <dt className="text-sm text-foreground">{t(LABEL_KEYS[id])}</dt>
                <dd>
                  <kbd className="
                    rounded-sm border border-border bg-background px-1.5 py-0.5
                    font-mono text-body text-muted-foreground
                  "
                  >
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
