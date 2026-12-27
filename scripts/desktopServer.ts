// Out of the main process: a 193MB history costs 575ms to parse, and that is
// the loop drawing menus. Started by desktopEntry.ts, which waits for the port.
import { once } from 'node:events';

import type { Server } from 'node:net';

interface StandaloneListener {
  readonly server: Server;
}

interface StartedServer {
  readonly server: StandaloneListener;
}

interface ServerEntry {
  readonly startServer: () => StartedServer;
}

const isServerEntry = (value: unknown): value is ServerEntry => {
  return typeof value === 'object' && value !== null && 'startServer' in value;
};

const entryUrl = new URL('../dist/server/entry.mjs', import.meta.url);
const built: unknown = await import(entryUrl.href);

if (!isServerEntry(built)) {
  throw new Error('the built server has no startServer, run `pnpm build` first');
}

const listener = built.startServer().server.server;

await once(listener, 'listening');

const address = listener.address();

if (typeof address !== 'object' || address === null) {
  throw new Error('the app server is listening on no port');
}

process.parentPort.postMessage({ port: address.port });
