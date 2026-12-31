import { useTranslation } from 'react-i18next';

import { CodeBlock as KitCodeBlock } from '@burni-ui/react';

import type { FC } from 'react';

export interface CodeBlockProps {
  readonly code: string;
  readonly language?: string | undefined;
}

export const CodeBlock: FC<CodeBlockProps> = ({ code, language }) => {
  const { t } = useTranslation('common');

  return (
    <KitCodeBlock
      code={code}
      language={language}
      copyLabel={t('copy')}
      copiedLabel={t('copied')}
    />
  );
};
