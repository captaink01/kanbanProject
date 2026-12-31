import { test, expect } from '@playwright/test';
import { env } from 'node:process';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const column = (page, name) => page.getByRole('region', { name, exact: true });
async function capture(page, info, mode) {
  if (!env.SCREENSHOTS) return;
  await page.mouse.move(1, 1);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: env.SCREENSHOTS + '/' + info.project.name + '-' + mode + '.png',
    animations: 'disabled',
  });
}
test('demo, persisted themes, task filters and tour', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByTestId('task')).toHaveCount(11);
  await capture(page, info, 'light');
  await button(page, 'Switch to dark mode').click();
  await page.reload();
  await expect(button(page, 'Switch to light mode')).toBeVisible();
  await expect(page.getByTestId('task')).toHaveCount(11);
  await capture(page, info, 'dark');
  await button(page, 'Filters').click();
  await page.getByLabel('Filter priority').selectOption('high');
  await expect(page.getByTestId('task')).toHaveCount(3);
  await page.getByLabel('Search tasks').fill('hero');
  await expect(page.getByTestId('task')).toHaveCount(1);
  await button(page, 'Clear').click();
  await expect(page.getByTestId('task')).toHaveCount(11);
  if (info.project.name === 'mobile') await button(page, 'Toggle sidebar').click();
  await button(page, 'Take a tour').click();
  for (let i = 0; i < 3; i++) await button(page, 'Next').click();
  await button(page, 'Finish').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('reordering survives reload via keyboard drag or touch controls', async ({ page }, info) => {
  if (info.project.name === 'mobile') {
    await page.goto('/');
    await button(page, 'Move Map the new site structure').click();
    await page.getByLabel('Destination').selectOption({ label: 'Done' });
    await button(page, 'Move task').click();
    await expect(page.getByText('4 of 11 done')).toBeVisible();
    await page.reload();
    await expect(column(page, 'Done')).toContainText('Map the new site structure');
    return;
  }
  await page.goto('/');
  async function drag(label, key) {
    await button(page, label).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press(key);
    await page.keyboard.press('Space');
  }
  await drag('Drag Map the new site structure', 'ArrowDown');
  await expect(page.getByTestId('task').first()).toContainText('Collect customer stories');
  await drag('Drag column To do', 'ArrowRight');
  await expect(page.getByRole('region').first()).toHaveAccessibleName('In progress');
  await page.reload();
  await expect(page.getByRole('region').first()).toHaveAccessibleName('In progress');
  await expect(column(page, 'To do').getByTestId('task').first()).toContainText(
    'Collect customer stories',
  );
});
test('account creation, editing, moving, session restoration and sign out', async ({
  page,
}, info) => {
  const email = info.project.name + '@example.org';
  await page.goto('/signup');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('test-only-fixture');
  await button(page, 'Create account').click();
  await button(page, 'Create a project').click();
  await page.getByLabel('Project name').fill('Job search');
  await button(page, 'Create project').click();
  await button(page, 'New task').click();
  await page.getByLabel('Task title').fill('Prepare interview');
  await page.getByRole('textbox', { name: 'Description' }).fill('Explain database transactions');
  await page.getByLabel('Priority').selectOption('high');
  await page.getByLabel('Due date').fill('2030-10-10');
  await button(page, 'Create task').click();
  await expect(button(page, 'New task')).toBeEnabled();
  await button(page, 'Prepare interview').click();
  await expect(page.getByRole('textbox', { name: 'Description' })).toHaveValue(
    'Explain database transactions',
  );
  await page.getByLabel('Task title').fill('Practice interview');
  await button(page, 'Save changes').click();
  await expect(button(page, 'New task')).toBeEnabled();
  await button(page, 'Move Practice interview').click();
  await page.getByLabel('Destination').selectOption({ label: 'Done' });
  await button(page, 'Move task').click();
  await expect(button(page, 'New task')).toBeEnabled();
  await page.reload();
  await expect(column(page, 'Done')).toContainText('Practice interview');
  await expect(page.getByText('1 of 1 done')).toBeVisible();
  if (info.project.name === 'mobile') await button(page, 'Toggle sidebar').click();
  await button(page, 'Sign out').click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Website redesign' })).toBeVisible();
});
