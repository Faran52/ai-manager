import { screen } from '@testing-library/react';

import { render } from '@mocks/render';

import { BarRow } from './BarRow';

test('renders a proportional bar with the injected formatter', () => {
  const { rerender } = render(
    <ul>
      <BarRow
        label="Bash"
        value={25}
        max={100}
        formatValue={(value) => {
          return String(value);
        }}
      />
    </ul>,
  );

  const bashText = screen.getByText('Bash');
  expect(bashText).toBeDefined();
  const text = screen.getByText('25');
  expect(text).toBeDefined();

  rerender(
    <ul>
      <BarRow
        label="Empty"
        value={0}
        max={0}
        formatValue={(value) => {
          return String(value);
        }}
      />
    </ul>,
  );

  const emptyText = screen.getByText('Empty');
  expect(emptyText).toBeDefined();
});
