import { useTranslation } from 'react-i18next';

import { Diff } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { changeOf, type FileChange } from '../utils/toolInputUtils';

import type { FC } from 'react';

export interface FileChangeBodyProps {
  readonly input: FileChange;
}

const styles = stylex.create({
  change: {
    gap: '0.25rem',
    display: 'grid',
  },
  note: {
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
  path: {
    fontFamily: fonts.mono,
    wordBreak: 'break-all',
  },
});

export const FileChangeBody: FC<FileChangeBodyProps> = ({ input }) => {
  const { t } = useTranslation('session');
  const hunks = changeOf(input);

  if (hunks.length === 0) {
    return (
      <p data-file-change-empty {...stylex.props(styles.note)}>
        {t('noChangeRequested')}
      </p>
    );
  }

  return (
    <div data-file-change {...stylex.props(styles.change)}>
      <p {...stylex.props(styles.note, styles.path)}>{input.path}</p>
      <Diff data-patch-view hunks={hunks} />
    </div>
  );
};
