import {
  type FC,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';

import { PERCENT } from '@lib/utils/formatUtils';

import { DownloadIcon } from '@ui/index';

import { useUpdateProbe } from './hooks/useUpdateProbe';

/*
 * The launch check, the only one the reader never asks for. Nothing but an
 * available version puts a row on screen, so a failure stays silent.
 */
export const UpdateBanner: FC = () => {
  const { t } = useTranslation('update');
  const {
    stage,
    version,
    progress,
    check,
    install,
  } = useUpdateProbe();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    check();
  }, [check]);

  // The row stays while the download runs: it is what says the download is on.
  if (dismissed || (stage !== 'available' && stage !== 'downloading')) {
    return null;
  }

  const percent = progress == null ? undefined : Math.round(progress * PERCENT);

  const progressStyle = percent == null ? undefined : { width: `${String(percent)}%` };

  let line = t('available', { version });

  if (stage === 'downloading') {
    line = percent == null ? t('downloading') : t('downloadingPercent', { percent });
  }

  return (
    <div
      className="
        relative flex items-center gap-2 overflow-hidden border-b border-border
        bg-primary/10 px-3 py-1.5 text-xs text-foreground-2
      "
      data-update-banner
    >
      <DownloadIcon className="size-3.5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate">
        {line}
      </span>
      {stage === 'available' && install != null && (
        <Button
          size="sm"
          variant="primary"
          onClick={install}
        >
          {t('install')}
        </Button>
      )}
      {stage === 'available' && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDismissed(true);
          }}
        >
          {t('later')}
        </Button>
      )}
      {percent != null && stage === 'downloading' && (
        <span
          className="
            absolute inset-x-0 bottom-0 h-0.5 bg-primary transition-[width]
          "
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          style={progressStyle}
        />
      )}
    </div>
  );
};
