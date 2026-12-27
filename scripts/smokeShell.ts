// Launches a packaged build and asks its window whether it came up: CI runs this, a desktop need not.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

interface PageTarget {
  readonly url: string;
  readonly webSocketDebuggerUrl: string;
}

const DEBUG_PORT = 9222;
const ATTEMPTS = 60;
const SECOND_MS = 1000;

const [
  ,
  ,
  executable,
  screenshot,
] = process.argv;

if (executable == null || screenshot == null) {
  throw new Error('usage: node scripts/smokeShell.ts <executable> <screenshot.png>');
}

const textAt = (value: object, key: string): string => {
  const text: unknown = Reflect.get(value, key);

  return typeof text === 'string' ? text : '';
};

const toPage = (value: unknown): PageTarget | undefined => {
  if (typeof value !== 'object' || value === null || textAt(value, 'type') !== 'page') {
    return undefined;
  }

  const page: PageTarget = {
    url: textAt(value, 'url'),
    webSocketDebuggerUrl: textAt(value, 'webSocketDebuggerUrl'),
  };

  return page.url.startsWith('http://127.0.0.1:') ? page : undefined;
};

const findPage = async (): Promise<PageTarget | undefined> => {
  try {
    const response = await fetch(`http://127.0.0.1:${String(DEBUG_PORT)}/json`);
    const targets: unknown = await response.json();

    return Array.isArray(targets)
      ? targets
          .map(toPage)
          .find(Boolean)
      : undefined;
  }
  catch {
    return undefined;
  }
};

const waitForPage = async (): Promise<PageTarget> => {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const page = await findPage();

    if (page != null) {
      return page;
    }

    await sleep(SECOND_MS);
  }

  throw new Error('no window opened');
};

const ask = async (page: PageTarget, method: string, params: object): Promise<string> => {
  const socket = new WebSocket(page.webSocketDebuggerUrl);

  const reply = await new Promise<string>((resolve, reject) => {
    socket
      .addEventListener('error', () => {
        reject(new Error('the window closed its debugger'));
      });

    socket
      .addEventListener('message', (event) => {
        resolve(String(event.data));
      });

    socket
      .addEventListener('open', () => {
        const request = JSON.stringify({
          id: 1,
          method,
          params,
        });
        socket.send(request);
      });
  });

  socket.close();

  return reply;
};

// The interface drawn, the preload's bindings present, and the server answering a real request.
const PROBE = `(async () => {
  const until = Date.now() + 30000;
  while (document.querySelector('.titlebar') == null && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const projects = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  const platform = await window.bindings?.desktopPlatform();
  const drawn = document.querySelector('.titlebar') != null;
  return drawn && platform != null && projects.ok
    ? 'shell-ready'
    : 'shell-broken ' + JSON.stringify({ drawn, platform, status: projects.status });
})()`;

const shell = spawn(executable, [`--remote-debugging-port=${String(DEBUG_PORT)}`, '--no-sandbox'], {
  stdio: 'inherit',
});

try {
  const page = await waitForPage();
  const answer = await ask(page, 'Runtime.evaluate', {
    expression: PROBE,
    awaitPromise: true,
    returnByValue: true,
  });

  const captured = await ask(page, 'Page.captureScreenshot', { format: 'png' });
  const image = /"data":"([^"]+)"/u.exec(captured)?.[1] ?? '';
  const bytes = Buffer.from(image, 'base64');
  await writeFile(screenshot, bytes);

  if (!answer.includes('"value":"shell-ready"')) {
    throw new Error(answer);
  }

  process.stdout.write('the packaged app opened its window and answered\n');
}
finally {
  shell.kill();
}
