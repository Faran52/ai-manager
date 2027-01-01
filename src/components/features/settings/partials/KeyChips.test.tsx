import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { KeyChips } from './KeyChips';

test('shows one chip per key, under a label when given one', () => {
  const keys = [{
    name: 'hooks',
    value: 'PreToolUse',
  }, { name: 'statusLine' }];
  const { rerender } = render(
    <KeyChips keys={keys} />,
  );

  const hooksText = screen.getByText('hooks');
  expect(hooksText).toBeDefined();
  const preToolUseText = screen.getByText('PreToolUse');
  expect(preToolUseText).toBeDefined();
  const statusLineText = screen.getByText('statusLine');
  expect(statusLineText).toBeDefined();
  const areasText = screen.queryByText('Areas');
  expect(areasText).toBeNull();

  const secondKeys = [{ name: 'hooks' }];
  rerender(<KeyChips keys={secondKeys} label="Areas" />);
  const secondAreasText = screen.getByText('Areas');
  expect(secondAreasText).toBeDefined();
});

test('a cut value keeps its full text in a title', () => {
  const value = 'a-long-value-'.repeat(20);
  const keys = [{ name: 'model', value }];
  render(<KeyChips keys={keys} />);

  const { dir } = screen.getByTitle(value);
  expect(dir).toBe('ltr');
});
