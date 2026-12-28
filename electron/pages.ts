import {
  isAbsolute,
  relative,
  resolve,
} from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { net, protocol } from 'electron';

const SCHEME = 'app';
const PACKAGED_ORIGIN = `${SCHEME}://ai-manager`;
const root = fileURLToPath(new URL('../renderer', import.meta.url));

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
].join('; ');

// electron-vite names its dev server here, and nothing sets it in a packaged build.
export const pagesOrigin = process.env.ELECTRON_RENDERER_URL ?? PACKAGED_ORIGIN;

export const isOwnPage = (url: string): boolean => {
  return url.startsWith(`${pagesOrigin}/`);
};

// Has to run before `ready`: a scheme registered later has no origin, and so no localStorage.
export const registerPagesScheme = (): void => {
  protocol.registerSchemesAsPrivileged([{
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      codeCache: true,
    },
  }]);
};

export const servePages = (): void => {
  protocol.handle(SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    const file = resolve(root, `.${decodeURIComponent(pathname)}`);
    const inside = relative(root, file);

    if (inside === '' || inside.startsWith('..') || isAbsolute(inside)) {
      return new Response('Not found', { status: 404 });
    }

    const { href } = pathToFileURL(file);
    const served = await net.fetch(href);
    const headers = new Headers(served.headers);
    headers.set('content-security-policy', CONTENT_SECURITY_POLICY);

    return new Response(served.body, {
      status: served.status,
      headers,
    });
  });
};
