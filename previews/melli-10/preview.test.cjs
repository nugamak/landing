'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { start } = require('./server.cjs');

async function preview(t) {
  const server = start(0);
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port + '/';
}

test('preview serves only its application and shared assets', async t => {
  const url = await preview(t);
  for (const name of ['', 'showcase.html', 'mobile.html', 'assets/fonts/inter-latin.woff2']) {
    const response = await fetch(url + name, { method: 'HEAD' });
    assert.equal(response.status, 200, name);
  }
  for (const name of ['server.cjs', 'terms.html', 'vercel.json', 'assets/other.webp']) {
    assert.equal((await fetch(url + name)).status, 404, name);
  }
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
});

test('both MP4 cuts support seeking, including the last frame', async t => {
  const url = await preview(t);
  for (const name of ['hive-env.mp4', 'hive-env-mobile.mp4']) {
    const asset = url + 'media/' + name;
    const head = await fetch(asset, { method: 'HEAD' });
    const length = Number(head.headers.get('content-length'));
    assert.equal(head.headers.get('content-type'), 'video/mp4');
    assert.ok(length > 1024);
    for (const [range, start] of [['0-31', 0], ['-32', length - 32]]) {
      const res = await fetch(asset, { headers: { Range: 'bytes=' + range } });
      assert.equal(res.status, 206);
      assert.equal(res.headers.get('content-range'), 'bytes ' + start + '-' + (start + 31) + '/' + length);
      assert.equal((await res.arrayBuffer()).byteLength, 32);
    }
    const invalid = await fetch(asset, { headers: { Range: 'bytes=' + length + '-' } });
    assert.equal(invalid.status, 416);
  }
});

test('scrolling either pane changes both decoded frames and camera positions', async t => {
  let driver;
  try {
    driver = require.resolve('playwright');
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return t.skip('Playwright unavailable. Run with an existing Playwright installation.');
  }
  const url = await preview(t);
  const browser = await require(driver).chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    headless: true
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1540, height: 910 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.route('**/*', route => {
    if (route.request().url().startsWith(url)) return route.continue();
    errors.push('non-local request');
    return route.abort();
  });
  await page.goto(url + 'showcase.html');
  const frames = page.mainFrame().childFrames();
  assert.equal(frames.length, 2);
  assert.deepEqual(await Promise.all(frames.map(f => f.evaluate(() => [innerWidth, innerHeight]))),
    [[1440, 900], [390, 844]]);
  const sample = async step => Promise.all(frames.map(async frame => {
    await frame.waitForFunction(n => {
      const v = document.querySelector('#hiveEnv video');
      const r = v.getBoundingClientRect();
      return Math.abs(scrollY - n * innerHeight) <= 1 &&
        v.readyState >= 2 && !v.seeking && getComputedStyle(v).opacity === '1' &&
        Math.abs(v.currentTime - v.duration * n / 9) < 0.045 &&
        Math.abs(r.y + r.height / 2 - innerHeight * (0.725 - 0.47 * n / 9)) < 1;
    }, step, { timeout: 15000 });
    return frame.evaluate(() => {
      const v = document.querySelector('#hiveEnv video');
      const rect = v.getBoundingClientRect();
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(v, 0, 0, 48, 32);
      const pixels = ctx.getImageData(0, 0, 48, 32).data;
      return {
        covered: rect.left <= 0 && rect.top <= 0 && rect.right >= innerWidth && rect.bottom >= innerHeight,
        checksum: pixels.reduce((sum, value, i) => sum + (i % 4 === 3 ? 0 : value), 0),
        center: rect.top + rect.height / 2,
        time: v.currentTime
      };
    });
  }));

  // A slow frame must not skip the next hold or count twice in two panes.
  const ticks = await frames[0].evaluate(() => {
    const timeline = { currentTime: 0 };
    const clock = window.hiveFlight.createClock(0, timeline);
    return [16, 200, 8200, 8200, 8216].map(ms => {
      timeline.currentTime = ms;
      return clock();
    });
  });
  assert.deepEqual(ticks, [16, 200, 650, 650, 666]);
  const home = await sample(0);
  let previous = home;
  for (const [pane, delta, step] of [[0, 900, 1], [1, 1688, 3], [1, -844, 2], [0, 9000, 9], [1, -9999, 0]]) {
    const box = await page.locator('iframe').nth(pane).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, delta);
    const current = await sample(step);
    assert.ok(Math.abs(current[0].time - current[1].time) < 0.045);
    current.forEach((v, i) => {
      assert.ok(v.covered);
      assert.ok((v.center - previous[i].center) * delta < 0);
      assert.ok((v.time - previous[i].time) * delta > 0);
      assert.notEqual(v.checksum, previous[i].checksum);
    });
    previous = current;
  }
  assert.deepEqual(previous, home);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await Promise.all(frames.map(frame => frame.waitForFunction(() => {
    const env = document.querySelector('#hiveEnv');
    const clip = document.querySelector('#pilot video');
    return env.dataset.state === 'off' && !env.querySelector('video').hasAttribute('src') &&
      (!clip || clip.paused) && getComputedStyle(document.querySelector('#pilot')).display === 'none';
  })));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await sample(0);
  assert.deepEqual(errors, []);
});
