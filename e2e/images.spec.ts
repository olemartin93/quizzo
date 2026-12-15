import { expect, test, type Route } from '@playwright/test';
import { hostQuiz, joinGame, loadedImageSize, noisePng, pickAnswer } from './helpers.ts';

const LOCAL = '?net=local';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Api-User-Agent' };

async function fulfill(route: Route, body: string | Buffer, contentType: string, status = 200) {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  return route.fulfill({ status, body, headers: { ...cors, 'Content-Type': contentType } });
}

test('add a picture from free image search and show it to everyone', async ({ context }) => {
  const host = await context.newPage();
  const photo = await noisePng(host, 640, 480);

  // The image APIs are mocked: Openverse is "rate limited", so the picker falls back to Wikimedia Commons.
  await context.route('https://api.openverse.org/**', (route) => fulfill(route, JSON.stringify({ detail: 'Request was throttled.' }), 'application/json', 429));
  await context.route('https://commons.wikimedia.org/w/api.php**', (route) =>
    fulfill(
      route,
      JSON.stringify({
        query: {
          pages: [
            {
              pageid: 42,
              index: 1,
              title: 'File:Opera House.png',
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/full/opera.png',
                  thumburl: 'https://upload.wikimedia.org/thumb/opera.png',
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Opera_House.png',
                  extmetadata: { Artist: { value: '<a href="#">Test Photographer</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, ObjectName: { value: 'Sydney Opera House' } },
                },
              ],
            },
          ],
        },
      }),
      'application/json',
    ),
  );
  await context.route('https://upload.wikimedia.org/**', (route) => fulfill(route, photo, 'image/png'));

  await host.goto(`${LOCAL}#/quizzes/new`);
  await host.getByLabel('Quiz title').fill('Landmarks');
  await host.getByLabel('Question 1 text').fill('Which city is this?');
  await host.getByLabel('Question 1 answer 1').fill('Sydney');
  await host.getByLabel('Question 1 answer 2').fill('Oslo');

  await host.getByRole('button', { name: /Add image/ }).click();
  const dialog = host.getByRole('dialog', { name: 'Add an image' });
  await expect(dialog.getByLabel('Search images')).toHaveValue('Which city is this');
  await dialog.getByLabel('Search images').fill('opera house');
  await dialog.getByRole('button', { name: 'Search' }).click();
  await expect(dialog.getByText(/Showing Wikimedia Commons results instead/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Use image: Sydney Opera House' }).click();
  await expect(dialog).toBeHidden();

  // Preview with credit; the picture was downloaded and stored as a compressed data URL.
  await expect(host.getByText('Test Photographer · CC BY-SA 4.0 · Wikimedia Commons')).toBeVisible();
  const src = await host.getByRole('img', { name: 'Sydney Opera House' }).getAttribute('src');
  expect(src).toMatch(/^data:image\/(webp|jpeg);base64,/);
  await host.getByRole('button', { name: 'Save quiz 💾' }).click();
  await expect(host.getByRole('heading', { name: 'Landmarks' })).toBeVisible();

  const pin = await hostQuiz(host, 'Landmarks', LOCAL);
  const player = await context.newPage();
  await joinGame(player, pin, 'Ada', LOCAL);
  await host.getByRole('button', { name: /Start game/ }).click();

  const onHost = await loadedImageSize(host, 'Sydney Opera House');
  expect(onHost.width / onHost.height).toBeCloseTo(4 / 3, 1);
  await expect(host.getByText('📷 Test Photographer · CC BY-SA 4.0 · Wikimedia Commons')).toBeVisible();
  expect(await loadedImageSize(player, 'Sydney Opera House')).toEqual(onHost);

  await pickAnswer(player, 'Sydney');
  await expect(player.getByTestId('result')).toContainText('Correct!');
});

test('upload a picture and remove it again', async ({ page }) => {
  await page.goto(`${LOCAL}#/quizzes/sample-general/edit`);
  await page.getByRole('button', { name: /Add image/ }).first().click();
  await page.getByRole('tab', { name: '📁 Upload' }).click();
  await page.getByLabel('Upload image').setInputFiles({ name: 'australia_map.png', mimeType: 'image/png', buffer: await noisePng(page, 1600, 1000) });

  // Resized to fit within 800 px, keeping the aspect ratio.
  const size = await loadedImageSize(page, 'australia map');
  expect(size.width).toBeLessThanOrEqual(800);
  expect(size.width / size.height).toBeCloseTo(1.6, 1);
  await page.getByLabel('Question 1 image description').fill('Map of Australia');
  await expect(page.getByRole('img', { name: 'Map of Australia' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove image from question 1' }).click();
  await expect(page.getByRole('img', { name: 'Map of Australia' })).toHaveCount(0);
});
