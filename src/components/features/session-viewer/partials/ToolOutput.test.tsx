import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { ToolOutput } from './ToolOutput';

test('prints plain output as it came, under its length', () => {
  const diff = '@@ -1,3 +1,3 @@\n-const b = 2\n+const b = 3';
  render(<ToolOutput label="output" text={diff} />);

  const label = screen.getByText(`output · ${String(diff.length)} chars`);
  expect(label).toBeDefined();
  const formatted = document.querySelector('[data-markdown-view]');
  expect(formatted).toBeNull();
});

test('renders Markdown output, with a switch to the raw text', async () => {
  render(<ToolOutput label="output" text={'# Report\n\n- one\n- two'} />);

  const heading = screen.getByRole('heading', { name: 'Report' });
  expect(heading).toBeDefined();

  await userEvent.click(screen.getByRole('radio', { name: 'Raw' }));

  const raw = document.querySelector('[data-code-line]');
  expect(raw?.textContent).toContain('# Report');
});

test('cuts very long Markdown but counts all of it', () => {
  const text = `# Report\n\n- one\n- two\n\n${'x'.repeat(20_000)}END`;
  render(<ToolOutput label="output" text={text} />);

  const label = screen.getByText(`output · ${String(text.length)} chars`);
  expect(label).toBeDefined();
  const end = screen.queryByText(/END/u);
  expect(end).toBeNull();
});
