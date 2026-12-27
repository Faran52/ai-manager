// Named targets, so asking twice raises the window that is already up.
export const openAbout = (): void => {
  if (window.bindings == null) {
    window.open('/about', 'ai-manager-about', 'popup,width=300,height=280');

    return;
  }

  void window.bindings.openAbout();
};

export const openSettings = (): void => {
  if (window.bindings == null) {
    window.open('/settings', 'ai-manager-settings', 'popup,width=760,height=520');

    return;
  }

  void window.bindings.openSettings();
};
