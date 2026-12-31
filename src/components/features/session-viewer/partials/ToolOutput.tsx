import { useTranslation } from 'react-i18next';

import { OutputBlock } from '@burni-ui/react';

import { hasMarkdownMarkup } from '@utils/markdownUtils';

import { MarkdownView } from '@ui/index';

import type { FC } from 'react';

export interface ToolOutputProps {
  // Already translated by the caller: "output", "stderr", "result", "Content".
  readonly label: string;
  readonly text: string;
}

// Past it the tail never reaches the DOM, and the label still counts the whole text.
const MAX_MARKDOWN_CHARS = 20_000;

export const ToolOutput: FC<ToolOutputProps> = ({ label, text }) => {
  const { t } = useTranslation('common');
  const body = text.length > MAX_MARKDOWN_CHARS ? `${text.slice(0, MAX_MARKDOWN_CHARS)}\n…` : text;

  return (
    <OutputBlock
      label={label}
      text={text}
      formatLength={(count) => {
        return t('charCount', { count });
      }}
      copyLabel={t('copy')}
      copiedLabel={t('copied')}
      data-output-block
    >
      {hasMarkdownMarkup(body) ? <MarkdownView text={body} bare /> : undefined}
    </OutputBlock>
  );
};
