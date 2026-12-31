import {
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { NavRail, type NavRailProps } from './NavRail';

afterEach(() => {
  vi.unstubAllGlobals();
});

const mount = (overrides: Partial<NavRailProps> = {}): NavRailProps => {
  const props: NavRailProps = {
    flagged: 0,
    view: 'sessions',
    onViewChange: vi.fn(),
    ...overrides,
  };

  render(
    <NavRail {...props} />,
  );

  return props;
};

describe('NavRail', () => {
  test('offers the three places you work', () => {
    mount();

    const mapped = screen.getAllByRole('button')
      .map((node) => {
        return node.getAttribute('aria-label');
      });

    expect(mapped).toEqual([
      'Chats',
      'Analytics',
      'Health',
    ]);
  });

  test('marks where you are for assistive technology', () => {
    mount({ view: 'analytics' });

    const attribute = screen.getByRole('button', { name: 'Analytics' }).getAttribute('aria-current');

    expect(attribute)
      .toBe('page');

    const ariaCurrentAttribute = screen.getByRole('button', { name: 'Chats' }).getAttribute('aria-current');

    expect(ariaCurrentAttribute)
      .toBeNull();
  });

  test('still marks the active view for a reduced-motion reader', () => {
    vi.stubGlobal('matchMedia', () => {
      const value = {
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
      return value;
    });

    mount({ view: 'health' });

    const attribute = screen.getByRole('button', { name: 'Health' }).getAttribute('aria-current');

    expect(attribute)
      .toBe('page');
  });

  test('goes where it is sent', async () => {
    const { onViewChange } = mount();

    await userEvent.click(screen.getByRole('button', { name: 'Health' }));

    expect(onViewChange).toHaveBeenCalledWith('health');
  });

  test('counts waiting findings on Health', () => {
    mount({ flagged: 2 });

    const text = screen.getByText('2');
    expect(text).toBeDefined();
  });

  test('says nothing when there is nothing wrong', () => {
    mount();

    const text = screen.queryByText('0');
    expect(text).toBeNull();
  });

  test('names each icon for a keyboard user', async () => {
    mount();
    await userEvent.tab();

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toBeDefined();
  });
});
