import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { render } from '@mocks/render';

import { Tooltip } from './Tooltip';

describe('Tooltip', () => {
  test('renders the control it describes', () => {
    render(
      <Tooltip content="Refresh">
        <button type="button">icon</button>
      </Tooltip>,
    );

    const iconButton = screen.getByRole('button', { name: 'icon' });
    expect(iconButton).toBeDefined();
  });

  test('appears for a keyboard user, which title never does', async () => {
    render(
      <Tooltip content="Refresh">
        <button type="button">icon</button>
      </Tooltip>,
    );

    await userEvent.tab();

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toBeDefined();
  });

  test('takes an explicit side', async () => {
    render(
      <Tooltip content="Reveal" side="right">
        <button type="button">icon</button>
      </Tooltip>,
    );

    await userEvent.tab();

    const tooltip = (await screen.findByRole('tooltip'));
    expect(tooltip.textContent).toBe('Reveal');
  });

  test('anchors to a point instead of its child, for a hover target it does not wrap', () => {
    const position = {
      x: 12,
      y: 34,
    };

    render(
      <Tooltip
        content="Sep 1 · 400 tokens"
        position={position}
        open
      >
        <span aria-hidden />
      </Tooltip>,
    );

    const trigger = document.querySelector('button');

    expect(trigger?.style.left).toBe('12px');
    expect(trigger?.style.top).toBe('34px');
    expect(screen.getByRole('tooltip').textContent).toBe('Sep 1 · 400 tokens');
  });

  test('a position-anchored caller can also say it is closed', () => {
    const position = {
      x: 12,
      y: 34,
    };

    render(
      <Tooltip
        content="Sep 1 · 400 tokens"
        position={position}
        open={false}
      >
        <span aria-hidden />
      </Tooltip>,
    );

    const tooltip = screen.queryByRole('tooltip');
    expect(tooltip).toBeNull();
  });
});
