import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ImageViewer } from './ImageViewer';

const noop = (): void => {
  return undefined;
};

const surface = (): HTMLElement => {
  return screen.getByRole('presentation');
};

test('closes from the backdrop, the toolbar and Escape', async () => {
  const onClose = vi.fn();

  render(<ImageViewer src="https://example.com/a.png" onClose={onClose} />);

  await userEvent.click(screen.getAllByLabelText('Close image viewer')[0] ?? document.body);
  await userEvent.click(screen.getAllByLabelText('Close image viewer')[1] ?? document.body);
  fireEvent.keyDown(document, { key: 'Escape' });

  expect(onClose).toHaveBeenCalledTimes(3);
});

test('marks its own Escape as handled for a listener that was there before it', () => {
  const handled: boolean[] = [];

  const listen = (event: KeyboardEvent): void => {
    handled.push(event.defaultPrevented);
  };

  window.addEventListener('keydown', listen);
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });
  window.removeEventListener('keydown', listen);

  expect(handled).toEqual([true, false]);
});

test('zooms with the toolbar, the keyboard and the wheel, and resets', async () => {
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  const attribute = screen.getByLabelText('Zoom out').getAttribute('disabled');
  expect(attribute).toBe('');

  await userEvent.click(screen.getByLabelText('Zoom in'));
  const text = screen.getByText('150%');
  expect(text).toBeDefined();

  await userEvent.click(screen.getByLabelText('Zoom out'));
  await userEvent.click(screen.getByLabelText('Zoom in'));

  fireEvent.keyDown(document, { key: '+' });
  fireEvent.keyDown(document, { key: '=' });
  const secondText = screen.getByText('250%');
  expect(secondText).toBeDefined();

  fireEvent.wheel(surface(), { deltaY: -1 });
  const thirdText = screen.getByText('300%');
  expect(thirdText).toBeDefined();

  fireEvent.wheel(surface(), { deltaY: 1 });
  const fourthText = screen.getByText('250%');
  expect(fourthText).toBeDefined();

  fireEvent.keyDown(document, { key: '0' });
  const fifthText = screen.getByText('100%');
  expect(fifthText).toBeDefined();

  fireEvent.keyDown(document, { key: 'a' });
  const sixthText = screen.getByText('100%');
  expect(sixthText).toBeDefined();
});

test('stops at the zoom ceiling and back at the floor', () => {
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  for (let step = 0; step < 9; step += 1) {
    fireEvent.keyDown(document, { key: '+' });
  }

  const text = screen.getByText('500%');
  expect(text).toBeDefined();
  const attribute = screen.getByLabelText('Zoom in').getAttribute('disabled');
  expect(attribute).toBe('');

  for (let step = 0; step < 9; step += 1) {
    fireEvent.keyDown(document, { key: '-' });
  }

  const secondText = screen.getByText('100%');
  expect(secondText).toBeDefined();
});

test('toggles zoom by double click', () => {
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  fireEvent.doubleClick(surface());
  const text = screen.getByText('200%');
  expect(text).toBeDefined();

  fireEvent.doubleClick(surface());
  const secondText = screen.getByText('100%');
  expect(secondText).toBeDefined();
});

test('pans only once zoomed in', () => {
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  const placement = screen.getByRole('img').parentElement;
  const pan = surface();

  pan.setPointerCapture = noop;

  fireEvent.pointerDown(pan, {
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  });

  fireEvent.pointerMove(pan, {
    clientX: 40,
    clientY: 30,
  });

  expect(placement?.style.getPropertyValue('--picture-transform')).toContain('translate(0px, 0px)');

  fireEvent.keyDown(document, { key: '+' });

  fireEvent.pointerDown(pan, {
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  });

  fireEvent.pointerMove(pan, {
    clientX: 40,
    clientY: 30,
  });

  expect(placement?.style.getPropertyValue('--picture-transform')).toContain('translate(30px, 20px)');

  fireEvent.pointerUp(pan);

  fireEvent.pointerMove(pan, {
    clientX: 90,
    clientY: 90,
  });

  expect(placement?.style.getPropertyValue('--picture-transform')).toContain('translate(30px, 20px)');

  fireEvent.keyDown(document, { key: '0' });
  expect(placement?.style.getPropertyValue('--picture-transform')).toContain('translate(0px, 0px)');
});

test('offers to pan only while zoomed in, and says when it is panning', () => {
  render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  const pan = surface();

  pan.setPointerCapture = noop;

  expect(pan.dataset.pan).toBeUndefined();

  fireEvent.keyDown(document, { key: '+' });
  expect(pan.dataset.pan).toBe('ready');

  fireEvent.pointerDown(pan, { pointerId: 1 });
  expect(pan.dataset.pan).toBe('moving');

  fireEvent.pointerUp(pan);
  expect(pan.dataset.pan).toBe('ready');

  fireEvent.keyDown(document, { key: '0' });
  expect(pan.dataset.pan).toBeUndefined();
});

test('restores the page scroll it locked', () => {
  const { unmount } = render(<ImageViewer src="https://example.com/a.png" onClose={noop} />);

  expect(document.body.style.overflow).toBe('hidden');
  unmount();
  expect(document.body.style.overflow).toBe('');
});
