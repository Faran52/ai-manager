import { render, screen } from '@testing-library/react';

import { WebOutcomeBody } from './WebOutcomeBody';

test('lists the distinct hosts a result cites and keeps the text', () => {
  render(
    <WebOutcomeBody
      label="Result"
      text="see https://example.com/a, https://example.com/a and https://docs.dev/b."
    />,
  );

  const links = screen.getAllByRole('link');

  expect(links).toHaveLength(2);
  const attribute = links[0]?.getAttribute('href');
  expect(attribute).toBe('https://example.com/a');
  const docsDevText = screen.getByText('docs.dev');
  expect(docsDevText).toBeDefined();
  const seeHttpsText = screen.getByText(/see https/);
  expect(seeHttpsText).toBeDefined();
});

test('drops an unparseable match and caps the list at six', () => {
  const many = Array.from({ length: 8 }, (_, index) => {
    return `https://host${String(index)}.dev/x`;
  }).join(' ');

  render(<WebOutcomeBody label="Result" text={`https://) ${many}`} />);

  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(6);
  const host7DevText = screen.queryByText('host7.dev');
  expect(host7DevText).toBeNull();
});

test('renders text alone when it cites nothing', () => {
  render(<WebOutcomeBody label="Result" text="no citations here" />);

  const link = screen.queryByRole('link');
  expect(link).toBeNull();
  const noCitationsHereText = screen.getByText('no citations here');
  expect(noCitationsHereText).toBeDefined();
});
