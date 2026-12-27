import { initI18n } from '@i18n/index';

import { SettingsPanes } from '../settings';
import { useTheme } from '../theme';

import type { FC } from 'react';

initI18n();

/*
 * The whole of the Settings window. It shares no memory with the window that opened
 * it, so it reads preferences itself and its writes reach that one through storage.
 */
export const SettingsApp: FC = () => {
  const theme = useTheme();

  return (
    <main className="glass-canvas flex h-dvh bg-popover text-foreground" data-settings-window>
      <SettingsPanes themeMode={theme.mode} onThemeChange={theme.setMode} />
    </main>
  );
};
