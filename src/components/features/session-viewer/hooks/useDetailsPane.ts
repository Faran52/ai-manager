import { useEffect, useState } from 'react';

import { appShortcuts } from '@config/shortcuts';
import { messageNavigatorOpenStorageKey, messageNavigatorWidthStorageKey } from '@config/storageKeys';

import { isTypingTarget, matchesShortcut } from '@utils/shortcutUtils';

import { storedWidth, type WidthRange } from '@ui/index';

export interface DetailsPaneState {
  readonly open: boolean;
  readonly width: number;
  readonly toggle: () => void;
  readonly resize: (width: number) => void;
}

export const DETAILS_WIDTH: WidthRange = {
  min: 220,
  max: 420,
  fallback: 280,
};

// The pane beside the transcript: whether it is open, how wide, and the key that opens it.
export const useDetailsPane = (): DetailsPaneState => {
  const [open, setOpen] = useState(() => {
    return localStorage.getItem(messageNavigatorOpenStorageKey) === 'true';
  });
  const [width, setWidth] = useState(() => {
    return storedWidth(messageNavigatorWidthStorageKey, DETAILS_WIDTH);
  });

  useEffect(() => {
    localStorage.setItem(messageNavigatorOpenStorageKey, String(open));
  }, [open]);

  useEffect(() => {
    localStorage.setItem(messageNavigatorWidthStorageKey, String(width));
  }, [width]);

  const toggle = (): void => {
    setOpen((current) => {
      return !current;
    });
  };

  useEffect(() => {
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
  }, []);

  const pane: DetailsPaneState = {
    open,
    width,
    toggle,
    resize: setWidth,
  };
  return pane;
};
