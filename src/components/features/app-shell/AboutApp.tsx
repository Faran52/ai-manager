import { initI18n } from '@i18n/index';

import { useUpdateProbe } from '../updates';

import { useDesktop } from './hooks/useDesktop';
import { AboutPanel } from './partials/AboutPanel';

import type { FC } from 'react';

initI18n();

/*
 * The whole of the About window. A second window is a second JavaScript context,
 * so this reads the version out of the build and asks the feed itself.
 */
export const AboutApp: FC = () => {
  const probe = useUpdateProbe();
  const desktop = useDesktop();

  return (
    <main
      className="
        glass-canvas grid h-dvh place-items-center bg-background px-6 py-5
        text-foreground
      "
      data-about-window
    >
      <AboutPanel
        stage={probe.stage}
        version={probe.version}
        onCheck={desktop ? probe.check : undefined}
      />
    </main>
  );
};
