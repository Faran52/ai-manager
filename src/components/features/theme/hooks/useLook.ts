import { useSyncExternalStore } from 'react';

import { lookStorageKey } from '@config/storageKeys';

import { storedSetting } from '@utils/storedSettingUtils';

export type Look = 'flat' | 'glass';

interface LookState {
  readonly look: Look;
  readonly setLook: (look: Look) => void;
}

export const looks: readonly Look[] = ['flat', 'glass'];

const readStoredLook = (): Look => {
  return localStorage.getItem(lookStorageKey) === 'glass' ? 'glass' : 'flat';
};

const applyDocumentLook = (look: Look): void => {
  document.documentElement.dataset.look = look;
};

const store = storedSetting(lookStorageKey, readStoredLook, applyDocumentLook);

export const useLook = (): LookState => {
  const look = useSyncExternalStore(store.subscribe, store.read);

  const lookState: LookState = {
    look,
    setLook: store.write,
  };
  return lookState;
};
