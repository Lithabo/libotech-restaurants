import { expect, test } from '@playwright/test';

test('the first visit is light and quick on a slow phone connection', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Phone only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  // Roughly a mid-range Android phone on ordinary 4G.
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await page.goto('/', { waitUntil: 'networkidle' });
  const lcp = await page.evaluate(() => new Promise<number>((r) => new PerformanceObserver((l) => r(l.getEntries().at(-1)!.startTime)).observe({ type: 'largest-contentful-paint', buffered: true })));
  const cls = await page.evaluate(() => new Promise<number>((r) => { let v = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { v += (e as unknown as { value: number }).value; })).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => r(v), 300); }));
  console.log(`First visit: ${Math.round(bytes / 1024)} KB, main content after ${Math.round(lcp)} ms, layout shift ${cls.toFixed(3)}`);
  expect(bytes).toBeLessThan(1024 * 1024);
  expect(lcp).toBeLessThan(2500);
  expect(cls).toBeLessThan(0.1);
});
