// The assistant: suggested and typed questions are answered with a widget on the dashboard. Without an AI endpoint
// (as here) the built-in matcher answers.
import { expect, expectWidgetsDrawn, signIn, test } from './fixtures';

test('a suggested question is answered with a chart', async ({ page }) => {
  await signIn(page, 'u-alex');
  const chat = page.locator('#chat-panel');
  await expect(chat).toBeVisible();
  await chat.locator('#chat-suggestion-list').getByRole('button', { name: 'AUM by segment' }).click();

  await expect(chat.locator('.chat-message-user')).toContainText('AUM by segment');
  await expect(chat.locator('.chat-message-assistant')).toHaveCount(1);
  await expect(chat.locator('.chat-message-error')).toHaveCount(0);
  await expectWidgetsDrawn(page.locator('#chat-result'));
});

test('a typed question is answered, and the chat can be cleared', async ({ page }) => {
  await signIn(page, 'u-alex');
  const chat = page.locator('#chat-panel');
  await chat.getByLabel('Your question').fill('How many HNW customers?');
  await chat.getByRole('button', { name: 'Send' }).click();

  await expect(page.locator('#chat-result')).toBeVisible();
  await expect(page.locator('#chat-result [id$="-kpi"]')).toBeVisible();
  await expect(chat.locator('.chat-message-error')).toHaveCount(0);

  await chat.getByRole('button', { name: 'Clear the chat' }).click();
  await expect(chat.locator('.chat-message-user')).toHaveCount(0);
  await expect(chat.locator('#chat-suggestion-list')).toBeVisible();
});
