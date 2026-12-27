import { SearchDialog } from '@features/search';

import { ShortcutsDialog } from './ShortcutsDialog';

import type { ComponentProps, FC } from 'react';
import type { useAppShortcuts } from '../hooks/useAppShortcuts';

export interface HistoryAppDialogsProps {
  readonly dialogs: ReturnType<typeof useAppShortcuts>;
  readonly search: ComponentProps<typeof SearchDialog>['search'];
  readonly projectNames: ComponentProps<typeof SearchDialog>['projectNames'];
  readonly onJump: ComponentProps<typeof SearchDialog>['onJump'];
}

export const HistoryAppDialogs: FC<HistoryAppDialogsProps> = ({
  dialogs,
  search,
  projectNames,
  onJump,
}) => {
  const {
    shortcutsOpen,
    setShortcutsOpen,
    searchOpen,
    setSearchOpen,
  } = dialogs;

  return (
    <>
      <ShortcutsDialog
        open={shortcutsOpen}
        onClose={() => {
          setShortcutsOpen(false);
        }}
      />

      <SearchDialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
        }}
        search={search}
        projectNames={projectNames}
        onJump={onJump}
      />
    </>
  );
};
