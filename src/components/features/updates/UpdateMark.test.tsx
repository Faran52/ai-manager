import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { appConfig } from '@config/appConfig';

import { render } from '@mocks/render';

import { UpdateMark } from './UpdateMark';

test('reads the installed version until a download starts', () => {
  const { rerender } = render(<UpdateMark stage="idle" />);

  const text = screen.getByText(appConfig.version);
  expect(text).toBeDefined();
  const progressbar = screen.queryByRole('progressbar');
  expect(progressbar).toBeNull();

  rerender(<UpdateMark stage="downloading" progress={0.4} />);

  const ring = screen.getByRole('progressbar');

  const attribute = ring.getAttribute('aria-valuenow');
  expect(attribute).toBe('40');
  const ariaLabelAttribute = ring.getAttribute('aria-label');
  expect(ariaLabelAttribute).toBe('Downloading update… 40%');
  const secondText = screen.queryByText(appConfig.version);
  expect(secondText).toBeNull();
});

test('draws an empty ring where the release names no size', () => {
  render(<UpdateMark stage="downloading" />);

  const ring = screen.getByRole('progressbar');

  const attribute = ring.getAttribute('aria-valuenow');
  expect(attribute).toBeNull();
  const ariaLabelAttribute = ring.getAttribute('aria-label');
  expect(ariaLabelAttribute).toBe('Downloading update…');
});
