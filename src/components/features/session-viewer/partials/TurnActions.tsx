import { useTranslation } from 'react-i18next';

import { Clipboard, IconButton } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  motion,
  radii,
} from '@styles/tokens.stylex';

import { CodeIcon } from '@ui/index';

import type { FC } from 'react';

export interface TurnActionsProps {
  readonly text: string;
  readonly raw: boolean;
  readonly onToggleRaw: () => void;
}

const styles = stylex.create({
  actions: {
    borderRadius: radii.lg,
    backgroundColor: colors.background,
    display: 'flex',
    insetInlineEnd: 0,
    opacity: {
      default: 0,
      [stylex.when.ancestor(':hover')]: 1,
      [stylex.when.ancestor(':focus-within')]: 1,
    },
    position: 'absolute',
    transitionDuration: motion.fast,
    transitionProperty: 'opacity',
    transitionTimingFunction: motion.ease,
    zIndex: 10,
    top: '-0.25rem',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

// Out of the way until the turn is pointed at or tabbed into.
export const TurnActions: FC<TurnActionsProps> = ({
  text,
  raw,
  onToggleRaw,
}) => {
  const { t } = useTranslation('common');

  return (
    <div data-turn-actions {...stylex.props(styles.actions)}>
      <Clipboard
        value={text}
        copyLabel={t('copy')}
        copiedLabel={t('copied')}
      />
      <IconButton
        label={t('viewRaw')}
        pressed={raw}
        onClick={onToggleRaw}
        size="sm"
      >
        <CodeIcon {...stylex.props(styles.icon)} />
      </IconButton>
    </div>
  );
};
