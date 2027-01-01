// The width the app's window opens at.
export const DEFAULT_WINDOW_WIDTH = 1440;

export const resizeWindow = (width: number): void => {
  window.innerWidth = width;
  window.dispatchEvent(new Event('resize'));
};
