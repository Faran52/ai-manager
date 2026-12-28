import { useCallback } from 'react';

import type { AppCommand } from '@config/appCommands';
import type { AppView } from '../../app-header';

export interface AppCommandOptions {
  readonly setView: (view: AppView) => void;
  readonly reloadProjects: () => void;
  readonly setShortcutsOpen: (open: boolean) => void;
}

export const useAppCommands = ({
  setView,
  reloadProjects,
  setShortcutsOpen,
}: AppCommandOptions): (command: AppCommand) => void => {
  return useCallback((command: AppCommand): void => {
    const actions: Record<AppCommand, () => void> = {
      about: () => {
        void window.bindings.openAbout();
      },
      settings: () => {
        void window.bindings.openSettings();
      },
      viewSessions: () => {
        setView('sessions');
      },
      viewAnalytics: () => {
        setView('analytics');
      },
      viewHealth: () => {
        setView('health');
      },
      reload: reloadProjects,
      showShortcuts: () => {
        setShortcutsOpen(true);
      },
    };

    actions[command]();
  }, [
    reloadProjects,
    setShortcutsOpen,
    setView,
  ]);
};
