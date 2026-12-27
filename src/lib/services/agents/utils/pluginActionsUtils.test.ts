import {
  chmod,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  pluginActionArgs,
  pluginActionCwd,
  type PluginActionRequest,
  runPluginAction,
} from './pluginActionsUtils';

afterEach(() => {
  vi.unstubAllEnvs();
});

const stubbedClaude = async (): Promise<string> => {
  const tempDir = tmpdir();
  const bin = await mkdtemp(join(tempDir, 'claude-bin-'));
  const script = join(bin, 'claude');

  await writeFile(script, '#!/bin/sh\necho stub\n');
  await chmod(script, 0o755);
  vi.stubEnv('PATH', bin);

  return bin;
};

const request = (overrides: Partial<PluginActionRequest>): PluginActionRequest => {
  const pluginActionRequest: PluginActionRequest = {
    action: 'enable',
    plugin: 'code-review@claude-plugins-official',
    scope: 'user',
    projectPath: '/projects/demo',
    ...overrides,
  };
  return pluginActionRequest;
};

const runner = (ok = true) => {
  return vi.fn(() => {
    return Promise.resolve({
      ok,
      output: ok ? 'done' : 'refused',
    });
  });
};

describe('pluginActionArgs', () => {
  test('installs with the scope and the non-interactive yes flag', () => {
    const installPluginActionArgs = pluginActionArgs(request({ action: 'install' }));

    expect(installPluginActionArgs).toEqual([
      'plugin',
      'install',
      'code-review@claude-plugins-official',
      '-s',
      'user',
      '-y',
    ]);
  });

  test('enables and disables without the yes flag', () => {
    const enablePluginActionArgs = pluginActionArgs(request({ action: 'enable' }));

    expect(enablePluginActionArgs).toEqual([
      'plugin',
      'enable',
      'code-review@claude-plugins-official',
      '-s',
      'user',
    ]);

    const disablePluginActionArgs = pluginActionArgs(request({ action: 'disable' }));

    expect(disablePluginActionArgs).toEqual([
      'plugin',
      'disable',
      'code-review@claude-plugins-official',
      '-s',
      'user',
    ]);
  });
});

describe('pluginActionCwd', () => {
  test('runs project-scoped actions from the project', () => {
    const projectPluginActionCwd = pluginActionCwd(request({ scope: 'project' }));
    expect(projectPluginActionCwd).toBe('/projects/demo');
  });

  test('runs user-scoped actions from home', () => {
    const userPluginActionCwd = pluginActionCwd(request({
      scope: 'user',
      home: '/home/x',
    }));
    expect(userPluginActionCwd).toBe('/home/x');

    const secondPluginActionCwd = pluginActionCwd(request({ scope: 'user' }));
    expect(secondPluginActionCwd).toBe(homedir());
  });
});

describe('runPluginAction', () => {
  test('delegates the composed command to the runner', async () => {
    const run = runner();

    await runPluginAction(request({
      action: 'install',
      scope: 'project',
    }), run);

    expect(run).toHaveBeenCalledWith([
      'plugin',
      'install',
      'code-review@claude-plugins-official',
      '-s',
      'project',
      '-y',
    ], { cwd: '/projects/demo' });
  });

  test('surfaces a refused action to the caller', async () => {
    const run = runner(false);

    const pluginAction = runPluginAction(request({ action: 'disable' }), run);

    await expect(pluginAction).resolves.toEqual({
      ok: false,
      output: 'refused',
    });
  });

  test('runs the real claude binary through PATH by default', async () => {
    await stubbedClaude();

    const pluginAction = runPluginAction(request({ action: 'enable' }));

    await expect(pluginAction).resolves.toEqual({
      ok: true,
      output: 'stub',
    });
  });
});
