import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { render } from '@mocks/render';

import { CollapsedStrip, type StripItem } from './CollapsedStrip';

const item = (overrides: Partial<StripItem> = {}): StripItem => {
  const stripItem: StripItem = {
    id: 'p1',
    label: 'webapp',
    selected: false,
    onSelect: () => {
      return undefined;
    },
    ...overrides,
  };
  return stripItem;
};

describe('CollapsedStrip', () => {
  test('unfolds the column it stands in for', async () => {
    const onExpand = vi.fn();

    render(
      <CollapsedStrip
        expandLabel="Show projects"
        listLabel="Projects"
        items={[]}
        onExpand={onExpand}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Show projects' }));

    expect(onExpand).toHaveBeenCalledTimes(1);
  });

  test('keeps the selection on the mark and moves on a click', async () => {
    const onSelect = vi.fn();

    const items = [item({
      selected: true,
      onSelect,
    })];

    render(
      <CollapsedStrip
        expandLabel="Show projects"
        listLabel="Projects"
        items={items}
        onExpand={() => {
          return undefined;
        }}
      />,
    );

    const tile = screen.getByRole('button', { name: 'webapp' });

    const attribute = tile.getAttribute('aria-current');
    expect(attribute).toBe('true');
    const weText = screen.getByText('we');
    expect(weText).toBeDefined();

    await userEvent.click(tile);

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test('marks a session with the capitals of the agent that recorded it', () => {
    const items = [item({
      label: 'Login fix',
      agent: 'claude',
    })];

    render(
      <CollapsedStrip
        expandLabel="Show sessions"
        listLabel="Sessions"
        items={items}
        onExpand={() => {
          return undefined;
        }}
      />,
    );

    const ccText = screen.getByText('CC');
    expect(ccText).toBeDefined();
  });

  test('takes a mark of its own over the initials', () => {
    const items = [item({ mark: 'ZZ' })];

    render(
      <CollapsedStrip
        expandLabel="Show projects"
        listLabel="Projects"
        items={items}
        onExpand={() => {
          return undefined;
        }}
      />,
    );

    const zzText = screen.getByText('ZZ');
    expect(zzText).toBeDefined();
    const weText = screen.queryByText('we');
    expect(weText).toBeNull();
  });
});
