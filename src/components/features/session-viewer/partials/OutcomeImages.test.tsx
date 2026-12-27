import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { OutcomeImages } from './OutcomeImages';

test('renders embedded and remote outcome images', () => {
  const images = [
    {
      mediaType: 'image/png',
      data: 'aaa',
    },
    { url: 'https://example.com/image.png' },
    {},
  ];

  render(
    <OutcomeImages images={images} />,
  );

  const imgs = screen.getAllByRole('img');
  expect(imgs).toHaveLength(2);
});

test('opens and closes the full image viewer', async () => {
  const images = [{ url: 'https://example.com/image.png' }];

  render(
    <OutcomeImages images={images} />,
  );

  await userEvent.click(screen.getByLabelText('Open image viewer'));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toBeDefined();

  await userEvent.click(screen.getAllByLabelText('Close image viewer')[1] ?? document.body);
  const dialogDialog = screen.queryByRole('dialog');
  expect(dialogDialog).toBeNull();
});
