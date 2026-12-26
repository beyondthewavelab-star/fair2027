// 用法：node run.js <測試檔資料夾>。編號對應規格的測試案例。
const { chromium } = require('playwright');
const assert = require('assert/strict'), path = require('path'), fs = require('fs');
const dir = path.resolve(process.argv[2]), url = 'file://' + path.resolve(__dirname, '../index.html');
const eq = assert.deepEqual;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, offline: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage(), requests = [], problems = [];
  page.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
  page.on('pageerror', e => problems.push(e.message));
  const load = async (name, base = '2026-12-26') => {
    await page.setInputFiles('#file', path.join(dir, name));
    await page.waitForFunction(() => !document.querySelector('#messages').textContent.includes('正在讀取'));
    if (base && await page.locator('#base').isVisible()) { await page.fill('#base', base); await page.dispatchEvent('#base', 'change'); }
    return page.textContent('#messages');
  };
  const fresh = () => page.goto(url);
  const rows = () => page.$$eval('#groups tbody tr', t => t.map(r => [r.closest('details').dataset.key, ...[...r.cells].map(c => c.textContent)]));
  let failed = 0, passed = 0;
  const test = async (name, fn) => {
    try { await fresh(); await fn(); passed++; console.log('通過', name); }
    catch (e) { failed++; console.log('失敗', name, '\n', e.message); }
  };
  const summary = () => page.$eval('#report table', t => Object.fromEntries([...t.tBodies[0].rows].map(r => [r.cells[0].textContent, +r.cells[1].textContent])));

  await test('1–8 分類與提醒', async () => {
    await load('cases.xlsx');
    const got = Object.fromEntries((await rows()).map(r => [r[2], [r[0], r[1], r[7]]]));
    eq(got, { 案例1: ['over', '已逾期 1 天', '該提醒'], 案例2: ['d30', '今天到期', '該提醒'], 案例3: ['d30', '剩 30 天', '該提醒'],
      案例4: ['d90', '剩 31 天', ''], 案例5: ['d90', '剩 90 天', ''], 案例6: ['other', '剩 91 天', ''],
      案例7: ['d90', '剩 60 天', '該提醒'], 案例8: ['other', '剩 120 天', '該提醒'] });
    eq((await rows()).filter(r => r[0] === 'd90').map(r => r[2]), ['案例4', '案例7', '案例5']);
  });
  await test('9 各種日期寫法', async () => { for (const f of ['dates.xlsx', 'roc_format.xlsx']) { await load(f); const r = await rows(); assert(r.length === (f === 'dates.xlsx' ? 5 : 1)); assert(r.every(x => x[5] === '2027-01-25')); } });
  await test('10 1904 日期系統', async () => { await load('d1904.xlsx'); eq((await rows())[0][5], '2027-01-25'); });
  await test('11 欄位順序與多餘欄位', async () => { await load('reorder.xlsx'); eq((await rows())[0].slice(2), ['租約', '合約', '甲', '2027-01-25', '10 天', '']); });
  await test('12 缺必要欄位，保留原清單', async () => { await load('cases.xlsx'); const m = await load('missing.xlsx'); assert(/「到期日」/.test(m) && /保留不變/.test(m)); eq((await rows()).length, 8); });
  await test('13 錯誤日期', async () => {
    const m = await load('baddates.xlsx'); for (const s of ['第 2 列', '第 3 列', '第 4 列：到期日空白', '第 5 列', '4 列有錯']) assert(m.includes(s), s);
    eq((await rows()).length, 1); assert(/沒有任何一列/.test(await load('allbad.xlsx')));
  });
  await test('14 提前天數', async () => { const m = await load('leads.xlsx'); assert(m.includes('3 列有錯') && m.includes('第 2 列：提前提醒天數空白')); eq((await rows()).map(r => r[6]), ['30 天']); });
  await test('15 空白列、空格、表名列', async () => { await load('blanks.xlsx'); eq((await rows()).map(r => r.slice(2, 5)), [['租約', '合約', '甲'], ['保險', '保單', '甲']]); });
  await test('16 無法讀取的檔案', async () => {
    for (const [f, s] of [['old.xls', '舊版 .xls'], ['truncated.xlsx', '損毀'], ['corrupt.xlsx', '損毀'], ['text.xlsx', '損毀'], ['header.xlsx', '只有標題列'], ['empty.xlsx', '空的']]) assert((await load(f)).includes(s), f);
    await load('cases.xlsx'); eq((await rows()).length, 8);
  });
  await test('17 HTML 當文字顯示', async () => { await load('xss.xlsx'); assert((await rows())[0][2].startsWith('<script>')); assert(await page.evaluate(() => window.pwned === undefined && !document.images.length)); });
  await test('18 2,000 列在 3 秒內', async () => { const t = Date.now(); await load('big.xlsx', null); eq((await rows()).length, 2000); const ms = Date.now() - t; console.log('   ', ms, 'ms'); assert(ms < 3000); });
  await test('19–21 草稿', async () => {
    const m = await load('mail.xlsx'); assert(/1 列已完成/.test(m) && /格式不正確/.test(m));
    await page.click('[data-tab=mail]');
    eq(await page.$$eval('.draft h2', e => e.map(x => x.textContent)).then(x => x.sort()), ['乙 1 項', '甲 2 項', '未指定 1 項'].sort());
    const d = page.locator('.draft', { hasText: '甲 2 項' }), body = await d.locator('textarea').inputValue();
    assert(body.includes('【已逾期】1 項') && body.includes('【即將到期】1 項'));
    const u = new URL(await d.locator('a').getAttribute('href'));
    eq(u.pathname, 'a@example.com'); eq(u.searchParams.get('body').replace(/\r\n/g, '\n'), body); assert(body.includes('A & B #1 第二行?=%'));
    assert((await page.locator('.draft', { hasText: '未指定' }).textContent()).includes('請在 Excel 補上'));
    await d.locator('textarea').fill('改過 & 內容'); assert(new URL(await d.locator('a').getAttribute('href')).searchParams.get('body') === '改過 & 內容');
    await d.locator('button').click(); eq(await page.evaluate(() => navigator.clipboard.readText()), '改過 & 內容');
    await load('long.xlsx'); assert(!(await page.locator('.draft a').getAttribute('href')).includes('body=')); assert((await page.textContent('.draft')).includes('請自行貼上'));
  });
  await test('22–23 月報與跨年', async () => {
    await load('cases.xlsx'); await page.click('[data-tab=report]');
    let s = await summary(); eq([s['當月到期（未完成）'], s['下月到期']], [2, 2]); // 2026 年 12 月
    await page.selectOption('#r-year', '2027'); await page.selectOption('#r-month', '1');
    s = await summary(); eq([s['當月到期（未完成）'], s['截至基準日已逾期'], s['下月到期']], [2, 1, 1]);
    await page.click('#r-copy'); await page.waitForFunction(() => document.querySelector('#r-status').textContent);
    assert((await page.evaluate(() => navigator.clipboard.readText())).startsWith('2027 年 1 月到期月報'));
  });
  await test('範本可下載，且能再匯入', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#template')]);
    await dl.saveAs(path.join(dir, 'template.xlsx')); assert((await load('template.xlsx')).includes('只有標題列'));
  });
  await test('合併儲存格、隱藏工作表、篩選', async () => {
    await load('merged.xlsx'); eq((await rows()).map(r => r[4]), ['甲', '甲', '未指定']);
    await load('hidden.xlsx'); eq((await rows()).map(r => r[2]), ['可見']);
    await load('cases.xlsx'); await page.check('#f-remind'); eq((await rows()).length, 5);
    await page.fill('#q', '案例8'); eq((await rows()).length, 1);
  });
  await test('24–25 斷網可用、不能對外連線', async () => {
    eq(requests, []);
    await ctx.setOffline(false);
    eq(await page.evaluate(async () => { const v = []; addEventListener('securitypolicyviolation', e => v.push(e.effectiveDirective)); await fetch('https://github.com/').catch(() => {}); new Image().src = 'https://github.com/x.png'; await new Promise(r => setTimeout(r, 200)); return v.sort(); }), ['connect-src', 'img-src']);
    eq(problems, []);
  });
  if (process.argv[3]) { // 選填：輸出截圖供人工檢查
    const shot = n => page.screenshot({ path: path.join(process.argv[3], n + '.png'), fullPage: true });
    await fresh(); await shot('empty'); await load('mail.xlsx'); await shot('list');
    await page.click('[data-tab=mail]'); await shot('mail'); await page.click('[data-tab=report]'); await shot('report');
    await page.pdf({ path: path.join(process.argv[3], 'report.pdf'), format: 'A4' });
    await page.setViewportSize({ width: 390, height: 800 }); await page.click('[data-tab=list]'); await page.emulateMedia({ colorScheme: 'dark' }); await shot('phone');
    console.log('手機版橫向溢出', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  }
  console.log(`通過 ${passed}，失敗 ${failed}`);
  await browser.close(); process.exit(failed ? 1 : 0);
})();
