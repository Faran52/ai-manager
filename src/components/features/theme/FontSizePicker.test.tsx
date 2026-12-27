import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { FontSizePicker } from './FontSizePicker';

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-font-size');
});

test('offers every size and marks the active one', () => {
  localStorage.setItem('acm-font-size', 'large');
  render(<FontSizePicker />);

  const items = [
    'Compact',
    'Normal',
    'Large',
  ];

  for (const label of items) {
    const radio = screen.getByRole('radio', { name: label });
    expect(radio).toBeDefined();
  }

  const largeRadio = screen.getByRole('radio', { name: 'Large' });
  expect(largeRadio).toHaveProperty('checked', true);
  const compactRadio = screen.getByRole('radio', { name: 'Compact' });
  expect(compactRadio).toHaveProperty('checked', false);
});

test('applies and persists a chosen size', async () => {
  render(<FontSizePicker />);
  await userEvent.click(screen.getByRole('radio', { name: 'Compact' }));

  const stored = localStorage.getItem('acm-font-size');
  expect(stored).toBe('compact');
  expect(document.documentElement.dataset.fontSize).toBe('compact');
});

test('leaves the stored size alone until one is chosen', () => {
  render(<FontSizePicker />);

  const stored = localStorage.getItem('acm-font-size');
  expect(stored).toBeNull();
  const normalRadio = screen.getByRole('radio', { name: 'Normal' });
  expect(normalRadio).toHaveProperty('checked', true);
});
