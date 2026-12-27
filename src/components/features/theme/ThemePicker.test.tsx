import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { ThemePicker } from './ThemePicker';

test('offers every mode and marks the active one', () => {
  render(<ThemePicker mode="dark" onChange={vi.fn()} />);

  const items = [
    'Light',
    'Dark',
    'Match system',
  ];

  for (const label of items) {
    const radio = screen.getByRole('radio', { name: label });
    expect(radio).toBeDefined();
  }

  const darkRadio = screen.getByRole('radio', { name: 'Dark' });
  expect(darkRadio).toHaveProperty('checked', true);
  const lightRadio = screen.getByRole('radio', { name: 'Light' });
  expect(lightRadio).toHaveProperty('checked', false);
});

test('sets the chosen mode', async () => {
  const onChange = vi.fn();

  render(<ThemePicker mode="system" onChange={onChange} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Light' }));

  expect(onChange).toHaveBeenCalledWith('light');
});

test('shows every mode without being opened', () => {
  render(<ThemePicker mode="light" onChange={vi.fn()} />);

  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(3);
});
