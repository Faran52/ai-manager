import { useTranslation } from 'react-i18next';

import { Material } from '@burni-ui/react';

import { directionOf } from '@i18n/config';

import { useAccent } from './hooks/useAccent';
import { useFontSize } from './hooks/useFontSize';
import { useLook } from './hooks/useLook';

import type { FC, ReactNode } from 'react';

export interface AppMaterialProps {
  readonly children: ReactNode;
}

// burni-ui reads its material and direction from context, never from the document.
export const AppMaterial: FC<AppMaterialProps> = ({ children }) => {
  const { look } = useLook();

  // Settings writes these from its own window, and only a subscribed window hears of it.
  useAccent();
  useFontSize();

  const { i18n } = useTranslation();

  return (
    <Material tier={look === 'glass' ? 'chrome' : 'flat'} dir={directionOf(i18n.language)}>
      {children}
    </Material>
  );
};
