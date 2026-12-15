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

/** A PNG of random noise (hard to compress), generated in the browser. */
export async function noisePng(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    ({ width, height }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      const data = ctx.createImageData(width, height);
      for (let i = 0; i < data.data.length; i += 4) {
        data.data[i] = (i * 7) % 255;
        data.data[i + 1] = Math.floor(Math.random() * 255);
        data.data[i + 2] = (i / 4) % 200;
        data.data[i + 3] = 255;
      }
      ctx.putImageData(data, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    },
    { width, height },
  );
  return Buffer.from(base64, 'base64');
}

/** Waits until an <img> has loaded and returns its natural size. */
export async function loadedImageSize(page: Page, alt: string): Promise<{ width: number; height: number }> {
  const img = page.getByRole('img', { name: alt });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  return img.evaluate((el: HTMLImageElement) => ({ width: el.naturalWidth, height: el.naturalHeight }));
}
