import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { appConfig } from '@config/appConfig';

import { AboutPanel } from './AboutPanel';

import type { ProbeStage } from '@features/updates';

const noop = (): void => {
  return undefined;
};

const renderPanel = (stage: ProbeStage, version?: string): void => {
  render(
    <AboutPanel
      stage={stage}
      version={version}
      onCheck={noop}
    />,
  );
};

const report = (): string => {
  return document.querySelector('[data-about-report]')?.textContent ?? '';
};

test('names the build it is running', () => {
  renderPanel('idle');

  expect(screen.getByText('AI Manager')).toBeDefined();
  expect(screen.getByText((text) => {
    return text.includes(appConfig.version) && text.includes(appConfig.buildCommit);
  })).toBeDefined();
});

test('keeps the line empty until there is something to report', () => {
  renderPanel('idle');

  expect(report()).toBe('');
});

test('says what the check found', () => {
  renderPanel('upToDate');

  expect(report()).toBe('You are up to date');
});

test('names the version waiting when there is one', () => {
  renderPanel('available', '9.9.9');

  expect(report()).toContain('9.9.9');
});

test('says so rather than going quiet when the check failed', () => {
  renderPanel('failed');

  expect(report()).toBe('Could not check for updates');
});

test('will not ask again while it is still asking', () => {
  renderPanel('checking');

  expect(report()).toBe('Checking…');
  expect(screen.getByText(/Check for Updates/).closest('button')?.disabled).toBe(true);
});

test('asks again when the button is pressed', async () => {
  const onCheck = vi.fn();

  render(
    <AboutPanel
      stage="upToDate"
      version={undefined}
      onCheck={onCheck}
    />,
  );

  await userEvent.click(screen.getByText(/Check for Updates/));

  expect(onCheck).toHaveBeenCalledTimes(1);
});
