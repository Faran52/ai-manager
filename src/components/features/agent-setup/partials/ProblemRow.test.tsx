import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ProblemRow } from './ProblemRow';

test('gives the reason in words beside what can be done about it', () => {
  render(
    <ul>
      <ProblemRow
        title="Codex CLI: the server is missing"
        detail="docs"
        action={<button type="button">Open settings</button>}
      />
    </ul>,
  );

  const codexCliTheText = screen.getByText('Codex CLI: the server is missing');
  expect(codexCliTheText).toBeDefined();
  const docsText = screen.getByText('docs');
  expect(docsText).toBeDefined();
  const openSettingsButton = screen.getByRole('button', { name: 'Open settings' });
  expect(openSettingsButton).toBeDefined();
});
