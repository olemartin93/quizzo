import { expect, test, type Page } from '@playwright/test';
import { hostQuiz, joinGame, pickAnswer } from './helpers.ts';

// Same-device mode: the host and all players are tabs of one browser,
// linked with BroadcastChannel. Exercises the whole game flow quickly.
const LOCAL = '?net=local';

test('create a quiz, then play it live with three players', async ({ context }) => {
  const host = await context.newPage();

  // --- Build a two-question quiz in the editor ---
  await host.goto(`${LOCAL}#/quizzes/new`);
  await host.getByLabel('Quiz title').fill('E2E Speed Round');
  await host.getByLabel('Question 1 text').fill('2 + 2 = ?');
  await host.getByLabel('Question 1 answer 1').fill('3');
  await host.getByLabel('Question 1 answer 2').fill('4');
  await host.getByLabel('Question 1 answer 3').fill('5');
  await host.getByRole('radio', { name: 'Mark answer 2 as correct' }).click();
  await host.getByRole('button', { name: '＋ Add question' }).click();
  await host.getByLabel('Question 2 text').fill('Sky colour?');
  await host.getByLabel('Question 2 answer 1').fill('Blue');
  await host.getByLabel('Question 2 answer 2').fill('Green');
  await host.getByRole('button', { name: 'Save quiz 💾' }).click();
  await expect(host.getByRole('heading', { name: 'E2E Speed Round' })).toBeVisible();

  // --- Host it and let three players join ---
  const pin = await hostQuiz(host, 'E2E Speed Round', LOCAL);
  const names = ['Ada', 'Bob', 'Cleo'];
  const players: Page[] = [];
  for (const name of names) {
    const page = await context.newPage();
    await joinGame(page, pin, name, LOCAL);
    players.push(page);
  }
  for (const name of names) await expect(host.getByRole('button', { name: `Remove ${name}` })).toBeVisible();

  // A duplicate nickname is rejected.
  const dup = await context.newPage();
  await dup.goto(`${LOCAL}#/play?pin=${pin}`);
  await dup.getByLabel('Nickname', { exact: true }).fill('ada');
  await dup.getByRole('button', { name: /^Join as/ }).click();
  await expect(dup.getByRole('alert')).toHaveText('That nickname is taken — try another one.');
  await dup.close();

  await host.getByRole('button', { name: /Start game \(3 players\)/ }).click();
  const [ada, bob, cleo] = players as [Page, Page, Page];

  // --- Question 1: Ada answers right first, Bob right later, Cleo wrong ---
  await expect(ada.getByRole('heading', { name: '2 + 2 = ?' })).toBeVisible({ timeout: 10_000 });
  await expect(ada.getByTestId('potential-points')).toContainText('Up to');
  await pickAnswer(ada, '4');
  await expect(ada.getByText('Locked in!')).toBeVisible();
  await expect(host.getByText('answers')).toBeVisible();
  await bob.waitForTimeout(1500);
  await pickAnswer(bob, '4');
  await pickAnswer(cleo, '3');

  // Everyone answered → instant reveal.
  await expect(host.getByText('2 of 3 got it right')).toBeVisible();
  await expect(host.getByText(/Fastest: .* Ada/)).toBeVisible();
  await expect(ada.getByTestId('result')).toContainText('Correct!');
  await expect(ada.getByTestId('result')).toContainText("You're in the lead!");
  await expect(cleo.getByTestId('result')).toContainText('Not quite!');
  await expect(cleo.getByTestId('result')).toContainText('pts behind');

  // Scoreboard: Ada (faster) leads Bob; Cleo last.
  await host.getByRole('button', { name: 'Scoreboard ▶' }).click();
  const rows = host.getByRole('list', { name: 'Leaderboard' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('Ada');
  await expect(rows.nth(1)).toContainText('Bob');
  await expect(rows.nth(2)).toContainText('Cleo');
  await expect(bob.getByRole('heading', { name: 'Scoreboard' })).toBeVisible();

  // --- Question 2 via keyboard shortcuts on the players' devices ---
  await host.keyboard.press('Space');
  await expect(ada.getByRole('heading', { name: 'Sky colour?' })).toBeVisible({ timeout: 10_000 });
  for (const page of players) await page.keyboard.press('1');

  await expect(host.getByText('3 of 3 got it right')).toBeVisible();
  await expect(ada.getByTestId('result')).toContainText('2 in a row!');

  // --- Podium ---
  await host.getByRole('button', { name: 'Show podium 🏆' }).click();
  await expect(host.getByRole('heading', { name: '🏆 Final results' })).toBeVisible();
  await expect(ada.getByText(/You finished #1 of 3/)).toBeVisible({ timeout: 10_000 });
  await expect(cleo.getByText(/You finished #3 of 3/)).toBeVisible({ timeout: 10_000 });

  // --- Play again with the same players ---
  await host.getByRole('button', { name: 'Play again 🔁' }).click();
  await expect(host.getByRole('button', { name: /Start game \(3 players\)/ })).toBeVisible();
  await expect(bob.getByText("You're in, Bob!")).toBeVisible();
});

test('a player who reloads mid-game rejoins as themselves', async ({ context }) => {
  const host = await context.newPage();
  const pin = await hostQuiz(host, 'General Knowledge', LOCAL);
  const player = await context.newPage();
  await joinGame(player, pin, 'Phoenix', LOCAL);
  await host.getByRole('button', { name: /Start game/ }).click();
  await expect(player.getByRole('heading', { name: 'What is the capital of Australia?' })).toBeVisible({ timeout: 10_000 });

  await player.reload();
  await expect(player.getByRole('heading', { name: 'What is the capital of Australia?' })).toBeVisible({ timeout: 10_000 });
  await expect(player.getByText('Phoenix')).toBeVisible();
  await pickAnswer(player, 'Canberra');
  await expect(player.getByTestId('result')).toContainText('Correct!');
  await expect(host.getByText('1 of 1 got it right')).toBeVisible();
});

test('an unknown PIN shows a friendly error', async ({ page }) => {
  await page.goto(`${LOCAL}#/play?pin=000000`);
  await page.getByLabel('Nickname', { exact: true }).fill('Lost');
  await page.getByRole('button', { name: /^Join as/ }).click();
  await expect(page.getByRole('alert')).toHaveText('Game not found. Check the PIN!');
});
