import { useTranslation } from 'react-i18next';

import { ToastProvider } from '@burni-ui/react';

import { initI18n } from '@i18n/index';

import { HistoryAppView } from './partials/HistoryAppView';

import type { FC } from 'react';

initI18n();

// The one Toast stack the whole app shares lives above everything that can
// report through it. At the bottom: the title bar's drag region takes the clicks at the top.
export const HistoryApp: FC = () => {
  const { t } = useTranslation('common');

  return (
    <ToastProvider position="bottom-end" closeLabel={t('close')}>
      <HistoryAppView />
    </ToastProvider>
  );
};
