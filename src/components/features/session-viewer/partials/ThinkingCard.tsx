import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';

import { LightbulbIcon, MarkdownText } from '@ui/index';

import type { FC } from 'react';

export interface ThinkingCardProps {
  readonly thinking: string;
}

export const ThinkingCard: FC<ThinkingCardProps> = ({ thinking }) => {
  const { t } = useTranslation('session');

  return (
    <Disclosure
      lazy
      size="sm"
      className="-ms-2"
      summary={(
        <>
          <LightbulbIcon className="size-3.5 shrink-0" />
          <span>{t('thinking')}</span>
        </>
      )}
    >
      {/* Codex and Gemini both record reasoning as `**subject**` headers, so the
          body is Markdown by nature and renders parsed without asking. */}
      <div className="ms-1.5 border-s border-border ps-3 text-muted-foreground">
        <MarkdownText text={thinking} />
      </div>
    </Disclosure>
  );
};
