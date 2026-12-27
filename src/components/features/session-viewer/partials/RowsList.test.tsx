import { render, screen } from '@testing-library/react';

import { RowsList } from './RowsList';

test('renders labelled tool input rows', () => {
  const rows = [{
    label: 'file',
    value: '/a.ts',
  }];

  render(
    <RowsList rows={rows} />,
  );

  const fileText = screen.getByText('file');
  expect(fileText).toBeDefined();
  const aTsText = screen.getByText('/a.ts');
  expect(aTsText).toBeDefined();
});
