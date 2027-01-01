import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { ExportIcon, TrashIcon } from '@ui/index';

import type { FC } from 'react';

export interface SessionSelectionBarProps {
  readonly selectedCount: number;
  readonly onDelete: () => void;
  readonly onExport: () => void;
  readonly busy?: boolean;
}

const styles = stylex.create({
  pill: {
    '--radius-md': '999px',
    'display': 'flex',
    'gap': '0.25rem',
    'borderColor': colors.border,
    'borderRadius': '999px',
    'borderStyle': 'solid',
    'borderWidth': '1px',
    'padding': '0.3125rem',
    'backgroundColor': colors.popover,
    'boxShadow': '0 0.75rem 2rem rgb(0 0 0 / 35%)',
    'pointerEvents': 'auto',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

// Floats over the foot of the list while something is picked.
export const SessionSelectionBar: FC<SessionSelectionBarProps> = ({
  selectedCount,
  onDelete,
  onExport,
  busy = false,
}) => {
  const { t } = useTranslation('sidebar');

  return (
    <div data-selection-bar {...stylex.props(styles.pill)}>
      <Button
        size="sm"
        variant="ghost"
        busy={busy}
        onClick={onExport}
      >
        <ExportIcon {...stylex.props(styles.icon)} />
        {t('exportAction')}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        busy={busy}
        onClick={onDelete}
      >
        <TrashIcon {...stylex.props(styles.icon)} />
        {t('deleteCount', { count: selectedCount })}
      </Button>
    </div>
  );
};
