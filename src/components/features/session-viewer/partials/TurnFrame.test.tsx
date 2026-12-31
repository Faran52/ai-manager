import { render, screen } from '@testing-library/react';
import {
  expect,
  test,
} from 'vitest';

import { TurnFrame } from './TurnFrame';

test.each(['user', 'assistant'] as const)('says that a turn is by the %s', (speaker) => {
  render(<TurnFrame speaker={speaker}>words</TurnFrame>);

  const words = screen.getByText('words');
  const frame = document.querySelector(`[data-turn-frame="${speaker}"]`);

  expect(frame?.contains(words)).toBe(true);
});
