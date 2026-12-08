// 내 정보(ME), 공통 금액(COM), 테스트 API(TST)
import { test, expect, loginPage, won } from './support/shop';

test('TC-ME-001 보유 포인트·쿠폰 목록과 상태', async ({ page, ui, t }) => {
  await t.clock('2026-12-10T10:00:00+09:00');
  const extra = await t.coupon('normal@minishop.test', 'fixed', '2026-12-09');
  await loginPage(page, 'normal');
  const me = await ui.me();
  expect(me.points).toBe(5000);
  const label = (id: number) => me.coupons.find((c: any) => c.id === id)?.statusLabel;
  expect([label(1), label(2), label(extra)]).toEqual(['사용 가능', '사용 가능', '기간 만료']);
  await page.goto('/#/me');
  await expect(page.locator('#my-points')).toHaveText('5,000P');
  const rows = page.locator('#app table tbody tr');
  await expect(rows).toHaveCount(me.coupons.length);
  const shown = await rows.evaluateAll(trs => trs.map(tr => (tr.textContent ?? '')));
  me.coupons.forEach((c: any, i: number) => {
    expect(shown[i], `쿠폰 ${c.id} 이름`).toContain(c.name);
    expect(shown[i], `쿠폰 ${c.id} 상태`).toContain(c.statusLabel);
    expect(shown[i], `쿠폰 ${c.id} 만료`).toContain(c.expiresOn.slice(0, 10));
  });
});

test('TC-ME-002 지난 날짜로 지급한 쿠폰은 바로 기간 만료', async ({ as, t }) => {
  const x = await t.rawCoupon({ email: 'new@minishop.test', type: 'fixed', expiresOn: '2026-01-01' });
  expect(x.status).toBe(200);
  expect(x.body.coupon.expired).toBe(true);
  const n = await as('new');
  expect((await n.me()).coupons.find((c: any) => c.id === x.body.coupon.id)?.statusLabel).toBe('기간 만료');
});

test('TC-COM-001 결제 금액 공식 조합', async ({ as, t }) => {
  const cases: [string, 'new' | 'normal' | 'rich', [number, number][], number | null, string, number][] = [
    ['(a)', 'new', [[1, 1]], null, '', 15000],
    ['(b)', 'normal', [[11, 1]], 2, '', 45000],
    ['(c)', 'rich', [[17, 1], [12, 1]], null, '22000', 22000],
    ['(d)', 'normal', [[6, 4]], 1, '', 20000],
  ];
  for (const [name, acc, items, cid, pts, total] of cases) {
    await t.reset();
    const n = await as(acc);
    await n.fill(items);
    const co = await n.openCheckout();
    const q = (await n.quote(co.token, cid, pts)).body;
    expect(q.total, `${name} quote`).toBe(total);
    expect(q.subtotal - q.couponDiscount - q.pointsUsed + q.shippingFee, `${name} 공식`).toBe(q.total);
    const o = await n.order(co.token, cid, pts);
    expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
    expect(o.body.order.total, `${name} 주문`).toBe(total);
  }
});

test('TC-COM-002 화면 금액 = API 금액', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4], [15, 1]]);
  // 장바구니
  const cart = await ui.cart();
  await page.goto('/#/cart');
  await expect(page.locator('#subtotal'), '장바구니 합계').toHaveText(won(cart.subtotal));
  // 주문서(정액 선택)
  await page.goto('/#/checkout');
  const quoteResp = page.waitForResponse(r => r.url().includes('/api/checkout/quote'));
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  const q = await (await quoteResp).json();
  await expect(page.locator('#amt-coupon'), '주문서 할인').toHaveText(`-${won(q.couponDiscount)}`);
  for (const [sel, v] of [['#amt-subtotal', won(q.subtotal)], ['#amt-shipping', won(q.shippingFee)], ['#amt-total', won(q.total)], ['#amt-earn', `${q.earnPoints}P`]] as const)
    await expect(page.locator(sel), `주문서 ${sel}`).toHaveText(v);
  // 완료
  const orderResp = page.waitForResponse(r => r.url().endsWith('/api/orders') && r.request().method() === 'POST');
  await page.locator('#order-btn').click();
  const o = (await (await orderResp).json()).order;
  await expect(page).toHaveURL(/#\/complete\//);
  await expect(page.locator('#order-total'), '완료 결제 금액').toContainText(won(o.total));
  await expect(page.locator('#order-earn'), '완료 적립').toContainText(String(o.earnPoints));
  // 주문 목록
  const list = (await ui.orders()).find(x => x.orderNo === o.orderNo);
  await page.goto('/#/orders');
  await expect(page.locator(`tr[data-order-no="${o.orderNo}"] td`).nth(3), '목록 금액').toHaveText(won(list.total));
  // 주문 상세
  const d = (await ui.orderDetail(o.orderNo)).body;
  const det = d.order ?? d;
  await page.goto(`/#/orders/${o.orderNo}`);
  const amounts = page.locator('table.amounts');
  for (const [label, v] of [['상품 합계', won(det.subtotal)], ['쿠폰 할인', won(det.couponDiscount)], ['배송비', won(det.shippingFee)], ['결제 금액', won(det.total)]] as const)
    await expect(amounts.locator('tr', { hasText: label }), `상세 ${label}`).toContainText(v);
});

test('TC-TST-001 reset이 데이터·시계를 초기화', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  await n.buyOk([[1, 2]], { couponId: 1 });
  await n.fill([[6, 3]]);
  await t.points('normal@minishop.test', 777);
  await t.stock(2, 3);
  await t.price(1, 12345);
  await t.reset();
  expect((await n.product(1)).body.price, 'id1 가격').toBe(12000);
  expect((await n.product(1)).body.stock, 'id1 재고').toBe(50);
  expect((await n.product(2)).body.stock, 'id2 재고').toBe(20);
  const me = await n.me(); // 로그인 세션 유지
  expect(me.points, '포인트').toBe(5000);
  expect(me.coupons.map((c: any) => c.id).sort(), '쿠폰').toEqual([1, 2]);
  expect((await n.cart()).items, '장바구니').toEqual([]);
  expect(await n.orders(), '주문 0건').toEqual([]);
  const o = await n.buyOk([[1, 1]]);
  expect(o.orderNo, '새 주문 번호 -0001').toMatch(/-0001$/);
  expect(o.orderNo, '시계 고정 해제(2026-12-14 아님)').not.toContain('20261214');
});

test('TC-TST-002 시계 고정 중 시간이 흐르지 않고 null로 해제', async ({ as, t }) => {
  await t.clock('2026-12-14T10:00:00+09:00');
  await new Promise(r => setTimeout(r, 3000));
  const n = await as('normal');
  const o = await n.buyOk([[1, 1]]);
  expect(o.orderedAt).toBe('2026-12-14 10:00:00');
  expect(o.orderNo).toBe('ORD-20261214-0001');
  const c = await t.clock(null);
  expect(c.fixed).toBe(false);
  expect(Math.abs(new Date(c.now).getTime() - Date.now()), '실제 시각(1분 이내)').toBeLessThan(60_000);
});

test('TC-TST-003 시간대 없는 시각은 거절', async ({ t }) => {
  expect((await t.rawClock({ now: '2026-12-14T10:00:00' })).status).toBe(400);
});

test('TC-TST-005 /test/price 입력 범위', async ({ t }) => {
  const cases: [unknown, unknown, number][] = [
    [15, 0, 400], [15, 1, 200], [15, 1000000, 200], [15, 1000001, 400], [15, 1.5, 400], [15, '1000', 400], [99, 1000, 404]];
  for (const [productId, price, want] of cases)
    expect((await t.rawPrice({ productId, price })).status, `${productId}/${JSON.stringify(price)}`).toBe(want);
});
