import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.DIANA_BROWSER || (existsSync(edge) ? edge : undefined);
const server = await preview({ base: '/FunDay/', preview: { host: '127.0.0.1', port: 0 } });
const address = server.httpServer.address();
assert.ok(address && typeof address === 'object');
const url = `http://127.0.0.1:${address.port}/FunDay/`;
const worker = new URL('../dist/sw.js', import.meta.url);
const originalWorker = await readFile(worker, 'utf8');
const screenshotDir = process.env.DIANA_SCREENSHOTS;
const heading = (page, name) => page.getByRole('heading', { name, exact: true });
let browser;
try {
  browser = await chromium.launch({ executablePath });
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const failed = [];
  page.on('requestfailed', (request) => failed.push(`${request.url()} · ${request.failure()?.errorText}`));
  await page.clock.install({ time: new Date('2026-12-15T10:00:00Z') });
  await page.goto(url);
  await heading(page, 'Bună, Diana!').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'ro');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const path of ['manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png']) {
    assert.equal((await context.request.get(new URL(path, url).href)).ok(), true);
  }
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({ path: `${screenshotDir}/mobile.png`, fullPage: true });
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 1040 } });
    await desktop.clock.install({ time: new Date('2026-12-15T10:00:00Z') });
    await desktop.goto(url);
    await desktop.screenshot({ path: `${screenshotDir}/desktop.png`, fullPage: true });
    await desktop.close();
  }
  await page.getByRole('button', { name: 'Descoperă sezonul' }).click();
  await page.getByRole('button', { name: 'Pregătește expediția' }).click();
  await page.getByRole('textbox', { name: 'Cum îl cheamă?' }).fill('Fulg');
  await page.getByRole('button', { name: 'Continuă' }).click();
  await page.getByRole('button', { name: 'Continuă' }).click();
  await page.getByRole('button', { name: 'Încep cu lista de azi' }).click();
  await heading(page, 'Fulg îți ține companie').waitFor();
  await page.getByRole('button', { name: 'Bifează: Rezolvă 10 grile' }).click();
  await page.getByRole('button', { name: 'Mai târziu' }).click();
  assert.equal(await page.getByRole('button', { name: 'Bifată: Rezolvă 10 grile' }).isDisabled(), true);

  await page.getByRole('button', { name: 'Start sprint' }).click();
  await page.getByRole('button', { name: '25 min' }).click();
  await page.getByRole('button', { name: 'Pornește sprintul' }).click();
  await page.clock.fastForward(61_000);
  await page.getByRole('button', { name: 'Pauză', exact: true }).click();
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Continuă', exact: true }).click();
  await page.clock.fastForward(25 * 60_000);
  await page.getByRole('button', { name: 'Încheie sprintul', exact: true }).click();
  await page.getByRole('button', { name: 'Mai târziu' }).click();
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('diana-quest')));
  assert.equal(saved.scrollCredit, 10);
  assert.equal(saved.events.filter((entry) => entry.metric === 'sprint').length, 1);
  assert.equal(saved.activeSprint, null);

  await page.getByRole('button', { name: 'Deschide setările' }).click();
  await page.getByLabel('Instrumente de test').check();
  await page.getByRole('button', { name: 'Ziua 1' }).click();
  await page.locator('.mobile-nav').getByRole('link', { name: 'Azi' }).click();
  await heading(page, 'Expediția de Iarnă').waitFor();
  assert.ok(await page.getByText('ZIUA 1 DIN 21').isVisible());
  await page.getByRole('button', { name: 'Deschide setările' }).click();
  await page.getByRole('button', { name: 'După sezon' }).click();
  await page.locator('.mobile-nav').getByRole('link', { name: 'Azi' }).click();
  await heading(page, 'Între sezoane').waitFor();
  await page.getByRole('button', { name: 'Vezi recapitularea' }).click();
  await heading(page, 'Recapitulare · Expediția de Iarnă').waitFor();
  await page.keyboard.press('Escape');

  await context.setOffline(true);
  await page.reload();
  await heading(page, 'Bună, Diana!').waitFor({ timeout: 8000 }).catch(async (error) => {
    console.error('Offline reload diagnostics:', failed, errors, await page.locator('body').innerText());
    throw error;
  });
  await heading(page, 'Fulg îți ține companie').waitFor();
  assert.ok(await page.getByRole('button', { name: 'Vreau să dau scroll' }).isVisible());
  await context.setOffline(false);

  const revised = originalWorker.replace(/(cacheName = prefix \+ ')[a-f\d]{16}/, (_, prefix) => `${prefix}1234567890123456`);
  assert.notEqual(revised, originalWorker);
  await writeFile(worker, revised);
  await page.evaluate(async () => { const registration = await navigator.serviceWorker.getRegistration(); await registration.update(); });
  await page.getByText('Actualizare disponibilă', { exact: true }).waitFor();
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.getByRole('button', { name: 'Actualizează', exact: true }).click()]);
  await heading(page, 'Între sezoane').waitFor();
  saved = await page.evaluate(() => JSON.parse(localStorage.getItem('diana-quest')));
  assert.equal(saved.settings.name, 'Fulg');
  assert.equal(saved.scrollCredit, 10);
  assert.equal(saved.events.filter((entry) => entry.metric === 'task').length, 1);
  assert.deepEqual(errors, []);
  await context.setOffline(true);
  await page.reload();
  await heading(page, 'Bună, Diana!').waitFor();
  console.log('Verified mobile layout, onboarding, logging, sprint, season rollover, offline reload, and saving across an update.');
} finally {
  await writeFile(worker, originalWorker);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
