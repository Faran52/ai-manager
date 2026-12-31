import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ConfirmDialog } from './ConfirmDialog';

import type { ReactElement } from 'react';

const subject = (open: boolean, onClose: () => void): ReactElement => {
  return (
    <ConfirmDialog
      open={open}
      icon={<i data-testid="icon" />}
      heading="Move to Trash?"
      description={<p>Are you sure?</p>}
      confirmLabel="Move it"
      onClose={onClose}
      onConfirm={vi.fn()}
    />
  );
};

describe('ConfirmDialog', () => {
  it('renders heading, description and confirm label', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmDialog
        open
        icon={<i data-testid="icon" />}
        heading="Move to Trash?"
        description={<p>Are you sure?</p>}
        confirmLabel="Move it"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const moveToTrashHeading = screen.getByRole('heading', { name: 'Move to Trash?' });
    expect(moveToTrashHeading).toBeDefined();
    const moveToTrashDialog = screen.getByRole('dialog', { name: 'Move to Trash?' });
    expect(moveToTrashDialog).toBeDefined();
    const areYouSureText = screen.getByText('Are you sure?');
    expect(areYouSureText).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: 'Move it' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('disables actions while busy and swaps the confirm label', () => {
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        open
        icon={null}
        heading="Busy"
        description={null}
        confirmLabel="Go"
        busyLabel="Going…"
        busy
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    const confirm = screen.getByRole('button', { name: 'Going…' });

    const attribute = confirm.getAttribute('aria-busy');
    expect(attribute).toBe('true');
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes through the cancel action', async () => {
    const onClose = vi.fn();

    render(
      <ConfirmDialog
        open
        icon={null}
        heading="Cancel me"
        description={null}
        confirmLabel="Go"
        onClose={onClose}
        onConfirm={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing while closed and keeps its content through the exit', async () => {
    const mock = vi.fn();
    const { container, rerender } = render(subject(false, mock));

    const childNodes = container.hasChildNodes();
    expect(childNodes).toBe(false);

    const secondMock = vi.fn();
    rerender(subject(true, secondMock));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeDefined();

    const thirdMock = vi.fn();
    rerender(subject(false, thirdMock));
    const dialogDialog = screen.getByRole('dialog');
    expect(dialogDialog).toBeDefined();
    const areYouSureText = screen.getByText('Are you sure?');
    expect(areYouSureText).toBeDefined();

    await waitFor(() => {
      const secondDialog = screen.queryByRole('dialog');
      expect(secondDialog).toBeNull();
    });
  });
});
