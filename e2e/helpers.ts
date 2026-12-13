import { expect, type Page } from '@playwright/test';

export async function hostQuiz(page: Page, quizTitle: string, query = ''): Promise<string> {
  await page.goto(`${query}#/host`);
  await page.getByRole('button', { name: `Host ${quizTitle}` }).click();
  const pin = (await page.getByTestId('game-pin').textContent({ timeout: 20_000 }))?.trim() ?? '';
  expect(pin).toMatch(/^\d{6}$/);
  return pin;
}

export async function joinGame(page: Page, pin: string, nickname: string, query = ''): Promise<void> {
  await page.goto(`${query}#/play?pin=${pin}`);
  await page.getByLabel('Nickname', { exact: true }).fill(nickname);
  await page.getByRole('button', { name: /^Join as/ }).click();
  await expect(page.getByText(`You're in, ${nickname}!`)).toBeVisible({ timeout: 20_000 });
}

/** Clicks the answer tile whose text is `answer` on a player's device. */
export async function pickAnswer(page: Page, answer: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`: ${answer}$`) }).click();
}
