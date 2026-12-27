import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { AppHeader } from './AppHeader';

import type { AppHeaderProps } from './AppHeader';

const mount = (overrides: Partial<AppHeaderProps> = {}): AppHeaderProps => {
  const props: AppHeaderProps = {
    view: 'sessions',
    projectName: 'alpha',
    scope: 'project',
    onScopeChange: vi.fn(),
    onOpenSearch: vi.fn(),
    ...overrides,
  };

  render(<AppHeader {...props} />);

  return props;
};

describe('AppHeader', () => {
  test('opens search', async () => {
    const props = mount();

    await userEvent.click(screen.getByRole('button', { name: 'Search all chats (press /)' }));

    expect(props.onOpenSearch).toHaveBeenCalledOnce();
  });

  test('names the project the columns are scoped to', () => {
    mount({ projectName: 'alpha' });

    expect(screen.getByText('alpha')).toBeDefined();
  });

  test('falls back to all projects when nothing is selected', () => {
    mount({ projectName: null });

    expect(screen.getByText('All projects')).toBeDefined();
  });

  test('reads Global on the chip when analytics is scoped to the whole machine', () => {
    mount({
      view: 'analytics',
      projectName: null,
      scope: 'global',
    });

    expect(screen.getByText('Global')).toBeDefined();
  });

  test('switches analytics between the project and the whole machine', async () => {
    const { onScopeChange } = mount({
      view: 'analytics',
      projectName: 'alpha',
      scope: 'project',
    });

    await userEvent.click(screen.getByRole('radio', { name: 'Global' }));

    expect(onScopeChange).toHaveBeenCalledWith('global');
  });

  test('reads the promoted action, then the overflow', () => {
    mount({
      actions: <button type="button">Copy</button>,
      overflow: <button type="button">More</button>,
    });

    expect(screen.getAllByRole('button').filter((node) => {
      return node.className !== 'titlebar-search';
    }).map((node) => {
      return node.textContent;
    })).toEqual(['Copy', 'More']);
  });
});
