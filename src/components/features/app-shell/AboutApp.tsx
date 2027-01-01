import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { initI18n } from '@i18n/index';

import { useUpdateProbe } from '../updates';

import { AboutPanel } from './partials/AboutPanel';

import type { FC } from 'react';

initI18n();

const styles = stylex.create({
  window: {
    display: 'grid',
    placeItems: 'center',
    padding: '1.5rem',
    height: '100dvh',
    color: colors.foreground,
    backgroundColor: colors.popover,
    WebkitAppRegion: 'drag',
  },
});

/*
 * The whole of the About window. A second window is a second JavaScript context,
 * so this reads the version out of the build and asks the feed itself.
 */
export const AboutApp: FC = () => {
  const probe = useUpdateProbe();

  return (
    <main
      {...stylex.props(styles.window)}
      data-app-canvas
      data-about-window
    >
      <AboutPanel
        stage={probe.stage}
        version={probe.version}
        onCheck={probe.check}
      />
    </main>
  );
};
