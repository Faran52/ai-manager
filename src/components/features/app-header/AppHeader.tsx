import { useTranslation } from 'react-i18next';

import { FolderIcon, SearchIcon } from '@ui/index';

import { RefreshButton } from './RefreshButton';

import type { FC, ReactNode } from 'react';

export type AppView = 'sessions' | 'analytics' | 'health';

export interface AppHeaderProps {
  // The app menu, where the system draws no menu bar.
  readonly menu?: ReactNode;
  // The project the columns are scoped to, or null for the whole machine.
  readonly projectName: string | null;
  readonly onOpenSearch: () => void;
  readonly onReload: () => void;
}

// The window carries no wordmark: the OS names it.
export const AppHeader: FC<AppHeaderProps> = ({
  menu,
  projectName,
  onOpenSearch,
  onReload,
}) => {
  const { t } = useTranslation('common');

  return (
    <header className="titlebar" data-app-header>
      {menu}
      <span className="context-chip">
        <FolderIcon className="size-3" />
        <span className="max-w-40 truncate">{projectName ?? t('allProjects')}</span>
      </span>

      <button
        type="button"
        onClick={onOpenSearch}
        aria-label={t('searchAllChats')}
        className="titlebar-search"
      >
        <SearchIcon className="size-3" />
        {t('searchPlaceholder')}
        <kbd className="
          ms-1 rounded-xs border border-border px-1 font-mono text-eyebrow
          text-faint
        "
        >
          /
        </kbd>
      </button>

      <div className="ms-auto flex shrink-0 items-center gap-1">
        <RefreshButton onReload={onReload} />
      </div>
    </header>
  );
};
