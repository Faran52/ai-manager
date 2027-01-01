import { expect, type Page } from '@playwright/test';

import { test } from './utils/appUtils';

const LOOKS = [['Flat', 'flat'], ['Glass', 'glass']] as const;

const goTo = async (page: Page, destination: string): Promise<void> => {
  await page
    .locator(`[data-nav-destination="${destination}"]`)
    .click();
};

test('analytics names the model the chats used', async ({ main }) => {
  await main
    .locator('[data-project-navigator]')
    .getByRole('button', { name: /^shop/u })
    .first()
    .click();

  await goTo(main, 'analytics');

  const view = main.locator('[data-analytics-view]');

  await view
    .getByText('All time', { exact: true })
    .click();

  await expect(view).toContainText(/opus/iu);
});

test('a look chosen in Settings reaches the main window', async ({ shell, main }) => {
  const opened = shell.waitForEvent('window');

  await main
    .evaluate(() => {
      return window.bindings.openSettings();
    });

  const settings = await opened;
  const look = settings.getByRole('radiogroup', { name: 'Look' });

  const html = main.locator('html');

  for (const [name, value] of LOOKS) {
    await look
      .getByText(name, { exact: true })
      .click();

    await expect(html).toHaveAttribute('data-look', value);
  }
});
