import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { PaneDivider } from './PaneDivider';

const mount = (): ReturnType<typeof vi.fn> => {
  const onResize = vi.fn();

  render(
    <PaneDivider
      label="Resize panes"
      value={200}
      min={100}
      max={600}
      orientation="vertical"
      onResize={onResize}
    />,
  );

  return onResize;
};

const dragging = (element: HTMLElement, held: boolean): void => {
  element.setPointerCapture = (): void => {
    return undefined;
  };

  element.hasPointerCapture = (): boolean => {
    return held;
  };
};

test('announces the size it currently sets', () => {
  mount();

  const divider = screen.getByRole('slider');

  const attribute = divider.getAttribute('aria-valuenow');
  expect(attribute).toBe('200');
  const ariaValueminAttribute = divider.getAttribute('aria-valuemin');
  expect(ariaValueminAttribute).toBe('100');
  const ariaValuemaxAttribute = divider.getAttribute('aria-valuemax');
  expect(ariaValuemaxAttribute).toBe('600');
});

test('resizes by dragging', () => {
  const onResize = mount();
  const divider = screen.getByRole('slider');

  dragging(divider, true);

  fireEvent.pointerDown(divider, {
    pointerId: 1,
    clientY: 100,
  });

  fireEvent.pointerMove(divider, {
    pointerId: 1,
    clientY: 130,
  });

  expect(onResize).toHaveBeenCalledWith(30);
});

test('splits a drag into per-move deltas', () => {
  const onResize = mount();
  const divider = screen.getByRole('slider');

  dragging(divider, true);

  fireEvent.pointerDown(divider, {
    pointerId: 1,
    clientY: 100,
  });

  fireEvent.pointerMove(divider, {
    pointerId: 1,
    clientY: 115,
  });

  fireEvent.pointerMove(divider, {
    pointerId: 1,
    clientY: 140,
  });

  expect(onResize).toHaveBeenNthCalledWith(1, 15);
  expect(onResize).toHaveBeenNthCalledWith(2, 25);
});

test('ignores movement when no drag is in progress', () => {
  const onResize = mount();
  const divider = screen.getByRole('slider');

  dragging(divider, false);

  fireEvent.pointerMove(divider, {
    pointerId: 1,
    movementY: 30,
  });

  expect(onResize).not.toHaveBeenCalled();
});

test('resizes with the arrow keys, so a pointer is not required', async () => {
  const onResize = mount();

  screen.getByRole('slider').focus();
  await userEvent.keyboard('{ArrowDown}{ArrowUp}');

  expect(onResize).toHaveBeenNthCalledWith(1, 24);
  expect(onResize).toHaveBeenNthCalledWith(2, -24);
});

test('leaves other keys to the page', async () => {
  const onResize = mount();

  screen.getByRole('slider').focus();
  await userEvent.keyboard('{Enter}');

  expect(onResize).not.toHaveBeenCalled();
});

test('resizes width using horizontal pointer and keyboard movement', async () => {
  const onResize = vi.fn();

  render(
    <PaneDivider
      label="Resize sidebar"
      value={320}
      min={280}
      max={520}
      orientation="horizontal"
      onResize={onResize}
    />,
  );

  const divider = screen.getByRole('slider');

  dragging(divider, true);

  fireEvent.pointerDown(divider, {
    pointerId: 1,
    clientX: 100,
  });

  fireEvent.pointerMove(divider, {
    pointerId: 1,
    clientX: 130,
  });

  divider.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowLeft}');

  const attribute = divider.getAttribute('aria-orientation');
  expect(attribute).toBe('horizontal');
  expect(onResize).toHaveBeenNthCalledWith(1, 30);
  expect(onResize).toHaveBeenNthCalledWith(2, 24);
  expect(onResize).toHaveBeenNthCalledWith(3, -24);
});
