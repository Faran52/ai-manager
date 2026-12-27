import { useEffect } from 'react';

// Windows and Linux paint the window buttons themselves, so they are told the row's colours.
export const useTitleBarColors = (isDark: boolean): void => {
  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);

    void window.bindings?.setTitleBarColors?.({
      color: styles
        .getPropertyValue('--chrome')
        .trim(),
      symbolColor: styles
        .getPropertyValue('--foreground')
        .trim(),
    });
  }, [isDark]);
};
