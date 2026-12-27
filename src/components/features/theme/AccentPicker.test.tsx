import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { AccentPicker } from './AccentPicker';

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-accent');
  document.documentElement.style.removeProperty('--primary');
});

test('offers every accent and marks the active one', () => {
  localStorage.setItem('acm-accent', 'iris');
  render(<AccentPicker />);

  const items = [
    'Cobalt',
    'Iris',
    'Amber',
    'Rose',
    'Lime',
    'Sky',
  ];

  for (const label of items) {
    const button = screen.getByRole('button', { name: label });
    expect(button).toBeDefined();
  }

  const attribute = screen.getByRole('button', { name: 'Iris' }).getAttribute('aria-pressed');
  expect(attribute).toBe('true');
  const ariaPressedAttribute = screen.getByRole('button', { name: 'Cobalt' }).getAttribute('aria-pressed');
  expect(ariaPressedAttribute).toBe('false');
});

test('applies and persists a chosen accent', async () => {
  render(<AccentPicker />);
  await userEvent.click(screen.getByRole('button', { name: 'Rose' }));

  const stored = localStorage.getItem('acm-accent');
  expect(stored).toBe('rose');
  expect(document.documentElement.dataset.accent).toBe('rose');
});

test('takes a custom colour from the system picker', () => {
  render(<AccentPicker />);
  fireEvent.change(screen.getByLabelText('Custom colour'), { target: { value: '#ff8800' } });

  const stored = localStorage.getItem('acm-accent');
  expect(stored).toBe('#ff8800');
  expect(document.documentElement.dataset.accent).toBe('custom');
  const propertyValue = document.documentElement.style.getPropertyValue('--primary');
  expect(propertyValue).toBe('#ff8800');
});

test('drops the custom colour again when a named accent is chosen', async () => {
  localStorage.setItem('acm-accent', '#ff8800');
  render(<AccentPicker />);
  await userEvent.click(screen.getByRole('button', { name: 'Lime' }));

  const propertyValue = document.documentElement.style.getPropertyValue('--primary');
  expect(propertyValue).toBe('');
  expect(document.documentElement.dataset.accent).toBe('lime');
});
