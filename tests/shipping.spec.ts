import { test, expect, loginPage } from './support/shop';

// 앞에 숫자·쉼표가 붙은 다른 금액(예: "1원"에 "10,001원")이 부분 일치로 통과하지 않게 경계를 둔다(6-1)
const notice = (n: string) => new RegExp(`(^|[^\\d,])${n}원 더 담으면 무료 배송`);
// v2 기대 결과(6-1): SHP-001~008은 모두 무료 배송 기준 40,000원(SPEC-SHP-01·02 v2)으로 기대 결과를 바꿨다.
// 이전 값은 docs/decision-log.md "v2 기대 결과 변경". 40,000 경계 자체는 tests/v2.spec.ts의 TC-SHP-009~011

test('TC-SHP-001 무료 배송 경계 29,000/30,000/31,000', async ({ as }) => {
  const n = await as('new');
  for (const [name, items, fee, total] of [['(a)', [[3, 1]], 3000, 32000], ['(b)', [[10, 2]], 3000, 33000], ['(c)', [[20, 1]], 3000, 34000]] as const) {
    await n.fill(items as any);
    const co = await n.openCheckout();
    expect({ fee: co.shippingFee, total: co.total }, name).toEqual({ fee, total });
  }
});

test('TC-SHP-002 기준은 할인 전 상품 합계(쿠폰)', async ({ as }) => {
  const n = await as('normal');
  await n.fill([[10, 2]]);
  const co = await n.openCheckout();
  const q = (await n.quote(co.token, 2)).body;
  expect({ d: q.couponDiscount, fee: q.shippingFee, total: q.total }, 'quote').toEqual({ d: 3000, fee: 3000, total: 30000 });
  const o = await n.order(co.token, 2);
  expect(o.status).toBe(201);
  expect({ d: o.body.order.couponDiscount, fee: o.body.order.shippingFee, total: o.body.order.total }, '주문').toEqual({ d: 3000, fee: 3000, total: 30000 });
});

test('TC-SHP-003 기준은 할인 전 상품 합계(포인트)', async ({ as }) => {
  const n = await as('rich');
  await n.fill([[10, 2]]);
  const co = await n.openCheckout();
  const q = (await n.quote(co.token, null, '1000')).body;
  expect({ fee: q.shippingFee, total: q.total }, 'quote').toEqual({ fee: 3000, total: 32000 });
  const o = await n.order(co.token, null, '1000');
  expect(o.status).toBe(201);
  expect({ fee: o.body.order.shippingFee, total: o.body.order.total }, '주문').toEqual({ fee: 3000, total: 32000 });
});

test('TC-SHP-004 무료 배송까지 남은 금액 안내 경계', async ({ page, ui }) => {
  await loginPage(page, 'new');
  for (const [name, items, text] of [['(a)', [[1, 1]], notice('28,000')], ['(b)', [[3, 1]], notice('11,000')], ['(c)', [[10, 2]], notice('10,000')]] as const) {
    await ui.fill(items as any);
    await page.goto('/#/products');
    await page.goto('/#/checkout');
    await expect(page.locator('#amt-total'), name).toBeVisible();
    await expect(page.locator('#app'), name).toContainText(text);
  }
});

test('TC-SHP-005 쿠폰을 써도 안내는 상품 합계 기준', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await ui.fill([[10, 2]]);
  await page.goto('/#/checkout');
  await page.locator('#coupon-list input[name=coupon][value="2"]').check();
  await expect(page.locator('#amt-coupon'), '(a)').toHaveText('-3,000원');
  await expect(page.locator('#app'), '(a)').toContainText(notice('10,000'));
  await t.reset();
  await ui.fill([[6, 4], [15, 1]]);
  await page.goto('/#/products');
  await page.goto('/#/checkout');
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  await expect(page.locator('#amt-coupon'), '(b)').toHaveText('-3,000원');
  await expect(page.locator('#app'), '(b)').toContainText(notice('19,000'));
});

test('TC-SHP-006 무료 배송 1원 경계 29,999/30,000/30,001', async ({ as, t }) => {
  const n = await as('new');
  for (const [price, fee, total, earn] of [[29999, 3000, 32999, 299], [30000, 3000, 33000, 300], [30001, 3000, 33001, 300]] as const) {
    await t.reset();
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const co = await n.openCheckout();
    expect({ fee: co.shippingFee, total: co.total, earn: co.earnPoints }, `${price} 주문서`).toEqual({ fee, total, earn });
    const o = await n.order(co.token);
    expect(o.status).toBe(201);
    expect({ fee: o.body.order.shippingFee, total: o.body.order.total, earn: o.body.order.earnPoints }, `${price} 주문`).toEqual({ fee, total, earn });
  }
});

test('TC-SHP-007 무료 배송 안내 1원 경계(쿠폰 적용 포함)', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await t.price(15, 29999);
  await ui.fill([[15, 1]]);
  await page.goto('/#/checkout');
  await expect(page.locator('#app'), '(a)').toContainText(notice('10,001'));
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  await expect(page.locator('#amt-coupon'), '(a) 정액').toHaveText('-3,000원');
  await expect(page.locator('#app'), '(a) 정액').toContainText(notice('10,001'));
  await expect(page.locator('#amt-shipping'), '(a) 정액').toHaveText('3,000원');
  for (const [price, rest] of [[30000, '10,000'], [30001, '9,999']] as const) {
    await t.reset();
    await t.price(15, price);
    await ui.fill([[15, 1]]);
    await page.goto('/#/products');
    await page.goto('/#/checkout');
    await expect(page.locator('#amt-total'), String(price)).toBeVisible();
    await expect(page.locator('#app'), String(price)).toContainText(notice(rest));
  }
});

test('TC-SHP-008 할인 뒤 금액이 기준선을 넘나들어도 배송비는 할인 전 상품 합계 기준', async ({ as, t }) => {
  const cases: [string, 'normal' | 'rich', number, number | null, string, Record<string, number>][] = [
    ['(a)', 'normal', 30000, 1, '', { d: 3000, fee: 3000, total: 30000 }],
    ['(b)', 'normal', 29999, 1, '', { d: 3000, fee: 3000, total: 29999 }],
    ['(c)', 'rich', 30000, null, '15000', { fee: 3000, total: 18000, earn: 150 }],
    ['(d)', 'rich', 29999, null, '1000', { fee: 3000, total: 31999, earn: 289 }],
  ];
  for (const [name, acc, price, cid, pts, want] of cases) {
    await t.reset();
    await t.price(15, price);
    const n = await as(acc);
    await n.fill([[15, 1]]);
    const co = await n.openCheckout();
    const pick = (x: any) => Object.fromEntries(Object.keys(want).map(k => [k, ({ d: x.couponDiscount, fee: x.shippingFee, total: x.total, earn: x.earnPoints } as any)[k]]));
    const qb = (await n.quote(co.token, cid, pts)).body;
    expect(pick(qb), `${name} quote`).toEqual(want);
    const o = await n.order(co.token, cid, pts);
    expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
    expect(pick(o.body.order), `${name} 주문`).toEqual(want);
  }
});
