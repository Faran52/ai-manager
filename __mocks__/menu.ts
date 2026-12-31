import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// A menu opens a frame after what asked for it, so a row is waited for.
export const chooseRow = async (name: string): Promise<void> => {
  const row = await screen.findByRole('menuitem', { name });
  await userEvent.click(row);
};
