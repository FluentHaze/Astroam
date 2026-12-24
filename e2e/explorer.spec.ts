import { expect, test } from '@playwright/test';

test('selection and time controls form a usable exploration loop', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: '从这里，望向宇宙。' }),
  ).toBeVisible();
  await expect(page.locator('.scene-container canvas')).toBeVisible();
  await expect(page.getByText('正在计算太阳系位置…')).not.toBeVisible();
  await expect(page.getByText('三维场景暂不可用')).not.toBeVisible();
  await page.getByRole('button', { name: /06.*火星/ }).click();
  await expect(
    page.getByRole('heading', { name: '火星', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '暂停时间' }).click();
  await expect(page.getByText('模拟暂停', { exact: true })).toBeVisible();
  await page.getByRole('combobox').selectOption('-86400');
  await page.getByRole('button', { name: '播放模拟时间' }).click();
  await expect(page.getByText('模拟播放', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '回到现在' }).click();
  await expect(page.getByText('实时', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox')).toHaveValue('1');
  expect(errors).toEqual([]);
});

test('mobile layout keeps essential controls reachable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await expect(
    page.getByRole('navigation', { name: '天体选择' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '回到现在' })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test('surface previews reuse the canvas while switching detailed bodies', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByText('正在加载表面细节…')).not.toBeVisible();
  await expect(page.locator('.planet-preview canvas')).toBeVisible();
  for (const name of [/08.*土星/, /05.*月亮/, /01.*太阳/, /04.*地球/]) {
    await page.getByRole('button', { name }).click();
    await expect(
      page.getByText('表面贴图预览 · 非实时影像', { exact: true }),
    ).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(2);
  }
  expect(errors).toEqual([]);
});

test('failed texture keeps the scene usable and can be retried', async ({
  page,
}) => {
  await page.route('**/textures/earth.webp', (route) =>
    route.fulfill({ status: 503, body: 'unavailable' }),
  );
  await page.goto('/');
  const retry = page.getByRole('button', { name: '贴图加载失败，点击重试' });
  await expect(retry).toBeVisible();
  await expect(page.locator('.scene-container canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: '回到现在' })).toBeVisible();
  await page.unroute('**/textures/earth.webp');
  await retry.click();
  await expect(
    page.getByText('表面贴图预览 · 非实时影像', { exact: true }),
  ).toBeVisible();
  await expect(retry).not.toBeVisible();
});

test('focus, follow, pan and return to overview form a camera exploration loop', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: '聚焦天体', exact: true }).click();
  await expect(page.getByText('已聚焦 · 地球', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '跟随天体', exact: true }).click();
  await expect(
    page.getByText('正在跟随 · 地球', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '返回总览', exact: true }).click();
  await expect(page.locator('.camera-status')).toHaveCount(0);
  await page.getByRole('button', { name: /08.*土星/ }).click();
  await page.getByRole('button', { name: '跟随天体', exact: true }).click();
  await expect(
    page.getByText('正在跟随 · 土星', { exact: true }),
  ).toBeVisible();
  const canvas = page.locator('.scene-container canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Scene canvas has no bounds');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, {
    steps: 10,
  });
  await page.mouse.up({ button: 'right' });
  await expect(page.locator('.camera-status')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('meteor effects can be switched off and triggered on demand', async ({
  page,
}) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: '流星特效', exact: true });
  await expect(page.locator('.meteor-layer')).toHaveCount(1);
  await toggle.click();
  await expect(page.locator('.meteor-layer')).toHaveCount(0);
  await page.getByRole('button', { name: '划过一颗流星', exact: true }).click();
  await expect(page.locator('.meteor-burst')).toHaveCount(1);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});

test('reduced motion disables decorative meteors', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: '流星特效', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: '划过一颗流星', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.meteor-layer')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(
    page.getByRole('button', { name: '流星特效', exact: true }),
  ).toBeEnabled();
  await expect(page.locator('.meteor-layer')).toHaveCount(1);
});

test('operation guide enters and restores keyboard focus without closing the selected body', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: '操作指南', exact: true });
  const guide = page.getByRole('region', { name: '操作指南', exact: true });
  const close = guide.getByRole('button', { name: '关闭操作指南' });
  const earth = page.getByRole('heading', { name: '地球', exact: true });

  await expect(earth).toBeVisible();
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(guide).toBeVisible();
  await expect(close).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');
  await expect(guide).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(earth).toBeVisible();

  await page.keyboard.press('Space');
  await expect(close).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(guide).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(earth).toBeVisible();
});

test('directory spotlight remains local and follows reduced-motion preferences', async ({
  page,
}) => {
  await page.goto('/');
  const list = page.locator('.spotlight-card');
  const earth = page.getByRole('button', { name: /04.*地球/ });
  await earth.hover();
  await expect(list).toHaveCSS('--spotlight-opacity', '1');
  await page.getByRole('button', { name: '操作指南' }).hover();
  await expect(list).toHaveCSS('--spotlight-opacity', '0');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(list).toHaveCSS('isolation', 'isolate');
  expect(
    await list.evaluate(
      (element) => getComputedStyle(element, '::before').display,
    ),
  ).toBe('none');
});

test('real sky catalog separates asterisms, stars and galaxies, and keeps the solar controls', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await page
    .getByRole('button', { name: '查看当前目标详情', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '北斗七星', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.sky-members button')).toHaveCount(7);
  await page
    .locator('.sky-members')
    .getByRole('button', { name: /天枢/ })
    .click();
  await expect(
    page.getByRole('heading', { name: '天枢', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '目标目录', exact: true }).click();
  await page.getByRole('button', { name: '星系', exact: true }).click();
  await page.getByRole('textbox', { name: '搜索星空目标' }).fill('M31');
  await page.getByRole('button', { name: /仙女座星系/ }).click();
  await expect(
    page.getByRole('heading', { name: '仙女座星系', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('2.5 百万光年', { exact: true })).toBeVisible();
  await expect(page.getByText('178 × 63 角分', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'M33 三角座星系', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '三角座星系', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '目标目录', exact: true }).click();
  await expect(page.getByRole('textbox', { name: '搜索星空目标' })).toHaveValue(
    'M31',
  );
  await page.getByRole('button', { name: /仙女座星系/ }).click();
  await page.getByRole('button', { name: /武汉参考点/ }).click();
  await page.getByLabel('纬度（北为正）').fill('-90');
  await page.getByLabel('经度（东为正）').fill('0');
  await page.getByRole('button', { name: '应用坐标' }).click();
  await expect(page.getByTestId('horizon-status')).toContainText('地平线下方');
  await page.getByRole('button', { name: '在星图定位' }).click();
  await expect(page.getByRole('button', { name: '切换地平线' })).toBeVisible();
  await expect(page.locator('.sky-galaxy.selected')).toHaveCount(1);
  await expect(page.locator('.sky-map')).not.toHaveAttribute(
    'viewBox',
    '0 0 600 600',
  );
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(page.locator('.sky-map')).toHaveAttribute(
    'viewBox',
    '0 0 600 600',
  );
  await page.getByRole('button', { name: '星图时间进一小时' }).click();
  await page.getByRole('button', { name: '太阳系探索', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '地球', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('模拟暂停', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('real sky is usable on mobile with reduced motion and location controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(page.getByRole('img', { name: /仰视地平星图/ })).toBeVisible();
  await page.getByRole('button', { name: /搜索天体/ }).click();
  await page.getByRole('button', { name: '星群', exact: true }).click();
  await page.getByRole('textbox', { name: '搜索星空目标' }).fill('猎户');
  await page.getByRole('button', { name: /猎户座/ }).click();
  await expect(
    page.getByRole('heading', { name: '猎户座', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '操作指南', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '关闭操作指南' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: '操作指南', exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test('device observation position is only requested by the location button', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -33.86, longitude: 151.21 });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(page.getByRole('button', { name: /武汉参考点/ })).toBeVisible();
  await page.getByRole('button', { name: '使用设备定位' }).click();
  await expect(
    page.getByRole('button', { name: /设备定位.*33.86/ }),
  ).toBeVisible();
});

test('sky workspace fits desktop and has explicit directory, focus, and time navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  const map = page.locator('.sky-map');
  await expect(map).toBeVisible();
  const bounds = await map.boundingBox();
  expect(bounds!.height).toBeGreaterThan(260);
  const panel = await page.locator('.sky-map-panel').boundingBox();
  expect(panel).toEqual({ x: 0, y: 0, width: 1280, height: 800 });
  await page.getByRole('button', { name: '聚焦目标', exact: true }).click();
  await expect(map).not.toHaveAttribute('viewBox', '0 0 600 600');
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(map).toHaveAttribute('viewBox', '0 0 600 600');
  await page.getByRole('button', { name: '显示设置', exact: true }).click();
  await page.getByRole('button', { name: '星座连线', exact: true }).click();
  await expect(page.locator('.sky-constellation')).toHaveCount(0);
  await page.getByRole('button', { name: '星图时间进一小时' }).click();
  await expect(page.getByTestId('sky-time-mode')).toHaveText('模拟暂停');
  await page.getByRole('button', { name: '星图回到当前时间' }).click();
  await expect(page.getByTestId('sky-time-mode')).toHaveText('实时');
  await page.getByText('日期与倍率', { exact: true }).click();
  await expect(page.getByRole('combobox')).toBeVisible();
});

test('sky chart freely zooms by wheel, buttons and keyboard and pans without selecting a star', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  const map = page.locator('.sky-map');
  await expect(map).toBeVisible();
  const read = async () =>
    (await map.getAttribute('viewBox'))!.split(' ').map(Number);
  const original = await read();
  expect(original).toEqual([0, 0, 600, 600]);
  const bounds = (await map.boundingBox())!;
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  await page.mouse.move(x + 45, y - 30);
  await page.mouse.wheel(0, -90);
  await expect.poll(async () => (await read())[2]).toBeLessThan(600);
  const wheelZoom = await read();
  const browserZoom = await page.evaluate(() => ({
    dpr: devicePixelRatio,
    scale: visualViewport?.scale,
  }));
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -40);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await read())[2]).toBeLessThan(wheelZoom[2]);
  expect(
    await page.evaluate(() => ({
      dpr: devicePixelRatio,
      scale: visualViewport?.scale,
    })),
  ).toEqual(browserZoom);
  const trackpadZoom = await read();
  await page.getByRole('button', { name: '放大星图', exact: true }).click();
  await expect
    .poll(async () => (await read())[2])
    .toBeLessThan(trackpadZoom[2]);
  const beforeDrag = await read();
  const summary = await page
    .locator('.sky-selected-summary strong')
    .innerText();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 30, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await read())[0]).toBeLessThan(beforeDrag[0]);
  await expect(page.locator('.sky-selected-summary strong')).toHaveText(
    summary,
  );
  const panned = await read();
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await read())[0]).toBeGreaterThan(panned[0]);
  await page.keyboard.press('Equal');
  await expect.poll(async () => (await read())[2]).toBeLessThan(panned[2]);
  await page.keyboard.press('Home');
  await expect(map).toHaveAttribute('viewBox', '0 0 600 600');
  await expect(
    page.getByRole('button', { name: '缩小星图', exact: true }),
  ).toBeDisabled();
});

test('zoomed sky markers remain clickable with the same viewport and full overview still works', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await page.getByRole('button', { name: /搜索天体/ }).click();
  await page.getByRole('button', { name: '星系', exact: true }).click();
  await page.getByRole('textbox', { name: '搜索星空目标' }).fill('M31');
  await page.getByRole('button', { name: /仙女座星系/ }).click();
  await page.getByRole('button', { name: '查看全天', exact: true }).click();
  await page.getByRole('button', { name: '在星图定位', exact: true }).click();
  const map = page.locator('.sky-map');
  await expect(map).not.toHaveAttribute('viewBox', '0 0 600 600');
  await page.getByRole('button', { name: '放大星图', exact: true }).click();
  const before = await map.getAttribute('viewBox');
  const marker = page.locator('.sky-galaxy').filter({ hasText: '三角座星系' });
  await expect(marker).toBeVisible();
  const markerCenter = await marker.locator('ellipse').boundingBox();
  expect(markerCenter).not.toBeNull();
  await page.mouse.click(
    markerCenter!.x + markerCenter!.width / 2,
    markerCenter!.y + markerCenter!.height / 2,
  );
  await expect(
    page.getByRole('heading', { name: '三角座星系', exact: true }),
  ).toBeVisible();
  await expect(map).toHaveAttribute('viewBox', before!);
  await page.getByRole('button', { name: '适配星图总览', exact: true }).click();
  await expect(map).toHaveAttribute('viewBox', '0 0 600 600');
});

test('fullscreen sky does not scroll the page; drawer scroll does not zoom chart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  const map = page.locator('.sky-map');
  await expect(map).toBeVisible();
  const b = (await map.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.wheel(0, 220);
  await expect(map).toHaveAttribute('viewBox', '0 0 600 600');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('button', { name: '放大星图', exact: true }).click();
  const view = await map.getAttribute('viewBox');
  await page.getByRole('button', { name: /搜索天体/ }).click();
  const results = page.locator('.sky-results');
  const r = (await results.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => results.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await expect(map).toHaveAttribute('viewBox', view!);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
test('mobile Chromium touch pinch and drag zoom the map without page scroll', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).tap();
  await page.getByRole('button', { name: '星图总览', exact: true }).tap();
  const map = page.locator('.sky-map');
  await expect(map).toBeVisible();
  const b = (await map.boundingBox())!;
  const x = Math.round(b.x + b.width / 2),
    y = Math.round(b.y + b.height / 2);
  const client = await context.newCDPSession(page);
  const dispatch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number; id: number }[],
  ) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const read = async () =>
    (await map.getAttribute('viewBox'))!.split(' ').map(Number);
  const beforeY = await page.evaluate(() => scrollY);
  await dispatch('touchStart', [
    { x: x - 40, y, id: 1 },
    { x: x + 40, y, id: 2 },
  ]);
  for (let i = 1; i <= 6; i++)
    await dispatch('touchMove', [
      { x: x - 40 - i * 9, y, id: 1 },
      { x: x + 40 + i * 9, y, id: 2 },
    ]);
  await dispatch('touchEnd', []);
  await expect.poll(async () => (await read())[2]).toBeLessThan(500);
  const pinched = await read();
  await dispatch('touchStart', [{ x, y, id: 3 }]);
  for (let i = 1; i <= 5; i++)
    await dispatch('touchMove', [{ x: x + 10 * i, y: y + 4 * i, id: 3 }]);
  await dispatch('touchEnd', []);
  await expect.poll(async () => (await read())[0]).toBeLessThan(pinched[0]);
  expect(await page.evaluate(() => scrollY)).toBe(beforeY);
  await page.getByRole('button', { name: '适配星图总览', exact: true }).tap();
  await expect(map).toHaveAttribute('viewBox', '0 0 600 600');
  await context.close();
});

test('observatory discovery uses credited local reference image and immersive view preserves interaction', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(page.locator('.sky-side')).toBeHidden();
  await page.getByRole('button', { name: /搜索天体/ }).click();
  const feature = page.locator('.sky-reference-image.featured');
  await expect(
    feature.getByText('参考观测图 · 非模拟所见', { exact: true }),
  ).toBeVisible();
  await expect(
    feature.getByRole('link', { name: 'CC BY 4.0' }),
  ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  expect(
    await feature
      .locator('img')
      .evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
  ).toBe(true);
  const initialMap = (await page.locator('.sky-map').boundingBox())!;
  await page.getByRole('button', { name: '关闭星空面板' }).click();
  await expect(page.locator('.sky-side')).toBeHidden();
  expect(await page.locator('.sky-map').boundingBox()).toEqual(initialMap);
  await page.getByRole('button', { name: '放大星图' }).click();
  const zoom = await page.locator('.sky-map').getAttribute('viewBox');
  await page.getByRole('button', { name: /搜索天体/ }).click();
  await expect(page.locator('.sky-side')).toBeVisible();
  await expect(page.locator('.sky-map')).toHaveAttribute('viewBox', zoom!);
  await feature.getByRole('button').click();
  await expect(
    page.getByRole('heading', { name: '涡状星系', exact: true }),
  ).toBeVisible();
  const photo = page.locator('.sky-details .sky-reference-image');
  await expect(
    photo.getByText('参考观测图 · 非模拟所见', { exact: true }),
  ).toBeVisible();
  await expect(photo.locator('img')).toHaveAttribute(
    'src',
    /sky-images\/M51.webp$/,
  );
  await page.getByRole('button', { name: '在星图定位', exact: true }).click();
  await expect(page.locator('.sky-galaxy.selected')).toHaveCount(1);
  await expect
    .poll(() => page.locator('.sky-starfield .sky-faint-stars').count())
    .toBeGreaterThan(0);
  const animation = await page
    .locator('.sky-map')
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe('none');
});

test('default panoramic sky renders a rectangular canvas and rotates, zooms, resets', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  const canvas = page.locator('.sky-panorama canvas');
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  expect(box.width).toBeGreaterThan(300);
  expect(box.height).toBeGreaterThan(250);
  await canvas.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.sky-panorama-hud')).toContainText('355°');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.sky-panorama-hud')).toContainText('53°');
  await page.getByRole('button', { name: '放大全景' }).click();
  await expect(page.getByLabel('垂直视角')).not.toHaveText('68°');
  await canvas.focus();
  await page.keyboard.press('Home');
  await expect(page.getByLabel('垂直视角')).toHaveText('68°');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -200);
  await expect(page.getByLabel('垂直视角')).not.toHaveText('68°');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(page.locator('.sky-panorama-hud')).not.toContainText('0° 方位');
  await expect(page.locator('.sky-side')).toBeHidden();
  const dimensions = page.viewportSize()!;
  expect(box).toEqual({
    x: 0,
    y: 0,
    width: dimensions.width,
    height: dimensions.height,
  });
  await page.getByRole('button', { name: /搜索天体/ }).click();
  await expect(page.locator('.sky-side')).toBeVisible();
  expect(await canvas.boundingBox()).toEqual(box);
  await page.keyboard.press('Escape');
  await expect(page.locator('.sky-side')).toBeHidden();
  await page.getByRole('button', { name: '星图总览', exact: true }).click();
  await expect(page.locator('.sky-map')).toBeVisible();
});

test('panorama locates Polaris and a canvas click selects the real target', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '真实星空', exact: true }).click();
  await page.getByRole('button', { name: /搜索天体/ }).click();
  const search = page.getByRole('textbox', { name: '搜索星空目标' });
  await search.fill('Polaris');
  await page.getByRole('button', { name: /北极星/ }).click();
  await page.getByRole('button', { name: '在星图定位' }).click();
  const canvas = page.locator('.sky-panorama canvas');
  await expect(page.getByLabel('垂直视角')).toHaveText('40°');
  await page.getByRole('button', { name: /搜索天体/ }).click();
  await search.fill('M31');
  await page.getByRole('button', { name: /仙女座星系/ }).click();
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(
    page.getByRole('heading', { name: '北极星', exact: true }),
  ).toBeVisible();
});
