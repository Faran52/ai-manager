import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { MarkdownText } from './MarkdownText';

describe('MarkdownText', () => {
  test('renders paragraphs, emphasis and lists from gfm markdown', () => {
    render(<MarkdownText text={'# Title\n\n- one\n- two\n\n**bold** and _italics_\n'} />);

    const titleText = screen.getByText('Title');
    expect(titleText).toBeDefined();
    const oneText = screen.getByText('one');
    expect(oneText).toBeDefined();
    const twoText = screen.getByText('two');
    expect(twoText).toBeDefined();
    const boldText = screen.getByText('bold');
    expect(boldText).toBeDefined();
  });

  test('highlights fenced code blocks with their language', () => {
    render(<MarkdownText text={'```ts\nconst x = 1;\n```\n'} />);

    const pre = document.querySelector('pre');

    const language = document.querySelector('[data-language]')?.getAttribute('data-language');
    expect(language).toBe('ts');
    expect(pre?.textContent).toContain('const x');
  });

  test('draws nothing inside an empty fenced block', () => {
    render(<MarkdownText text={'```\n```\n'} />);

    expect(document.querySelector('code')?.textContent).toBe('');
  });

  test('styles inline code distinctly from blocks', () => {
    render(<MarkdownText text={'Use `pnpm check` locally.\n\n```js\nlet y;\n```\n'} />);

    const inline = screen.getByText('pnpm check');

    expect(inline.tagName).toBe('CODE');
    const fence = inline.closest('pre');
    expect(fence).toBeNull();

    expect(document.querySelector('pre')?.textContent).toContain('let y');
  });

  test('opens links in new tabs safely', () => {
    render(<MarkdownText text={'[docs](https://example.com)\n'} />);

    const link = screen.getByText('docs');

    const attribute = link.getAttribute('target');
    expect(attribute).toBe('_blank');
    const relAttribute = link.getAttribute('rel');
    expect(relAttribute).toContain('noreferrer');
  });

  test('renders a pipe table as a table element', () => {
    render(<MarkdownText text={'| Name | Kind |\n| --- | --- |\n| foo | bar |\n'} />);

    const tableElement = document.querySelector('table');
    expect(tableElement).not.toBeNull();
    const closest = screen.getByText('foo').closest('td');
    expect(closest).not.toBeNull();
    const thClosest = screen.getByText('Name').closest('th');
    expect(thClosest).not.toBeNull();
  });

  test('renders a two-column box-drawing table as a table element', () => {
    const table = [
      '┌──────┬──────┐',
      '│ Name │ Kind │',
      '├──────┼──────┤',
      '│ foo  │ bar  │',
      '└──────┴──────┘',
    ].join('\n');

    render(<MarkdownText text={table} />);

    const tableElement = document.querySelector('table');
    expect(tableElement).not.toBeNull();
    const closest = screen.getByText('foo').closest('td');
    expect(closest).not.toBeNull();
    const thClosest = screen.getByText('Name').closest('th');
    expect(thClosest).not.toBeNull();
  });

  test('renders an attached file as its path over its body', () => {
    render(<MarkdownText text={'<path>/x/a.ts</path>\n<type>file</type>\n<content>\n1: const a = 1;\n</content>'} />);

    const xATsText = screen.getByText('/x/a.ts');
    expect(xATsText).toBeDefined();
    expect(document.querySelector('pre')?.textContent).toContain('const a = 1;');
    const pathText = screen.queryByText(/<path>/u);
    expect(pathText).toBeNull();
  });

  test('renders a single-column box on a plain code line, not in a paragraph', () => {
    render(<MarkdownText text={'The decoder:\n\n┌────┐\n│ a  │\n└────┘'} />);

    const codeLine = document.querySelector('[data-code-line]');

    expect(codeLine?.textContent).toContain('┌────┐');
    expect(screen.getByText('The decoder:').tagName).toBe('P');
  });
});

describe('textOf fallbacks', () => {
  test('handles fences without a language and element children', () => {
    render(<MarkdownText text={'```\nplain block\n}\n```\n'} />);

    expect(document.querySelector('pre')?.textContent).toContain('plain block');
  });
});

describe('textOf node shapes', () => {
  test('flattens multi-part inline code children', () => {
    render(<MarkdownText text={'Use `a *b* c` now.\n'} />);

    const aBCText = screen.getByText('a *b* c');
    expect(aBCText).toBeDefined();
  });

  test('flattens multiline fenced children arrays', () => {
    render(<MarkdownText text={'```ts\nconst a = 1;\nconst b = 2;\n```\n'} />);

    expect(document.querySelector('pre')?.textContent).toContain('const b');
  });
});

test('prose reads its own way on any page, code always left to right', () => {
  render(<MarkdownText text={'Hello.\n\n```ts\nconst a = 1;\n```\n'} />);

  const prose = document.querySelector('[data-markdown]')?.getAttribute('dir');
  expect(prose).toBe('auto');
  const code = document.querySelector('pre')?.getAttribute('dir');
  expect(code).toBe('ltr');
});
