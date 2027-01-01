import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { isApplePlatform } from '@utils/platformUtils';
import { initI18n } from '@i18n/index';

import { SettingsPanes } from '../settings';
import { useTheme } from '../theme';

import type { FC } from 'react';

initI18n();

const styles = stylex.create({
  window: {
    display: 'flex',
    height: '100dvh',
    color: colors.foreground,
    backgroundColor: colors.popover,
  },
});

/*
 * The whole of the Settings window. It shares no memory with the window that opened
 * it, so it reads preferences itself and its writes reach that one through storage.
 */
export const SettingsApp: FC = () => {
  const theme = useTheme();

  return (
    <main
      {...stylex.props(styles.window)}
      data-app-canvas
      data-settings-window
    >
      <SettingsPanes
        themeMode={theme.mode}
        onThemeChange={theme.setMode}
        trafficLights={isApplePlatform()}
      />
    </main>
  );
};
