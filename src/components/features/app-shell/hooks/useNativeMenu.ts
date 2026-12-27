import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type AppCommand,
  appMenuEvent,
  isAppCommand,
} from '@config/appCommands';

import { applicationMenu } from '../utils/appMenuUtils';

// macOS is the one platform whose menu bar is the system's to draw. Everywhere
// else the title bar carries the menu.
const MENU_PLATFORM = 'darwin';

const install = async (
  bindings: DesktopBindings,
  items: readonly AppMenuItem[],
): Promise<void> => {
  const desktopPlatform = await bindings.desktopPlatform();

  if (desktopPlatform === MENU_PLATFORM) {
    await bindings.setApplicationMenu(items);
  }
};

// Hands the running window a menu in the reader's language and runs what it reports back.
export const useNativeMenu = (run: (command: AppCommand) => void): void => {
  const { t } = useTranslation('common');

  useEffect(() => {
    const onCommand = (event: CustomEvent<string>): void => {
      if (isAppCommand(event.detail)) {
        run(event.detail);
      }
    };

    window.addEventListener(appMenuEvent, onCommand);

    return () => {
      window.removeEventListener(appMenuEvent, onCommand);
    };
  }, [run]);

  useEffect(() => {
    if (window.bindings != null) {
      const items = applicationMenu(t);
      void install(window.bindings, items);
    }
  }, [t]);
};
