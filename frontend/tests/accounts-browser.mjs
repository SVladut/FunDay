import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chromium, webkit } from 'playwright-core';
import { preview } from 'vite';

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.DIANA_BROWSER || (existsSync(edge) ? edge : undefined);
const port = 5174;
const server = process.env.FUNDAY_TEST_URL ? null : await preview({ preview: { host: 'localhost', port, strictPort: true } });
const url = process.env.FUNDAY_TEST_URL || `http://localhost:${port}/`;
const email = `qa-${randomUUID()}@example.test`;
const password = randomBytes(19).toString('base64url');
const engine = process.env.DIANA_WEBKIT ? webkit : chromium;
const choices = { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true };
const signIn = async (page, register = false) => {
  await page.goto(url);
  if (register) await page.getByRole('button', { name: 'Creează un cont', exact: true }).click();
  await page.getByRole('textbox', { name: 'Adresă de e-mail' }).fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(password);
  await page.getByRole('button', { name: register ? 'Creează un cont' : 'Intră în cont', exact: true }).click();
};

let browser;
try {
  browser = await engine.launch(engine === webkit ? {} : { executablePath });
  const first = await browser.newContext(choices);
  const primary = await first.newPage();
  primary.setDefaultTimeout(15000);
  const issues = [];
  primary.on('pageerror', (error) => issues.push(error.message));
  await signIn(primary, true);
  await primary.getByRole('radio', { name: 'Bufniță', exact: true }).check();
  await primary.getByRole('textbox', { name: 'Numele companionului' }).fill('Pufi');
  await primary.getByRole('button', { name: 'Începe turul' }).click();
  await primary.getByRole('button', { name: 'Sari peste tur' }).click();
  await primary.waitForFunction(() => !!navigator.serviceWorker.controller);
  await first.setOffline(true);
  await primary.getByRole('button', { name: 'Adaugă', exact: true }).click();
  await primary.getByRole('textbox', { name: 'Ce vrei să faci?' }).fill('Misiune offline de test');
  await primary.getByRole('button', { name: 'Salvează misiunea' }).click();
  await primary.getByRole('button', { name: 'Bifează: Misiune offline de test' }).click();
  await primary.reload();
  await primary.getByRole('button', { name: 'Bifată: Misiune offline de test' }).waitFor();
  await first.setOffline(false);
  await primary.getByRole('button', { name: 'Deschide setările' }).click();
  await primary.getByText('Progres sincronizat.', { exact: true }).waitFor();

  const second = await browser.newContext(choices);
  const otherDevice = await second.newPage();
  await signIn(otherDevice);
  await otherDevice.getByRole('button', { name: 'Bifată: Misiune offline de test' }).waitFor();
  await otherDevice.getByRole('heading', { name: 'Pufi îți ține companie' }).waitFor();
  const xp = await otherDevice.evaluate(() => {
    const identity = JSON.parse(localStorage.getItem('funday-account'));
    const cache = JSON.parse(localStorage.getItem(`funday-sync-${identity.id}`));
    return cache.records.filter((record) => record.kind === 'xp').reduce((total, record) => total + record.value.amount, 0);
  });
  assert.ok(xp > 0);
  await otherDevice.getByRole('button', { name: 'Deschide setările' }).click();
  const panel = otherDevice.locator('section').filter({ has: otherDevice.getByRole('heading', { name: 'Cont', exact: true }) });
  await panel.getByRole('button', { name: 'Șterge contul', exact: true }).click();
  await panel.getByLabel('Parolă', { exact: true }).fill(password);
  await panel.getByRole('button', { name: 'Confirmă ștergerea' }).click();
  await otherDevice.getByRole('heading', { name: 'Intră în cont' }).waitFor();
  assert.deepEqual(issues, []);
  await first.close();
  await second.close();
  console.log('Verified registration, companion, offline reload, cross-device synchronization, and account deletion.');
} finally {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
}
