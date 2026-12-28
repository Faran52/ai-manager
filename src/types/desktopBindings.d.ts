/* The standard entries the OS draws and handles itself. A subset, because the
   app only asks for the ones it puts in a menu, and a name the shell's toolkit
   does not know is a menu that silently loses an item. */
type AppMenuRole =
  | 'close'
  | 'copy'
  | 'cut'
  | 'minimize'
  | 'paste'
  | 'quit'
  | 'redo'
  | 'selectAll'
  | 'undo';

interface AppMenuEntry {
  readonly label: string;
  readonly id: string;
  readonly accelerator?: string | undefined;
  readonly enabled: boolean;
}

interface AppMenuSubmenu {
  readonly label: string;
  readonly items: readonly AppMenuItem[];
}

/* A menu as the page describes it: a clickable entry, a nested menu, a divider,
   or a role. The app owns the shape so the page can say what belongs in a menu
   without naming whatever is drawing it. */
interface AppMenuItemEntry {
  readonly item: AppMenuEntry;
}

interface AppMenuItemRole {
  readonly role: AppMenuRole;
}

interface AppMenuItemSubmenu {
  readonly submenu: AppMenuSubmenu;
}

type AppMenuItem =
  | 'separator'
  | AppMenuItemEntry
  | AppMenuItemRole
  | AppMenuItemSubmenu;

interface TitleBarColors {
  readonly color: string;
  readonly symbolColor: string;
}

interface DesktopUpdate {
  readonly available: boolean;
  // The version waiting, once the updater has found one.
  readonly version?: string | undefined;
  // No feed to read, because the release was never published. Not a failure.
  readonly unpublished?: boolean | undefined;
}

// What the preload exposes to every window.
interface DesktopBindings {
  readonly request: (name: import('@lib/apis/messages').RequestName, body: object) => Promise<object>;
  // Calls back each time the open conversation grows, until the returned function is called.
  readonly watchSession: (filePath: string, onChange: () => void) => () => void;
  readonly desktopPlatform: () => Promise<string>;
  readonly setApplicationMenu: (items: readonly AppMenuItem[]) => Promise<void>;
  // Opens the OS file manager on a path, selecting it.
  readonly revealInFolder: (target: string) => Promise<void>;
  // Present only where the window buttons are painted in colours the app picks.
  readonly setTitleBarColors?: ((colors: TitleBarColors) => Promise<void>)
    | undefined;
  readonly openAbout: () => Promise<void>;
  readonly openSettings: () => Promise<void>;
  readonly checkForUpdate: () => Promise<DesktopUpdate>;
  /*
   * Downloads what the last check found and quits into the swap, so it settles
   * by the app going and coming back rather than by resolving.
   */
  readonly installUpdate?: (() => Promise<void>)
    | undefined;
}

interface Window {
  readonly bindings: DesktopBindings;
}

/* Dispatched on `window` by the desktop shell when a menu item is clicked.
   The detail is still checked against the known commands: the type says what
   is sent, not what must have arrived across a process boundary. */
interface WindowEventMap {
  'app-menu-command': CustomEvent<string>;
  // How much of the update has been taken, nought to one.
  'app-update-progress': CustomEvent<number>;
}
