import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { languageStorageKey } from '@config/storageKeys';

export interface SystemLanguageChoice {
  // True while no language has been chosen, so the system's own decides.
  readonly following: boolean;
  readonly follow: () => void;
  readonly choose: (language: string) => void;
}

// Following the system is recorded by storing nothing. A stored language is a
// decision; its absence means the system should keep deciding, including later.
export const useSystemLanguage = (): SystemLanguageChoice => {
  const { i18n } = useTranslation();
  const [following, setFollowing] = useState(() => {
    return localStorage.getItem(languageStorageKey) == null;
  });

  /*
   * Another window of this app writes the same key. Its absence is the choice to
   * follow the system, so a cleared key falls back to detection, not a '' language.
   */
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== languageStorageKey) {
        return;
      }

      setFollowing(event.newValue == null);
      void i18n.changeLanguage(event.newValue ?? undefined);
    };

    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }, [i18n]);

  const systemLanguageChoice: SystemLanguageChoice = {
    following,
    follow: () => {
      localStorage.removeItem(languageStorageKey);
      setFollowing(true);
      // Detection runs again, and with nothing stored it reaches the system.
      void i18n.changeLanguage();
    },
    choose: (language: string) => {
      localStorage.setItem(languageStorageKey, language);
      setFollowing(false);
      void i18n.changeLanguage(language);
    },
  };
  return systemLanguageChoice;
};
