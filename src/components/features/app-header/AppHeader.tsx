import { useTranslation } from 'react-i18next';

import { FolderClosed, Search } from 'lucide-react';

import { SegmentedControl } from '@ui/index';

import type { Scope } from '@features/analytics';
import type { FC, ReactNode } from 'react';

export type AppView = 'sessions' | 'analytics' | 'health';

export interface AppHeaderProps {
  readonly view: AppView;
  // The app menu, where the system draws no menu bar.
  readonly menu?: ReactNode;
  // The project the columns are scoped to, or null for the whole machine.
  readonly projectName: string | null;
  readonly scope: Scope;
  readonly onScopeChange: (scope: Scope) => void;
  readonly onOpenSearch: () => void;
  // A promoted control for the open thing (Copy markdown).
  readonly actions?: ReactNode;
  // The overflow menu, for the less-used actions.
  readonly overflow?: ReactNode;
}

// The window carries no wordmark: on the desktop the OS draws the frame, and in
// the browser there is none to draw.
export const AppHeader: FC<AppHeaderProps> = ({
  view,
  menu,
  projectName,
  scope,
  onScopeChange,
  onOpenSearch,
  actions,
  overflow,
}) => {
  const { t } = useTranslation('common');

  return (
    <header className="titlebar" data-app-header>
      {menu}
      {view === 'analytics' && projectName != null
        ? (
            <SegmentedControl
              label={t('analyticsScope')}
              value={scope}
              onChange={onScopeChange}
              options={[
                {
                  value: 'global',
                  label: t('scopeGlobal'),
                },
                {
                  value: 'project',
                  label: projectName,
                },
              ]}
            />
          )
        : (
            <span className="context-chip">
              <FolderClosed className="size-3" />
              <span className="max-w-40 truncate">
                {view === 'analytics' && scope === 'global'
                  ? t('scopeGlobal')
                  : projectName ?? t('allProjects')}
              </span>
            </span>
          )}

      <button
        type="button"
        onClick={onOpenSearch}
        aria-label={t('searchAllChats')}
        className="titlebar-search"
      >
        <Search className="size-3" />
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
        {actions}
        {overflow}
      </div>
    </header>
  );
};
