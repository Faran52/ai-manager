import { render, screen } from '@testing-library/react';

import { WebToolBody } from './WebToolBody';

import type { ComponentProps } from 'react';

test('shows the query for a search', () => {
  const input: ComponentProps<typeof WebToolBody>['input'] = {
    kind: 'web-search',
    query: 'css grid',
  };

  render(
    <WebToolBody input={input} />,
  );

  const cssGridText = screen.getByText('css grid');
  expect(cssGridText).toBeDefined();
  const queryText = screen.getByText('query');
  expect(queryText).toBeDefined();
});

test('links a fetched url by host and shows the prompt', () => {
  const input: ComponentProps<typeof WebToolBody>['input'] = {
    kind: 'web-fetch',
    url: 'https://example.com/docs',
    prompt: 'summarise it',
  };

  render(
    <WebToolBody input={input} />,
  );

  const link = screen.getByRole('link');

  const attribute = link.getAttribute('href');
  expect(attribute).toBe('https://example.com/docs');
  expect(link.title).toBe('https://example.com/docs');
  const exampleComText = screen.getByText('example.com');
  expect(exampleComText).toBeDefined();
  const summariseItText = screen.getByText('summarise it');
  expect(summariseItText).toBeDefined();
});

test('renders an unusable url as plain text', () => {
  const input: ComponentProps<typeof WebToolBody>['input'] = {
    kind: 'web-fetch',
    url: 'not a url',
  };
  const { rerender } = render(
    <WebToolBody input={input} />,
  );

  const link = screen.queryByRole('link');
  expect(link).toBeNull();
  const notAUrlText = screen.getByText('not a url');
  expect(notAUrlText).toBeDefined();
  const urlText = screen.getByText('url');
  expect(urlText).toBeDefined();

  const secondInput: ComponentProps<typeof WebToolBody>['input'] = {
    kind: 'web-fetch',
    url: 'file:///etc/hosts',
    prompt: '',
  };

  rerender(
    <WebToolBody input={secondInput} />,
  );

  const linkLink = screen.queryByRole('link');
  expect(linkLink).toBeNull();
  const fileEtcHostsText = screen.getByText('file:///etc/hosts');
  expect(fileEtcHostsText).toBeDefined();
});
