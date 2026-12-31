import { ToastProvider } from '@burni-ui/react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { AppHeader, type AppHeaderProps } from './AppHeader';

const mount = (overrides: Partial<AppHeaderProps> = {}): AppHeaderProps => {
  const props: AppHeaderProps = {
    trafficLights: false,
    projectName: 'alpha',
    onOpenSearch: vi.fn(),
    onReload: vi.fn(),
    ...overrides,
  };

  render(
    <ToastProvider>
      <AppHeader {...props} />
    </ToastProvider>,
  );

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

    const alphaText = screen.getByText('alpha');
    expect(alphaText).toBeDefined();
  });

  test('falls back to all projects when nothing is selected', () => {
    mount({ projectName: null });

    const allProjectsText = screen.getByText('All projects');
    expect(allProjectsText).toBeDefined();
  });

  test('keeps room for the window buttons only where macOS draws them', () => {
    mount({ trafficLights: true });
    mount({ trafficLights: false });

    const marks = screen
      .getAllByRole('banner')
      .map((header) => {
        return header.dataset.trafficLights;
      });
    expect(marks).toEqual(['true', 'false']);
  });
});
