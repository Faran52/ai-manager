import { useEffect, useState } from 'react';

import { clamp } from 'es-toolkit';

import { appShortcuts } from '@config/shortcuts';
import { messageNavigatorOpenStorageKey, messageNavigatorWidthStorageKey } from '@config/storageKeys';

import { isTypingTarget, matchesShortcut } from '@utils/shortcutUtils';

import { storedWidth, type WidthRange } from '@ui/index';

import {
  type CompanionPanel,
  MAX_COMPANION_WIDTH,
  MIN_COMPANION_WIDTH,
} from '../partials/CompanionPane';

export interface CompanionPanelState {
  readonly panel: CompanionPanel;
  readonly width: number;
  readonly toggle: (panel: CompanionPanel) => void;
  readonly close: () => void;
  readonly resize: (delta: number) => void;
}

const COMPANION_WIDTH: WidthRange = {
  min: MIN_COMPANION_WIDTH,
  max: MAX_COMPANION_WIDTH,
  fallback: 280,
};

// The pane beside the transcript: which one is open, how wide, and the key that opens the navigator.
export const useCompanionPanel = (): CompanionPanelState => {
  const [panel, setPanel] = useState<CompanionPanel>(() => {
    return localStorage.getItem(messageNavigatorOpenStorageKey) === 'true' ? 'navigator' : 'none';
  });
  const [width, setWidth] = useState(() => {
    return storedWidth(messageNavigatorWidthStorageKey, COMPANION_WIDTH);
  });

  useEffect(() => {
    localStorage.setItem(messageNavigatorOpenStorageKey, String(panel === 'navigator'));
  }, [panel]);

  useEffect(() => {
    localStorage.setItem(messageNavigatorWidthStorageKey, String(width));
  }, [width]);

  const toggle = (chosen: CompanionPanel): void => {
    setPanel((current) => {
      return current === chosen ? 'none' : chosen;
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (isTypingTarget(event.target) || !matchesShortcut(event, appShortcuts.toggleNavigator)) {
        return;
      }

      event.preventDefault();

      setPanel((current) => {
        return current === 'navigator' ? 'none' : 'navigator';
      });
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const companionPanel: CompanionPanelState = {
    panel,
    width,
    toggle,
    close: () => {
      setPanel('none');
    },
    resize: (delta) => {
      setWidth((current) => {
        return clamp(current - delta, MIN_COMPANION_WIDTH, MAX_COMPANION_WIDTH);
      });
    },
  };
  return companionPanel;
};
