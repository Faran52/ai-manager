import { useEffect, useState } from 'react';

import { appShortcuts, type ShortcutSpec } from '@config/shortcuts';

import { isTypingTarget, matchesShortcut } from '@utils/shortcutUtils';

import type { AppView } from '../../app-header';

export interface AppShortcuts {
  readonly searchOpen: boolean;
  readonly setSearchOpen: (open: boolean) => void;
  readonly shortcutsOpen: boolean;
  readonly setShortcutsOpen: (open: boolean) => void;
}

const openSettings = (): void => {
  void window.bindings.openSettings();
};

/*
 * The global keys and the dialogs they open. One listener for every binding,
 * so a shortcut is a row here and in `appShortcuts`, not another effect.
 */
export const useAppShortcuts = (
  setView: (view: AppView) => void,
  reload: () => void,
): AppShortcuts => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const actions: readonly (readonly [ShortcutSpec, () => void])[] = [
      [appShortcuts.openSearch, () => {
        setSearchOpen(true);
      }],
      [appShortcuts.showShortcuts, () => {
        setShortcutsOpen(true);
      }],
      [appShortcuts.viewSessions, () => {
        setView('sessions');
      }],
      [appShortcuts.viewAnalytics, () => {
        setView('analytics');
      }],
      [appShortcuts.viewHealth, () => {
        setView('health');
      }],
      [appShortcuts.viewSettings, openSettings],
      [appShortcuts.reload, reload],
    ];

    const onKey = (event: KeyboardEvent): void => {
      if (isTypingTarget(event.target)) {
        return;
      }

      for (const [spec, run] of actions) {
        if (matchesShortcut(event, spec)) {
          event.preventDefault();
          run();

          return;
        }
      }
    };

    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [reload, setView]);

  const shortcuts: AppShortcuts = {
    searchOpen,
    setSearchOpen,
    shortcutsOpen,
    setShortcutsOpen,
  };
  return shortcuts;
};
