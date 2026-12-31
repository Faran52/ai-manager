import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';

import { appConfig } from '@config/appConfig';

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
          className="
            text-eyebrow leading-none font-medium text-muted-foreground
            tabular-nums
          "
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
        className="text-primary"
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
            className="transition-[stroke-dashoffset]"
          />
        </svg>
      </span>
      {tip.surface}
    </>
  );
};
