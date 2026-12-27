import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { reducedMotion } from '@mocks/reducedMotionFixtures';

import { Disclosure } from './Disclosure';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Disclosure', () => {
  test('opens and closes its body on click when uncontrolled', async () => {
    reducedMotion(false);

    render(
      <Disclosure summary="Details">
        <p>hidden body</p>
      </Disclosure>,
    );

    const trigger = screen.getByRole('button', { name: /details/i });

    const attribute = trigger.getAttribute('aria-expanded');
    expect(attribute).toBe('false');
    const hiddenBodyText = screen.queryByText('hidden body');
    expect(hiddenBodyText).toBeNull();

    await userEvent.click(trigger);

    const ariaExpandedAttribute = trigger.getAttribute('aria-expanded');
    expect(ariaExpandedAttribute).toBe('true');
    const disclosureStateOpen = document.querySelector('[data-disclosure][data-state="open"]');
    expect(disclosureStateOpen).not.toBeNull();
    const secondHiddenBodyText = screen.getByText('hidden body');
    expect(secondHiddenBodyText).toBeDefined();

    await userEvent.click(trigger);

    const secondAttribute = trigger.getAttribute('aria-expanded');
    expect(secondAttribute).toBe('false');
    const thirdHiddenBodyText = screen.queryByText('hidden body');
    expect(thirdHiddenBodyText).toBeNull();
  });

  test('honours defaultOpen', () => {
    reducedMotion(false);

    render(
      <Disclosure summary="Reasoning" defaultOpen>
        <p>already shown</p>
      </Disclosure>,
    );

    const alreadyShownText = screen.getByText('already shown');
    expect(alreadyShownText).toBeDefined();
  });

  test('defers to the parent when controlled', async () => {
    reducedMotion(false);
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Disclosure
        summary="Output"
        open={false}
        onOpenChange={onOpenChange}
      >
        <p>controlled body</p>
      </Disclosure>,
    );

    await userEvent.click(screen.getByRole('button'));

    expect(onOpenChange).toHaveBeenCalledWith(true);
    const controlledBodyText = screen.queryByText('controlled body');
    expect(controlledBodyText).toBeNull();

    rerender(
      <Disclosure
        summary="Output"
        open
        onOpenChange={onOpenChange}
      >
        <p>controlled body</p>
      </Disclosure>,
    );

    const secondControlledBodyText = screen.getByText('controlled body');
    expect(secondControlledBodyText).toBeDefined();
  });

  test('lands on the end state for a reduced-motion reader', async () => {
    reducedMotion(true);

    render(
      <Disclosure summary="Trace">
        <p>reduced body</p>
      </Disclosure>,
    );

    await userEvent.click(screen.getByRole('button'));

    const reducedBodyText = screen.getByText('reduced body');
    expect(reducedBodyText).toBeDefined();
  });
});
