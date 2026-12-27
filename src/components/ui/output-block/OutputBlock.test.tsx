import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { OutputBlock } from './OutputBlock';

const codeLine = (): string | undefined => {
  return document.querySelector('[data-code-line]')?.textContent ?? undefined;
};

const rendersMarkdown = (): boolean => {
  return document.querySelector('[data-markdown]') != null && document.querySelector('[data-code-line]') == null;
};

describe('OutputBlock', () => {
  test('prints plain output on a bare code line', () => {
    render(<OutputBlock label="output" text="localhost:4321 is up" />);

    const outputCharsText = screen.getByText(/output · 20 chars/u);
    expect(outputCharsText).toBeDefined();
    const secondCodeLine = codeLine();
    expect(secondCodeLine).toBe('localhost:4321 is up');
  });

  test('renders markdown output parsed, with a switch to raw', async () => {
    render(<OutputBlock label="output" text={'# Report\n\n- one\n- two'} />);

    expect(screen.getByText('Report').tagName).toBe('H1');
    const secondCodeLine = codeLine();
    expect(secondCodeLine).toBeUndefined();

    await userEvent.click(screen.getByRole('radio', { name: 'Raw' }));

    const thirdCodeLine = codeLine();
    expect(thirdCodeLine).toContain('# Report');
  });

  test('renders a fenced code block', () => {
    render(<OutputBlock label="output" text={'here you go\n```ts\nconst a = 1\n```'} />);

    const secondRendersMarkdown = rendersMarkdown();
    expect(secondRendersMarkdown).toBe(true);
  });

  test('renders a list of two or more items', () => {
    render(<OutputBlock label="output" text={'Findings\n- first issue\n- second issue'} />);

    const closest = screen.getByText('first issue').closest('ul');
    expect(closest).not.toBeNull();
    const secondCodeLine = codeLine();
    expect(secondCodeLine).toBeUndefined();
  });

  test('keeps a diff hunk literal', () => {
    const diff = '@@ -1,3 +1,3 @@\n const a = 1\n-const b = 2\n+const b = 3';

    render(<OutputBlock label="output" text={diff} />);

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toBe(diff);
  });

  test('keeps a lone bullet in a log literal', () => {
    render(<OutputBlock label="output" text={'Building project\n- 1 warning suppressed\nBuild finished in 4.2s'} />);

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('1 warning suppressed');
  });

  test('keeps a one-line summary with backticks and a link literal', () => {
    render(<OutputBlock label="result" text="Read [`endpoints.ts`](file:///repo/endpoints.ts), lines 1 to 40" />);

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('endpoints.ts');
  });

  test('clips a body past the cap but keeps the true length on the label', () => {
    render(<OutputBlock label="output" text={'x'.repeat(20_050)} />);

    const outputCharsText = screen.getByText(/output · 20050 chars/u);
    expect(outputCharsText).toBeDefined();
    const secondCodeLine = codeLine();
    expect(secondCodeLine).toHaveLength(20_002);
  });
});
