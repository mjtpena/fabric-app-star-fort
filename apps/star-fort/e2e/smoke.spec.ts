import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

const LEAD = 'Clara Vance';

test('smoke: loads bastion plan, switches lens and list view, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await openApp(page, '/', LEAD);
  await expect(page.getByTestId('bastion-stage')).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Sprint/ }).click();
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByRole('table')).toBeVisible();

  expect(errors).toEqual([]);
});

test('AC1: Mortar refuses closing without evidence, closes with evidence and updates wall', async ({ page }) => {
  await openApp(page, '/mortar', LEAD);
  const firstRow = page.getByRole('row').nth(1);
  await firstRow.getByRole('button', { name: 'Close control' }).click();
  await expect(page.getByText(/Evidence is required to close a control/)).toBeVisible();

  await firstRow.getByRole('textbox').fill('PR #418 verified in CI');
  await firstRow.getByRole('button', { name: 'Close control' }).click();
  await expect(page.getByText(/stone block is now solid/)).toBeVisible();
});

test('AC2: Muster planned sprint includes domain under 50% floor within capacity', async ({ page }) => {
  await openApp(page, '/muster', LEAD);
  await expect(page.getByText('Under 50% floor').first()).toBeVisible();
});

test('AC3: Regression >2 pts shows in Today panel and Moat gauge', async ({ page }, info) => {
  await openApp(page, '/', LEAD);
  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await expect(page.getByRole('button', { name: /Regression:/ }).first()).toBeVisible();

  await openApp(page, '/moat-gauge', LEAD);
  await expect(page.getByText(/-4\.2 pts/)).toBeVisible();
});
