import { useEffect } from 'react';

import { appShortcuts } from '@config/shortcuts';

import { isTypingTarget, matchesShortcut } from '@utils/shortcutUtils';

// The key that opens and closes the details, while there is a chat to have them.
export const useDetailsShortcut = (toggle: (() => void)
  | undefined): void => {
  useEffect(() => {
    if (toggle == null) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (isTypingTarget(event.target) || !matchesShortcut(event, appShortcuts.toggleNavigator)) {
        return;
      }

      event.preventDefault();
      toggle();
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggle]);
};
