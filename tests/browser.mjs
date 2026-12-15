import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright-core';
import { preview } from 'vite';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.DIANA_BROWSER || (existsSync(edge) ? edge : undefined);
const engine = process.env.DIANA_WEBKIT ? webkit : chromium;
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
  browser = await engine.launch(engine === webkit ? {} : { executablePath });
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const failed = [];
  page.on('requestfailed', (request) => failed.push(`${request.url()} · ${request.failure()?.errorText}`));
  await page.clock.install({ time: new Date('2026-12-15T10:00:00Z') });
  await page.goto(url);
  await heading(page, 'Alege-ți companionul').waitFor();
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
  const startTour = page.getByRole('button', { name: 'Începe turul' });
  assert.equal(await startTour.isDisabled(), true);
  assert.equal(await page.locator('.character-options').getByRole('radio').count(), 8);
  assert.equal(await page.locator('.palette-options').getByRole('radio').count(), 8);
  await page.getByRole('radio', { name: 'Panda', exact: true }).check();
  await page.getByRole('radio', { name: 'Turcoaz', exact: true }).check();
  await page.getByRole('textbox', { name: 'Numele companionului' }).fill('Fulg');
  await startTour.click();

  const tour = page.getByRole('dialog');
  const next = tour.getByRole('button', { name: 'Mai departe' });
  const assertStep = async (id, title) => {
    await tour.getByRole('heading', { name: title, exact: true }).waitFor();
    assert.ok(await tour.getByText('Fulg', { exact: true }).isVisible());
    await page.waitForFunction((stepId) => {
      const card = document.querySelector(`[data-tour-step="${stepId}"]`);
      const light = document.querySelector('.tour-spotlight');
      const target = document.querySelector(`[data-tour-target="${stepId}"]`);
      if (!card || !light || !target) return false;
      const panel = card.getBoundingClientRect();
      const outline = light.getBoundingClientRect();
      const anchor = target.getBoundingClientRect();
      return outline.width > 30 && outline.height > 15 && outline.left < anchor.right && outline.right > anchor.left
        && outline.top < anchor.bottom && outline.bottom > anchor.top && panel.left >= 0 && panel.right <= innerWidth
        && panel.top >= 0 && panel.bottom <= innerHeight;
    }, id);
  };
  await assertStep('tasks', 'Un pas pe rând');
  await tour.getByRole('button', { name: 'Bifează exemplul' }).click();
  await tour.getByText('Ai bifat exemplul!', { exact: true }).waitFor();
  if (screenshotDir) await page.screenshot({ path: `${screenshotDir}/tour.png` });
  await next.click();
  await assertStep('gentle', 'O zi mai blândă');
  await next.click();
  await assertStep('timer', 'Ne concentrăm împreună');
  await tour.getByRole('button', { name: 'Pasul anterior' }).click();
  await assertStep('gentle', 'O zi mai blândă');
  await next.click();
  await page.reload();
  await assertStep('timer', 'Ne concentrăm împreună');
  await tour.getByRole('button', { name: 'Pornește exemplul' }).click();
  await tour.getByText('00:05', { exact: true }).waitFor();
  await tour.getByText('Gata! Poți continua turul.', { exact: true }).waitFor();
  for (const [id, title] of [
    ['campaigns', 'Lucrurile care contează'], ['story', 'Potecile din poveste'],
    ['collection', 'Păstrăm ce am descoperit'], ['rewards', 'Pauze pe gustul tău'],
    ['scroll', 'Un popas înainte de scroll'], ['review', 'O privire la săptămâna ta'],
    ['settings', 'Potrivim jocul cu tine'],
  ]) {
    await next.click();
    await assertStep(id, title);
  }
  await tour.getByRole('button', { name: 'Încheie turul' }).click();
  await heading(page, 'Fulg îți ține companie').waitFor();
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('diana-quest')));
  assert.equal(saved.settings.style, 'panda');
  assert.equal(saved.settings.color, 'teal');
  assert.equal(saved.tourStep, null);
  assert.equal(saved.events.length, 0);
  assert.equal(saved.activeSprint, null);
  assert.ok(Object.values(saved.campaignXp).every((xp) => xp === 0));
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
  saved = await page.evaluate(() => JSON.parse(localStorage.getItem('diana-quest')));
  assert.equal(saved.scrollCredit, 10);
  assert.equal(saved.events.filter((entry) => entry.metric === 'sprint').length, 1);
  assert.equal(saved.activeSprint, null);

  await page.getByRole('button', { name: 'Deschide setările' }).click();
  await page.getByRole('button', { name: 'Schimbă companionul' }).click();
  await heading(page, 'Alege-ți companionul').waitFor();
  assert.equal(await page.getByRole('radio', { name: 'Panda', exact: true }).isChecked(), true);
  await page.getByRole('radio', { name: 'Bufniță', exact: true }).check();
  await page.getByRole('radio', { name: 'Trandafir', exact: true }).check();
  await page.getByRole('button', { name: 'Salvează companionul' }).click();
  await page.getByText('Bufniță · Trandafir', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Reia turul ghidat' }).click();
  await assertStep('tasks', 'Un pas pe rând');
  await tour.getByRole('button', { name: 'Sari peste tur' }).click();
  assert.equal(await page.getByRole('button', { name: 'Bifată: Rezolvă 10 grile' }).isDisabled(), true);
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
  assert.equal(saved.settings.style, 'owl');
  assert.equal(saved.settings.color, 'rose');
  assert.equal(saved.tourStep, null);
  assert.equal(saved.scrollCredit, 10);
  assert.equal(saved.events.filter((entry) => entry.metric === 'task').length, 1);
  assert.deepEqual(errors, []);
  await context.setOffline(true);
  await page.reload();
  await heading(page, 'Bună, Diana!').waitFor();
  console.log('Verified character selection, guided tour, mobile highlights, logging, sprint, season rollover, offline reload, and saving across an update.');
} finally {
  await writeFile(worker, originalWorker);
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
