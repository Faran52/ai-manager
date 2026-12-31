import { hasMarkdownMarkup } from '@utils/markdownUtils';

import { CodeLine, MarkdownText } from '@ui/index';

import type { FC } from 'react';

export interface TurnTextProps {
  readonly text: string;
  readonly raw: boolean;
  // A reply is Markdown by nature. A typed message is only when it carries some.
  readonly trusted?: boolean;
}

export const TurnText: FC<TurnTextProps> = ({
  text,
  raw,
  trusted = false,
}) => {
  if (raw) {
    return <CodeLine text={text} />;
  }

  return trusted || hasMarkdownMarkup(text)
    ? <MarkdownText text={text} />
    : <p dir="auto" className="text-ui wrap-anywhere whitespace-pre-wrap">{text}</p>;
};
