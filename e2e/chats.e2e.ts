import { existsSync } from 'node:fs';

import { expect } from '@playwright/test';

import { test } from './utils/appUtils';

const BASKET = 'Add a basket to the shop';
const CHECKOUT = 'Fix the checkout button';
const BEDS = 'Plan the spring beds';

test('a project lists its own chats', async ({ main }) => {
  await main
    .locator('[data-project-navigator]')
    .getByRole('button', { name: /^shop/u })
    .first()
    .click();

  const chats = main.locator('[data-session-item]');

  const elsewhere = chats.filter({ hasText: BEDS });

  await expect(chats).toHaveCount(2);
  await expect(elsewhere).toHaveCount(0);
});

test('a chat opens with what was said in it', async ({ main }) => {
  await main
    .locator('[data-session-item]')
    .filter({ hasText: BASKET })
    .click();

  const viewer = main.locator('[data-session-viewer]');

  await expect(viewer).toContainText('The basket holds three apples now.');
});

test('search finds a word inside a chat and opens it', async ({ main }) => {
  await main
    .locator('[data-app-header]')
    .getByRole('button', { name: /^Search all chats/u })
    .click();

  await main
    .locator('[data-search-input]')
    .fill('tulips');

  await main
    .locator('[data-search-hit]')
    .first()
    .click();

  const viewer = main.locator('[data-session-viewer]');

  await expect(viewer).toContainText('Tulips go along the fence.');
});

test('deleting a chat removes its file and leaves the others', async ({ home, main }) => {
  const chat = main
    .locator('[data-session-item]')
    .filter({ hasText: CHECKOUT });

  await chat.focus();
  await main.keyboard.press('Delete');

  await main
    .getByRole('alertdialog')
    .getByRole('button', {
      name: 'Delete',
      exact: true,
    })
    .click();

  await expect(chat).toHaveCount(0);

  const deleted = existsSync(home.files[CHECKOUT] ?? '');
  const kept = existsSync(home.files[BASKET] ?? '');

  expect(deleted).toBe(false);
  expect(kept).toBe(true);
});
