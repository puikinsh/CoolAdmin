// After npm run build and npm ci --prefix browser-tests, run node scripts/test-dashboard.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const fromKit = createRequire(
  new URL('../browser-tests/package.json', import.meta.url),
);
const { chromium } = fromKit(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));

test('Tasks save, complete and remove across reloads', async (t) => {
  const server = await preview({
    configFile: false,
    root,
    publicDir: false,
    build: { outDir: '.' },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  t.after(() => server.close());
  const host = 'http://127.0.0.1:' + server.httpServer.address().port;
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Keep this test local and exercise the offline behavior.
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === host
        ? route.continue()
        : route.abort(),
    );
    await page.goto(host + '/index.html');
    await exercise(page);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
      true,
      'horizontal overflow at ' + width,
    );
    await verifyTools(page, host, width);
    await verifyActions(page, host);
    await verifyPreferences(page, host);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

async function exercise(p) {
  const form = p.locator('#task-composer');
  await p.locator('[aria-controls="task-composer"]').click();
  await form.locator('[name=dueDate]').fill('2027-05-10');
  await form
    .locator('[name=title]')
    .fill('Review scope and follow up on a new task');
  await form.locator('select').selectOption({ label: 'High' });
  await form.locator('button').click();
  const first = p.locator('.task-item').first();
  await first.locator('input').check();
  await p.reload();
  await first.filter({ hasText: 'Review scope' }).waitFor();
  assert(await first.locator('input').isChecked());
  assert.match(
    await p.locator('#task-count').innerText(),
    /4 open · 2 completed/,
  );
  assert.match(
    await first.locator('a').getAttribute('href'),
    /task=task-native-\d+$/,
  );
  assert.match(await first.locator('a').innerText(), /2027-05-10/);
  const nativeUrl = p.url();
  await first.locator('a').click();
  const editor = p.locator('.task-editor[open]');
  await editor.waitFor();
  assert.equal(new URL(p.url()).searchParams.get('tool'), 'projects');
  assert.match(
    await editor.locator('[name=title]').inputValue(),
    /Review scope/,
  );
  assert.equal(await editor.locator('[name=stage]').inputValue(), 'done');
  await editor.locator('[name=title]').fill('Reviewed on the project board');
  await editor.locator('[name=stage]').selectOption('doing');
  await editor.locator('[name=due]').fill('2027-07-11');
  await editor.locator('[type=submit]').click();
  await editor.waitFor({ state: 'hidden' });
  await p.goto(new URL('calendar.html', nativeUrl).href);
  const calendarExport = p.waitForEvent('download');
  await p.locator('main button').filter({ hasText: 'Export' }).click();
  const stream = await (await calendarExport).createReadStream();
  let csv = '';
  for await (const chunk of stream) csv += chunk;
  assert.match(csv, /Reviewed on the project board.*2027-07-11/);
  await p.goto(nativeUrl);
  await first.filter({ hasText: 'Reviewed on the project board' }).waitFor();
  assert.match(await first.innerText(), /2027-07-11/);
  assert.equal(await first.locator('input').isChecked(), false);
  await first.locator('button').click();
  await p.reload();
  assert.equal(await p.locator('.task-item').count(), 5);
  await p.locator('.theme-switcher__toggle').click();
  await p.getByRole('button', { name: 'Use Purple theme' }).click();
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem('cooladmin-desk-appearance-v1')).accent,
    ),
    '#7C3AED',
  );
  await p.locator('[data-color-mode]').click();
  const mode = await p.locator('html').getAttribute('data-bs-theme');
  assert.equal(
    await p.evaluate(() => localStorage.getItem('cooladmin-desk-theme')),
    mode,
  );
  await p.keyboard.press('Escape');
  const bell = p.locator('[aria-label="Notifications"].js-item-menu');
  await bell.press('Enter');
  await bell.getByText('All notifications').click();
  await p.locator('.notif-filter[data-category="billing"]').click();
  assert.equal(await p.locator('.notif-list li:visible').count(), 2);
  await p.locator('.notif-list li:visible .notif-list__close').first().click();
  assert.equal(await p.locator('.notif-list li:visible').count(), 1);
  await p.locator('.page-header [data-read-all]').click();
  await p.reload();
  assert.equal(await p.locator('.notif-list li:visible').count(), 13);
  assert(await bell.locator('.quantity').isHidden());
  await p.locator('[data-restore]').click();
  assert.equal(await p.locator('.notif-list li:visible').count(), 14);
  await p.getByText('Preferences', { exact: true }).click();
  await p.locator('#tab-notifications.show').waitFor();
  await p.locator('.notif-row input').first().uncheck();
  await p.locator('[data-save-profile]').click();
  await p.reload();
  await p.locator('#tab-notifications.show').waitFor();
  assert.equal(await p.locator('.notif-row input').first().isChecked(), false);
}

async function verifyPreferences(page, host) {
  await page.goto(host + '/index.html');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has([value="dark"])').click();
  await page.locator('#legacy-prefs label:has([value="ar"])').click();
  const root = page.locator('html');
  assert.equal(await root.getAttribute('dir'), 'rtl');
  assert.equal(await root.getAttribute('data-bs-theme'), 'dark');
  await page.goto(host + '/login.html');
  assert.equal(await root.getAttribute('lang'), 'ar');
  assert.match(await page.locator('h1').first().innerText(), /[ء-ي]/);
  assert.equal(await root.getAttribute('data-bs-theme'), 'dark');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has([value="light"])').click();
  await page.locator('#legacy-prefs label:has([value="es"])').click();
  await page.reload();
  assert.equal(await root.getAttribute('lang'), 'es');
  assert.equal(await root.getAttribute('dir'), 'ltr');
  assert.equal(await root.getAttribute('data-bs-theme'), 'light');
  assert.match(await page.locator('h1').first().innerText(), /Bienvenid/i);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  );
}

async function verifyActions(page, host) {
  const panel = page.locator('dialog[open]');
  await page.goto(host + '/inbox.html');
  await page.locator('#inbox-compose-btn').click();
  await panel.locator('[name=email]').fill('lina@example.com');
  await panel.locator('[name=subject]').fill('Review scope');
  await panel.locator('[name=message]').fill('Notes <private>');
  await panel.locator('.btn-outline-primary').click();
  await page.reload();
  assert.equal((await page.evaluate(() => window.dashboardRecords('Review scope'))).length, 0);
  await page.locator('.inbox-tab').nth(4).click();
  await page.locator('.email-item').filter({ hasText: 'Review scope' }).click();
  assert.equal(
    await panel.locator('[name=message]').inputValue(),
    'Notes <private>',
  );
  await panel.locator('.btn-primary').click();
  await page.reload();
  await page.locator('.inbox-tab').nth(3).click();
  assert.match(await page.locator('#email-list').innerText(), /Review scope/);

  await page.goto(host + '/kanban.html');
  await page.locator('#kanban-new-btn').click();
  await panel.locator('[name=title]').fill('Review monthly export');
  await panel.locator('[name=stage]').selectOption({ index: 1 });
  await panel.locator('.btn-primary').click();
  await page.reload();
  assert.match(
    await page.locator('.kanban-col').nth(1).innerText(),
    /Review monthly export/,
  );

  await page.goto(host + '/table.html');
  await page.locator('.au-btn--green').click();
  await panel.locator('[name=name]').fill('Lina Test');
  await panel.locator('[name=email]').fill('lina@example.com');
  await panel.locator('[name=description]').fill('Test service');
  await panel.locator('[name=amount]').fill('80');
  await panel.locator('.btn-primary').click();
  await page.reload();
  assert.match(await page.locator('.table-data2').innerText(), /Lina Test/);
  const download = page.waitForEvent('download');
  await page.locator('.page-header__actions button').first().click();
  assert.equal((await download).suggestedFilename(), 'orders.csv');

  await page.goto(host + '/index.html');
  if (page.viewportSize().width >= 992) {
    await page.locator('.form-header .au-input').first().click();
    await page.locator('.cmdk-input').fill('Test service');
    await page.locator('.cmdk-item[href*="table.html?order="]').waitFor();
    await page.locator('.cmdk-item').filter({ hasText: 'Search records and pins' }).click();
    assert.equal(await page.locator('.flow-finder input').inputValue(), 'Test service');
    await page.keyboard.press('Escape');
  }
  await searchRecord(page, 'Test service', 'table.html?order=');
  await panel.getByText('Lina Test', { exact: true }).waitFor();
  await page.goto(host + '/index.html');
  await searchRecord(page, 'Review monthly export', 'kanban.html?card=');
  assert.equal(await panel.locator('[name=title]').inputValue(), 'Review monthly export');
  await page.goto(host + '/index.html');
  await searchRecord(page, 'Review scope', 'inbox.html?message=');
  await page.locator('.inbox-reader__subject').filter({ hasText: 'Review scope' }).waitFor();
  assert.match(await page.locator('.inbox-reader__body').innerText(), /Notes <private>/);
  await verifyLinkedMessage(page, host);
  await page.goto(host + '/kanban.html');
  await page.locator('[data-flow-board]').getByText('Follow up via task').waitFor();
}

async function verifyTools(page, host, width) {
  await page.goto(host + '/index.html');
  const menu = page.locator('.menu-sidebar');
  if (width < 992) {
    await page.locator('.header-desktop .js-sidebar-toggle').click();
  }
  await menu.locator('.js-arrow').filter({ hasText: 'Tools' }).click();
  await menu.locator('a[href="index.html?tool=customize"]').click();
  await page.waitForURL(/index\.html\?tool=customize$/);
  await page
    .locator('.native-tools[data-tool="customize"][data-ready]')
    .waitFor();
  await menu
    .locator('a[aria-current="page"][href="index.html?tool=customize"]')
    .waitFor({ state: 'attached' });
  assert.equal(await page.locator('main [data-widget-title]').count(), 3);
  assert.equal(
    await page.locator('main [data-widget-title]:visible').count(),
    3,
  );
}

async function searchRecord(page, query, target) {
  await page.keyboard.press('Control+k');
  await page.locator('.flow-finder input').fill(query);
  await page.locator('.flow-result[href*="' + target + '"]').first().click();
}

async function verifyLinkedMessage(page, host) {
  const marker = page.locator('.flow-highlight [data-flow-message]');
  const source = page.url();
  for (const kind of ['task', 'event']) {
    await marker.locator('button.flow-' + kind).click();
    const modal = page.locator('dialog.' + kind + '-editor[open]');
    await modal.locator('input[name=title]').fill('Follow up via ' + kind);
    await modal.locator('[type=submit]').click();
    await marker.locator('a.flow-' + kind).waitFor();
    await page.reload();
    await marker.locator('a.flow-' + kind).click();
    await modal.locator('.flow-back').click();
    await page.waitForURL(source);
    await marker.waitFor();
  }
  await page.goto(host + '/calendar.html');
  await page.locator('[data-flow-agenda]').getByText('Follow up via task').waitFor();
  await page.locator('[data-flow-agenda]').getByText('Follow up via event').waitFor();
}
