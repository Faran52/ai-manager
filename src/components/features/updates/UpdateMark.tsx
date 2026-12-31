import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { appConfig } from '@config/appConfig';
import {
  colors,
  motion,
  textSizes,
} from '@styles/tokens.stylex';

import { PERCENT } from '@lib/utils/formatUtils';

import type { FC } from 'react';
import type { ProbeStage } from './hooks/useUpdateProbe';

export interface UpdateMarkProps {
  readonly stage: ProbeStage;
  readonly progress?: number | undefined;
}

const SIZE = 22;
const CENTRE = SIZE / 2;
const SPIN = `rotate(-90 ${String(SIZE / 2)} ${String(SIZE / 2)})`;
const RADIUS = 8;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const styles = stylex.create({
  version: {
    fontSize: textSizes.eyebrow,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 500,
    lineHeight: 1,
    color: colors.mutedForeground,
  },
  ring: {
    color: colors.primary,
  },
  arc: {
    transitionDuration: motion.fast,
    transitionProperty: 'stroke-dashoffset',
    transitionTimingFunction: motion.ease,
  },
});

export const UpdateMark: FC<UpdateMarkProps> = ({ stage, progress }) => {
  const { t } = useTranslation('update');

  const taken = progress ?? 0;
  const downloading = stage === 'downloading';
  const percentLabel = progress == null
    ? t('downloading')
    : t('downloadingPercent', { percent: Math.round(taken * PERCENT) });

  const label = downloading ? percentLabel : t('installed', { version: appConfig.version });

  const tip = useTooltip({
    content: label,
    placement: 'right',
  });

  if (!downloading) {
    return (
      <>
        <span
          {...tip.control}
          {...stylex.props(styles.version)}
          data-update-mark
        >
          {`v${appConfig.version}`}
        </span>
        {tip.surface}
      </>
    );
  }

  const value = progress == null
    ? {}
    : {
        'aria-valuenow': Math.round(taken * PERCENT),
        'aria-valuemin': 0,
        'aria-valuemax': 100,
      };
  return (
    <>
      <span
        {...tip.control}
        {...stylex.props(styles.ring)}
        role="progressbar"
        aria-label={label}
        {...value}
        data-update-mark="downloading"
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
          aria-hidden="true"
        >
          <circle
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.25}
            strokeWidth={2.5}
          />
          {/* Drawn from the top, so it fills the way a clock reads. */}
          <circle
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - taken)}
            transform={SPIN}
            {...stylex.props(styles.arc)}
          />
        </svg>
      </span>
      {tip.surface}
    </>
  );
};
