import { useTranslation } from 'react-i18next';

import { CodeLine as KitCodeLine } from '@burni-ui/react';

import type { FC } from 'react';

export interface CodeLineProps {
  readonly text: string;
}

export const CodeLine: FC<CodeLineProps> = ({ text }) => {
  const { t } = useTranslation('common');

  return (
    <KitCodeLine
      text={text}
      copyLabel={t('copy')}
      copiedLabel={t('copied')}
      data-code-line
    />
  );
};
