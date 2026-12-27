import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { LookPicker } from './LookPicker';

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-look');
});

test.each([
  {
    stored: null,
    checked: 'Flat',
  },
  {
    stored: 'glass',
    checked: 'Glass',
  },
  {
    stored: 'velvet',
    checked: 'Flat',
  },
])('marks $checked when $stored is stored', ({ stored, checked }) => {
  if (stored != null) {
    localStorage.setItem('acm-look', stored);
  }

  render(<LookPicker />);

  const radio = screen.getByRole('radio', { name: checked });
  expect(radio).toHaveProperty('checked', true);
});

test('applies and persists the chosen look', async () => {
  render(<LookPicker />);
  await userEvent.click(screen.getByRole('radio', { name: 'Glass' }));

  const stored = localStorage.getItem('acm-look');
  expect(stored).toBe('glass');
  expect(document.documentElement.dataset.look).toBe('glass');
});
