import { expect, test } from '@playwright/test';
import { hostQuiz, joinGame, loadedImageSize, noisePng, pickAnswer } from './helpers.ts';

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

test('large question images reach players intact over WebRTC', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const host = await hostContext.newPage();

  // Add a hard-to-compress photo so the question message is far larger than one WebRTC chunk.
  await host.goto('#/quizzes/sample-science/edit');
  await host.getByRole('button', { name: /Add image/ }).first().click();
  await host.getByRole('tab', { name: '📁 Upload' }).click();
  await host.getByLabel('Upload image').setInputFiles({ name: 'gold.png', mimeType: 'image/png', buffer: await noisePng(host, 1200, 900) });
  await host.getByLabel('Question 1 image description').fill('Gold nugget');
  const src = (await host.getByRole('img', { name: 'Gold nugget' }).getAttribute('src')) ?? '';
  expect(src.length).toBeGreaterThan(40_000);
  await host.getByRole('button', { name: 'Save quiz 💾' }).click();

  const pin = await hostQuiz(host, 'Science & Nature');
  const playerContext = await browser.newContext();
  const player = await playerContext.newPage();
  await joinGame(player, pin, 'Remote');
  await host.getByRole('button', { name: /Start game/ }).click();

  const size = await loadedImageSize(player, 'Gold nugget');
  expect(size.width / size.height).toBeCloseTo(4 / 3, 1);
  expect(await player.getByRole('img', { name: 'Gold nugget' }).getAttribute('src')).toBe(src);
  await pickAnswer(player, 'Au');
  await expect(player.getByTestId('result')).toContainText('Correct!');

  await Promise.all([hostContext.close(), playerContext.close()]);
});

test('joining a PIN with no game fails gracefully over WebRTC', async ({ page }) => {
  await page.goto('#/play?pin=424242');
  await page.getByLabel('Nickname', { exact: true }).fill('Nobody');
  await page.getByRole('button', { name: /^Join as/ }).click();
  await expect(page.getByRole('alert')).toHaveText('Game not found. Check the PIN!', { timeout: 20_000 });
});
