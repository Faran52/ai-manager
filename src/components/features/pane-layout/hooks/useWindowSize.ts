import { useSyncExternalStore } from 'react';

interface WindowSize {
  readonly width: number;
  readonly rem: number;
}

const subscribe = (notify: () => void): (() => void) => {
  window.addEventListener('resize', notify);

  return () => {
    window.removeEventListener('resize', notify);
  };
};

const readWidth = (): number => {
  return window.innerWidth;
};

const readRem = (): number => {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
};

// The window's width, and the root font size that what is sized in rem follows.
export const useWindowSize = (): WindowSize => {
  const windowSize: WindowSize = {
    width: useSyncExternalStore(subscribe, readWidth),
    rem: useSyncExternalStore(subscribe, readRem),
  };
  return windowSize;
};
