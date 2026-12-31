import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { appConfig } from '@config/appConfig';

import { AboutPanel } from './AboutPanel';

import type { ProbeStage } from '../../updates';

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

  const aiManagerText = screen.getByText('AI Manager');
  expect(aiManagerText).toBeDefined();

  const secondText = screen.getByText((text) => {
    return text.includes(appConfig.version) && text.includes(appConfig.buildCommit);
  });
  expect(secondText).toBeDefined();
});

test.each([
  {
    title: 'keeps the line empty until there is something to report',
    stage: 'idle',
    version: undefined,
    line: '',
  },
  {
    title: 'says what the check found',
    stage: 'upToDate',
    version: undefined,
    line: 'You are up to date',
  },
  {
    title: 'names the version waiting when there is one',
    stage: 'available',
    version: '9.9.9',
    line: '9.9.9',
  },
  {
    title: 'says so when the check failed',
    stage: 'failed',
    version: undefined,
    line: 'Could not check for updates',
  },
] as const)('$title', ({
  stage,
  version,
  line,
}) => {
  renderPanel(stage, version);

  const reported = report();

  expect(reported).toContain(line);
  expect(reported === '').toBe(line === '');
});

test('will not ask again while it is still asking', () => {
  renderPanel('checking');

  const secondReport = report();
  expect(secondReport).toBe('Checking…');

  expect(screen.getByText(/Check for Updates/)
    .closest('button')
    ?.getAttribute('aria-busy')).toBe('true');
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
