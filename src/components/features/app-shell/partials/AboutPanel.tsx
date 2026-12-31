import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { appConfig } from '@config/appConfig';
import { colors, textSizes } from '@styles/tokens.stylex';

import { versionLine } from '../utils/aboutUtils';

import type { FC } from 'react';
import type { ProbeStage } from '../../updates';

export interface AboutPanelProps {
  readonly stage: ProbeStage;
  readonly version: string | undefined;
  readonly onCheck: () => void;
}

const styles = stylex.create({
  panel: {
    display: 'grid',
    gap: '1rem',
    justifyItems: 'center',
    width: '100%',
  },
  icon: {
    borderRadius: '22%',
    width: '5rem',
    height: '5rem',
    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 30%), 0 4px 6px -4px rgb(0 0 0 / 30%)',
  },
  identity: {
    display: 'grid',
    gap: '0.125rem',
    textAlign: 'center',
  },
  name: {
    fontSize: textSizes.metric,
    fontWeight: 600,
    color: colors.foreground,
    letterSpacing: '-0.025em',
  },
  version: {
    fontSize: textSizes.ui,
    fontVariantNumeric: 'tabular-nums',
    color: colors.mutedForeground,
  },
  updates: {
    display: 'grid',
    gap: '0.5rem',
    justifyItems: 'center',
    width: '100%',
  },
  // The whole window drags, and a dragged region swallows clicks.
  clickable: {
    display: 'grid',
    WebkitAppRegion: 'no-drag',
  },
  report: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
    textAlign: 'center',
    minHeight: '1rem',
  },
  failed: {
    color: colors.destructive,
  },
});

export const AboutPanel: FC<AboutPanelProps> = ({
  stage,
  version,
  onCheck,
}) => {
  const { t } = useTranslation('common');
  const { t: tUpdate } = useTranslation('update');

  const report: Record<ProbeStage, string> = {
    idle: '',
    checking: tUpdate('checking'),
    upToDate: tUpdate('upToDate'),
    available: tUpdate('available', { version }),
    unpublished: tUpdate('upToDate'),
    downloading: tUpdate('downloading'),
    failed: tUpdate('checkFailed'),
  };

  const built = versionLine(t('version', { version: appConfig.version }), appConfig.buildCommit);

  return (
    <div {...stylex.props(styles.panel)} data-about-panel>
      {/* Decorative: the name below says the same thing, in words. */}
      <img
        alt=""
        src="/icon-180.png"
        {...stylex.props(styles.icon)}
      />

      <div {...stylex.props(styles.identity)}>
        <h2 {...stylex.props(styles.name)}>AI Manager</h2>
        <p {...stylex.props(styles.version)} data-about-version>
          {built}
        </p>
      </div>

      <div {...stylex.props(styles.updates)}>
        <div {...stylex.props(styles.clickable)}>
          <Button
            variant="subtle"
            size="sm"
            busy={stage === 'checking'}
            onClick={onCheck}
            data-about-check
          >
            {t('checkUpdates')}
          </Button>
        </div>

        {/* Held open rather than conditional, so an answer does not shift the
            button out from under the cursor that just pressed it. Being
            current is silence; only the failure takes a colour. */}
        <p
          data-about-report
          {...stylex.props(styles.report, stage === 'failed' && styles.failed)}
        >
          {report[stage]}
        </p>
      </div>
    </div>
  );
};
