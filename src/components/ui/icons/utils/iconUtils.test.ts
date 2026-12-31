import { createElement } from 'react';

import { render } from '@testing-library/react';
import { expect, test } from 'vitest';

import { createIcon } from './iconUtils';

test('draws the file in the text colour, out of the way of a screen reader', () => {
  const Dash = createIcon('<svg viewBox="0 0 24 24">\n  <path d="M1 1h2"/>\n</svg>\n');

  const dash = createElement(Dash, { className: 'size-4' });
  const { container } = render(dash);

  const drawing = container.querySelector('svg.size-4');
  expect(drawing?.innerHTML).toContain('d="M1 1h2"');
  expect(drawing?.textContent).toBe('');
  const colour = drawing?.getAttribute('stroke');
  expect(colour).toBe('currentColor');
  const hidden = drawing?.getAttribute('aria-hidden');
  expect(hidden).toBe('true');
});
