import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { TurnText } from './TurnText';

test('keeps the line breaks of a plain message', () => {
  render(<TurnText text={'one\ntwo'} raw={false} />);

  const text = screen.getByText(/one/u);
  expect(text.className).toContain('whitespace-pre-wrap');
});

test('draws a reply as Markdown, and shows its source on request', () => {
  const { rerender } = render(
    <TurnText
      text="some **bold** words"
      raw={false}
      trusted
    />,
  );
  const bold = screen.getByText('bold');
  expect(bold.tagName).toBe('STRONG');

  rerender(
    <TurnText
      text="some **bold** words"
      raw
      trusted
    />,
  );

  const strong = document.querySelector('strong');
  expect(strong).toBeNull();
  const source = document.body.textContent;
  expect(source).toContain('**bold**');
});

test('draws a typed message as Markdown when it carries some', () => {
  render(<TurnText text={'# Plan\n\n- one\n- two'} raw={false} />);

  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(2);
});
