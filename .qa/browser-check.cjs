const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { chromium } = require('./node_modules/playwright-core');

const root = process.cwd();
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('out/data.js', 'utf8'), context);
const data = JSON.parse(JSON.stringify(context.window.RADAR));
const errors = [];
const network = [];
const results = [];
function fixture(name, snapshot, parentData = false) {
  const dir = path.join(root, '.qa', name, 'dashboard');
  fs.mkdirSync(dir, { recursive: true });
  for (const file of ['index.html', 'app.css', 'app.js']) fs.copyFileSync(path.join(root, 'dashboard', file), path.join(dir, file));
  if (snapshot) fs.writeFileSync(path.join(dir, parentData ? '../data.js' : 'data.js'), 'window.RADAR=' + JSON.stringify(snapshot).replace(/</g, '\\u003c') + ';\n');
  return 'file://' + path.join(dir, 'index.html');
}
async function test(name, run) { await run(); results.push(name); }

(async () => {
  const browser = await chromium.launch({ executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) network.push(request.url()); });
  await page.goto(fixture('same-directory', data));
  await page.locator('#protocol-rows tr').first().waitFor();

  await test('all 266 rows and 263 ranked candidates render from file://', async () => {
    assert.equal(await page.locator('#protocol-rows tr').count(), data.rows.length);
    assert.equal(await page.locator('#ranked-count').innerText(), String(data.ranked_size));
    assert.match(await page.locator('#row-count').innerText(), /Showing 266 of 266/i);
    assert.equal(await page.locator('#snapshot-date').getAttribute('datetime'), data.as_of);
  });
  await page.screenshot({ path: '.qa/board-desktop.png', fullPage: false });

  await test('live search preserves focus and handles empty results/reset', async () => {
    await page.locator('#search-input').fill('Base Bridge');
    assert.equal(await page.locator('#protocol-rows tr').count(), data.rows.filter(r => r.name.toLowerCase().includes('base bridge') || r.slug.toLowerCase().includes('base bridge')).length);
    assert.equal(await page.locator('#search-input').evaluate(el => el === document.activeElement), true);
    await page.locator('#search-input').fill('no-such-protocol-xxxxxxxxxx');
    assert.equal(await page.locator('#empty-state').isVisible(), true);
    assert.match(await page.locator('#row-count').innerText(), /Showing 0 of 266/i);
    await page.locator('#empty-reset').click();
    assert.equal(await page.locator('#protocol-rows tr').count(), 266);
  });

  await test('all four filters update rows and count', async () => {
    for (const [id, value] of [['category-filter', 'Lending'], ['chain-filter', 'Ethereum'], ['tvl-filter', '50000000'], ['grade-filter', 'A']]) {
      await page.locator('#' + id).selectOption(value);
    }
    const expected = data.rows.filter(r => r.category === 'Lending' && r.chains.includes('Ethereum') && r.tvl_usd >= 5e7 && r.confidence === 'A').length;
    assert.equal(await page.locator('#protocol-rows tr').count(), expected);
    assert.match(await page.locator('#row-count').innerText(), new RegExp('Showing ' + expected + ' of 266', 'i'));
    await page.screenshot({ path: '.qa/board-filtered.png', fullPage: false });
    await page.locator('#clear-filters').click();
  });

  await test('all eight data columns sort in both directions', async () => {
    for (const key of ['rank', 'name', 'chains', 'tvl', 'change', 'value', 'multiple', 'grade']) {
      const button = page.locator('[data-sort="' + key + '"]');
      await button.click();
      const first = await button.locator('..').getAttribute('aria-sort');
      assert.ok(first === 'ascending' || first === 'descending');
      await button.click();
      assert.notEqual(await button.locator('..').getAttribute('aria-sort'), first);
    }
  });

  await test('farm plan shows actual steps, all factors, and returns to filtered board', async () => {
    await page.locator('#search-input').fill('Base Bridge');
    await page.locator('.farm-button').first().click();
    assert.equal(await page.locator('#detail-view').isVisible(), true);
    assert.match(await page.locator('.detail-title').innerText(), /Base Bridge/);
    assert.equal(await page.locator('.farm-step').count(), data.rows[0].farm_steps.length);
    assert.ok((await page.locator('.factor-item').count()) >= 4);
    assert.match(await page.locator('#detail-content').innerText(), /90 days/);
    await page.screenshot({ path: '.qa/detail-desktop.png', fullPage: true });
    await page.locator('.back-button').click();
    assert.equal(await page.locator('#board-view').isVisible(), true);
    assert.equal(await page.locator('#search-input').inputValue(), 'Base Bridge');
    await page.locator('#clear-filters').click();
  });

  await test('coverage entries hide $1 sentinel and explain exclusion', async () => {
    await page.locator('#search-input').fill('Saturn');
    const rowText = await page.locator('#protocol-rows').innerText();
    assert.match(rowText, /coverage/i);
    assert.equal(/\$1(?:\.00)?(?:\s|$)/.test(rowText), false);
    await page.locator('.farm-button').first().click();
    assert.match(await page.locator('#detail-content').innerText(), /wrapper/i);
    await page.locator('.back-button').click();
    await page.locator('#clear-filters').click();
  });

  await test('method tab contains complete model and grades', async () => {
    await page.locator('#tab-method').click();
    assert.equal(await page.locator('#method-view').isVisible(), true);
    const text = await page.locator('#method-view').innerText();
    for (const term of ['0.05', '60', '365', '90', '0.65', '1.05', 'prediction', 'CoinGecko']) assert.ok(text.includes(term), term);
    await page.screenshot({ path: '.qa/method-desktop.png', fullPage: true });
    await page.locator('#tab-board').click();
  });

  await test('mobile page fits viewport while data table scrolls', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
    assert.equal(await page.locator('.table-scroll').evaluate(el => el.scrollWidth > el.clientWidth), true);
    await page.screenshot({ path: '.qa/board-mobile.png', fullPage: false });
    await page.locator('.farm-button').first().click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
    await page.screenshot({ path: '.qa/detail-mobile.png', fullPage: true });
    await page.locator('#tab-method').click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
  });

  await test('parent directory data fallback supports main.ts output layout', async () => {
    await page.goto(fixture('parent-directory', data, true));
    await page.locator('#protocol-rows tr').first().waitFor();
    assert.equal(await page.locator('#protocol-rows tr').count(), 266);
  });

  await test('data markup is escaped in names, filters, and farm plans', async () => {
    const malicious = JSON.parse(JSON.stringify(data));
    malicious.rows[0].name = '<img src=x onerror="window.__xss=1">';
    malicious.rows[0].category = '<svg onload="window.__xss=2">';
    malicious.rows[0].chains = ['<img src=x onerror="window.__xss=3">'];
    malicious.rows[0].farm_steps = ['Do <img src=x onerror="window.__xss=4">. Cost: none. Time: 5 minutes.'];
    await page.goto(fixture('security', malicious));
    await page.locator('#protocol-rows tr').first().waitFor();
    assert.equal(await page.locator('#protocol-rows img').count(), 0);
    await page.locator('#search-input').fill('<img');
    await page.locator('.farm-button').first().click();
    assert.equal(await page.locator('#detail-content img').count(), 0);
    assert.equal(await page.evaluate(() => window.__xss), undefined);
  });

  await test('empty snapshot is useful and throws no runtime errors', async () => {
    const empty = { ...data, rows: [], live: [], board_size: 0, ranked_size: 0, early_size: 0, live_size: 0, coverage_only_size: 0 };
    await page.goto(fixture('empty', empty));
    await page.locator('#empty-state').waitFor();
    assert.equal(await page.locator('#protocol-rows tr').count(), 0);
    assert.match(await page.locator('#row-count').innerText(), /Showing 0 of 0/i);
  });

  assert.deepEqual(network, [], 'dashboard must make no network requests');
  assert.deepEqual(errors, [], 'no JavaScript runtime errors');
  await browser.close();
  console.log(JSON.stringify({ passed: results, screenshots: ['.qa/board-desktop.png', '.qa/board-filtered.png', '.qa/detail-desktop.png', '.qa/method-desktop.png', '.qa/board-mobile.png', '.qa/detail-mobile.png'], pageErrors: errors, networkRequests: network }, null, 2));
})().catch(error => { console.error(error); process.exit(1); });
