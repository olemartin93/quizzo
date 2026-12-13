import { expect, test } from '@playwright/test';
import { hostQuiz, joinGame, pickAnswer } from './helpers.ts';

// Real WebRTC: host and players run in separate browser contexts (like
// separate devices) and connect through a local PeerJS signalling server.

test('players on separate devices play over WebRTC', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const host = await hostContext.newPage();
  const pin = await hostQuiz(host, 'Science & Nature');

  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  const [alice, bruno] = await Promise.all(contexts.map((c) => c.newPage()));
  if (!alice || !bruno) throw new Error('pages missing');
  await joinGame(alice, pin, 'Alice');
  await joinGame(bruno, pin, 'Bruno');
  await expect(host.getByText('2 players in the lobby')).toBeVisible();

  await host.getByRole('button', { name: /Start game \(2 players\)/ }).click();
  await expect(alice.getByRole('heading', { name: 'What is the chemical symbol for gold?' })).toBeVisible({ timeout: 15_000 });
  await pickAnswer(alice, 'Au');
  await pickAnswer(bruno, 'Ag');

  await expect(alice.getByTestId('result')).toContainText('Correct!');
  await expect(bruno.getByTestId('result')).toContainText('Not quite!');
  await expect(host.getByText('1 of 2 got it right')).toBeVisible();

  // The host closing the game is felt by every player.
  host.once('dialog', (dialog) => void dialog.accept());
  await host.getByRole('button', { name: 'End' }).click();
  await expect(alice.getByText('The host ended the game.')).toBeVisible({ timeout: 10_000 });

  await Promise.all([hostContext, ...contexts].map((c) => c.close()));
});

test('joining a PIN with no game fails gracefully over WebRTC', async ({ page }) => {
  await page.goto('#/play?pin=424242');
  await page.getByLabel('Nickname', { exact: true }).fill('Nobody');
  await page.getByRole('button', { name: /^Join as/ }).click();
  await expect(page.getByRole('alert')).toHaveText('Game not found. Check the PIN!', { timeout: 20_000 });
});
