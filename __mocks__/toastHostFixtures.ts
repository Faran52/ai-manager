import { createElement, type ReactNode } from 'react';

import { ToastProvider, type ToastProviderProps } from '@burni-ui/react';

// renderHook wrapper for a hook that pushes a toast, which needs the provider
// mounted or the hook throws on its missing context.
export const toastWrapper = ({ children }: ToastProviderProps): ReactNode => {
  return createElement(ToastProvider, null, children);
};
