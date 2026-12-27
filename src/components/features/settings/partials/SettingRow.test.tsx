import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SettingRow } from './SettingRow';

test('names the control and explains it only when there is a hint', () => {
  const { rerender } = render(
    <SettingRow label="Theme" hint="Follows the system by default">
      <button type="button">Pick</button>
    </SettingRow>,
  );

  const themeText = screen.getByText('Theme');
  expect(themeText).toBeDefined();
  const followsTheSystemText = screen.getByText('Follows the system by default');
  expect(followsTheSystemText).toBeDefined();
  const pickButton = screen.getByRole('button', { name: 'Pick' });
  expect(pickButton).toBeDefined();

  rerender(
    <SettingRow label="Theme">
      <button type="button">Pick</button>
    </SettingRow>,
  );

  const secondFollowsTheSystemText = screen.queryByText('Follows the system by default');
  expect(secondFollowsTheSystemText).toBeNull();
});
