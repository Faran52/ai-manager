import {
  type FC,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, motion } from '@styles/tokens.stylex';

import { PERCENT } from '@lib/utils/formatUtils';

import { DownloadIcon } from '@ui/index';

import { useUpdateProbe } from './hooks/useUpdateProbe';

const styles = stylex.create({
  banner: {
    position: 'relative',
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    paddingBlock: '0.375rem',
    paddingInline: '0.75rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.foreground2,
    backgroundColor: `color-mix(in oklab, ${colors.primary} 10%, transparent)`,
    overflow: 'hidden',
  },
  icon: {
    flexShrink: 0,
    width: '0.875rem',
    height: '0.875rem',
    color: colors.primary,
  },
  line: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  bar: {
    position: 'absolute',
    bottom: 0,
    insetInline: 0,
    height: '0.125rem',
    backgroundColor: colors.primary,
    transitionDuration: motion.fast,
    transitionProperty: 'width',
    transitionTimingFunction: motion.ease,
  },
  taken: (width: string) => ({
    width,
  }),
});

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

  const taken = percent == null ? undefined : styles.taken(`${String(percent)}%`);

  let line = t('available', { version });

  if (stage === 'downloading') {
    line = percent == null ? t('downloading') : t('downloadingPercent', { percent });
  }

  return (
    <div
      {...stylex.props(styles.banner)}
      data-update-banner
    >
      <DownloadIcon {...stylex.props(styles.icon)} />
      <span {...stylex.props(styles.line)}>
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
          {...stylex.props(styles.bar, taken)}
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      )}
    </div>
  );
};
