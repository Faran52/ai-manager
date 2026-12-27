import { AnimatePresence, motion } from 'motion/react';

import { riseTransition } from '../constants';

import { Toast, type ToastVariant } from './Toast';

import type { FC } from 'react';

export interface ActiveToast {
  readonly id: number;
  readonly text: string;
  readonly variant: ToastVariant;
}

export interface ToastStackProps {
  readonly toasts: readonly ActiveToast[];
  readonly onDismiss: (id: number) => void;
}

// Always mounted so the live region predates its first message, which screen
// readers require. layout is what pushes an earlier toast aside.
export const ToastStack: FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      className="toast-stack"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts
          .map((toast) => {
            const initial = {
              opacity: 0,
              x: '1rem',
            };
            const animate = {
              opacity: 1,
              x: 0,
            };
            const exit = {
              opacity: 0,
              x: '1rem',
            };
            return (
              <motion.div
                key={toast.id}
                layout
                initial={initial}
                animate={animate}
                exit={exit}
                transition={riseTransition}
              >
                <Toast
                  text={toast.text}
                  variant={toast.variant}
                  onClose={() => {
                    onDismiss(toast.id);
                  }}
                />
              </motion.div>
            );
          })}
      </AnimatePresence>
    </div>
  );
};
