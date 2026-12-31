import { Button } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { PlusIcon } from '@ui/index';

import type { FC, ReactNode } from 'react';

export interface EditorHeaderProps {
  readonly title: string;
  readonly hint: string;
  readonly count: number;
  readonly mark?: ReactNode;
  readonly adding: boolean;
  readonly addLabel: string;
  readonly addTitle: string;
  readonly onAdd: () => void;
}

const styles = stylex.create({
  header: {
    display: 'grid',
    gap: '0.125rem',
  },
  title: {
    display: 'flex',
    gap: '0.375rem',
    alignItems: 'center',
    fontSize: '0.75rem',
    fontWeight: 600,
    lineHeight: 1.3334,
    color: colors.foreground,
  },
  count: {
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    fontWeight: 400,
    color: colors.mutedForeground,
  },
  add: {
    marginInlineStart: 'auto',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  hint: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

export const EditorHeader: FC<EditorHeaderProps> = ({
  title,
  hint,
  count,
  mark,
  adding,
  addLabel,
  addTitle,
  onAdd,
}) => {
  const openControl = { title: addTitle };

  return (
    <header {...stylex.props(styles.header)}>
      <h4 {...stylex.props(styles.title)}>
        {mark}
        <span>{title}</span>
        <span {...stylex.props(styles.count)}>{count}</span>
        {/*
          The field lives behind this: four empty inputs read as a blank form.
          Hidden while the field is open so only one Add is on screen.
        */}
        {!adding && (
          <span {...stylex.props(styles.add)}>
            <Button
              size="sm"
              variant="ghost"
              control={openControl}
              onClick={onAdd}
            >
              <PlusIcon {...stylex.props(styles.icon)} />
              {addLabel}
            </Button>
          </span>
        )}
      </h4>
      <p {...stylex.props(styles.hint)}>{hint}</p>
    </header>
  );
};
