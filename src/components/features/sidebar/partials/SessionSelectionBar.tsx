import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';

import { ExportIcon, TrashIcon } from '@ui/index';

import type { FC } from 'react';

export interface SessionSelectionBarProps {
  readonly selectedCount: number;
  readonly onDelete: () => void;
  readonly onExport: () => void;
  readonly busy?: boolean;
}

// Floats over the foot of the list while something is picked.
export const SessionSelectionBar: FC<SessionSelectionBarProps> = ({
  selectedCount,
  onDelete,
  onExport,
  busy = false,
}) => {
  const { t } = useTranslation('sidebar');

  return (
    <div className="selection-pill" data-selection-bar>
      <Button
        size="sm"
        variant="ghost"
        busy={busy}
        onClick={onExport}
      >
        <ExportIcon className="size-3.5" />
        {t('exportAction')}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        busy={busy}
        onClick={onDelete}
      >
        <TrashIcon className="size-3.5" />
        {t('deleteCount', { count: selectedCount })}
      </Button>
    </div>
  );
};
