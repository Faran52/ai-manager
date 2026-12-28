import { render as rtlRender, type RenderResult } from '@testing-library/react';

import { TooltipProvider } from '@ui/index';

import type { ReactElement } from 'react';

// Draws a component inside what every window mounts around its app.
export const render = (ui: ReactElement): RenderResult => {
  return rtlRender(ui, { wrapper: TooltipProvider });
};
