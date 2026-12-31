import {
  expect,
  test,
  vi,
} from 'vitest';

import { runMenuRow } from './menuRowUtils';

const rowsWith = (top: () => void, inner: () => void, other: () => void): Parameters<typeof runMenuRow>[0] => {
  const rows: Parameters<typeof runMenuRow>[0] = [
    {
      value: 'top',
      label: 'Top',
      run: top,
    },
    {
      value: 'parent',
      label: 'Parent',
      items: [
        {
          value: 'inner',
          label: 'Inner',
          run: inner,
        },
        {
          value: 'other',
          label: 'Other',
          run: other,
        },
      ],
    },
  ];
  return rows;
};

test('runs only the chosen row, on either level', () => {
  const top = vi.fn();
  const inner = vi.fn();
  const other = vi.fn();
  const rows = rowsWith(top, inner, other);

  runMenuRow(rows, 'inner');

  expect(inner).toHaveBeenCalledTimes(1);
  expect(top).not.toHaveBeenCalled();
  expect(other).not.toHaveBeenCalled();

  runMenuRow(rows, 'top');

  expect(top).toHaveBeenCalledTimes(1);
});

test('does nothing for a row that only opens a submenu', () => {
  const run = vi.fn();
  const rows = rowsWith(run, run, run);

  runMenuRow(rows, 'parent');

  expect(run).not.toHaveBeenCalled();
});
