import {
  type FC,
  type ReactNode,
} from 'react';
import ReactMarkdown from 'react-markdown';

import {
  Prose,
  type ProseElementProps,
  proseElements,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import remarkGfm from 'remark-gfm';

import {
  isBoxArt,
  normalizeBoxDrawing,
  unwrapFileRefs,
} from '@utils/markdownUtils';

import { CodeBlock } from '../code-block/CodeBlock';
import { CodeLine } from '../code-line/CodeLine';

interface CodeProps {
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

export interface MarkdownTextProps {
  readonly text: string;
}

const styles = stylex.create({
  block: {
    marginBlock: '0.75rem',
  },
});

const textOf = (node: ReactNode): string => {
  return typeof node === 'string' ? node : '';
};

const languageOf = (className: string | undefined): string | undefined => {
  return /language-([a-z0-9_-]+)/u.exec(className ?? '')?.[1];
};

const components = {
  ...proseElements,
  pre: ({ children }: CodeProps) => {
    return <>{children}</>;
  },
  code: ({ className, children }: CodeProps) => {
    const raw = textOf(children);

    if (className == null && !raw.includes('\n')) {
      return <proseElements.code>{children}</proseElements.code>;
    }

    const code = raw.replace(/\n$/u, '');

    // A fenced file tree or loose box art lines up only in a monospace grid, so
    // it skips the syntax highlighter and renders on a plain scrolling line.
    return (
      <div {...stylex.props(styles.block)}>
        {isBoxArt(code)
          ? <CodeLine text={code} />
          : <CodeBlock code={code} language={languageOf(className)} />}
      </div>
    );
  },
  a: ({ children, href }: ProseElementProps) => {
    return (
      <proseElements.a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
      >
        {children}
      </proseElements.a>
    );
  },
};

export const MarkdownText: FC<MarkdownTextProps> = ({ text }) => {
  const remarkPlugins = [remarkGfm];
  const fileRefs = unwrapFileRefs(text);
  return (
    <div dir="auto" data-markdown>
      <Prose>
        <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
          {normalizeBoxDrawing(fileRefs)}
        </ReactMarkdown>
      </Prose>
    </div>
  );
};
