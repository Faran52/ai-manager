import { useTranslation } from 'react-i18next';

import { Clipboard, IconButton } from '@burni-ui/react';

import { CodeIcon } from '@ui/index';

import type { FC } from 'react';

export interface TurnActionsProps {
  readonly text: string;
  readonly raw: boolean;
  readonly onToggleRaw: () => void;
}

// Out of the way until the turn is pointed at or tabbed into.
export const TurnActions: FC<TurnActionsProps> = ({
  text,
  raw,
  onToggleRaw,
}) => {
  const { t } = useTranslation('common');

  return (
    <div
      className="
        absolute inset-e-0 -top-1 z-10 flex rounded-lg bg-background opacity-0
        transition-opacity
        group-focus-within/turn:opacity-100
        group-hover/turn:opacity-100
      "
      data-turn-actions
    >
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
        <CodeIcon className="size-3.5" />
      </IconButton>
    </div>
  );
};
