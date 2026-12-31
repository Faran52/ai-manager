import { ToastProvider } from '@burni-ui/react';
import {
  act,
  fireEvent,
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

import { render } from '@mocks/render';

import { NavRail, type NavRailProps } from './NavRail';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mount = (overrides: Partial<NavRailProps> = {}): NavRailProps => {
  const props: NavRailProps = {
    flagged: 0,
    view: 'sessions',
    onViewChange: vi.fn(),
    onReload: vi.fn(),
    ...overrides,
  };

  render(
    <ToastProvider>
      <NavRail {...props} />
    </ToastProvider>,
  );

  return props;
};

describe('NavRail', () => {
  test('offers the three places you work, then refresh', () => {
    mount();

    const mapped = screen.getAllByRole('button')
      .map((node) => {
        return node.getAttribute('aria-label');
      });

    expect(mapped).toEqual([
      'Sessions',
      'Analytics',
      'Health',
      'Refresh conversation history',
    ]);
  });

  test('marks where you are for assistive technology', () => {
    mount({ view: 'analytics' });

    const attribute = screen.getByRole('button', { name: 'Analytics' }).getAttribute('aria-current');

    expect(attribute)
      .toBe('page');

    const ariaCurrentAttribute = screen.getByRole('button', { name: 'Sessions' }).getAttribute('aria-current');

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

  test('reloads, and shows refresh progress for three seconds', async () => {
    vi.useFakeTimers();
    const { onReload } = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh conversation history' }));

    expect(onReload).toHaveBeenCalledOnce();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(screen.getByRole('status').textContent).toBe('Refreshing conversation history…');

    const attribute = screen.getByRole('button', { name: 'Refreshing conversation history' })
      .hasAttribute('disabled');
    expect(attribute).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    const refreshingConversationHistoryText = screen.queryByText('Refreshing conversation history…');
    expect(refreshingConversationHistoryText).toBeNull();

    const disabledAttribute = screen.getByRole('button', { name: 'Refresh conversation history' })
      .hasAttribute('disabled');
    expect(disabledAttribute).toBe(false);
  });
});
