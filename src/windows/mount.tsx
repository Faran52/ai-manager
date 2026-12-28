import { type FC, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { TooltipProvider } from '@ui/index';

import '../styles/global.css';

export const mount = (App: FC): void => {
  const root = document.getElementById('root');

  if (root == null) {
    throw new Error('the page has no root to draw in');
  }

  createRoot(root).render(
    <StrictMode>
      <TooltipProvider>
        <App />
      </TooltipProvider>
    </StrictMode>,
  );
};
