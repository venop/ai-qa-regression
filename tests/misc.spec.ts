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
  // TC 기대 결과의 항목별 값: 상품 합계 − 쿠폰 할인 − 포인트 + 배송비 = 결제(검토 3-2 R1-01)
  type Amt = { subtotal: number; couponDiscount: number; pointsUsed: number; shippingFee: number; total: number };
  const amt = (subtotal: number, couponDiscount: number, pointsUsed: number, shippingFee: number, total: number): Amt => ({ subtotal, couponDiscount, pointsUsed, shippingFee, total });
  const cases: [string, 'new' | 'normal' | 'rich', [number, number][], number | null, string, Amt][] = [
    ['(a)', 'new', [[1, 1]], null, '', amt(12000, 0, 0, 3000, 15000)],
    ['(b)', 'normal', [[11, 1]], 2, '', amt(50000, 5000, 0, 0, 45000)],
    ['(c)', 'rich', [[17, 1], [12, 1]], null, '22000', amt(44000, 0, 22000, 0, 22000)],
    ['(d)', 'normal', [[6, 4]], 1, '', amt(20000, 3000, 0, 3000, 20000)],
  ];
  const pick = (x: any): Amt => ({ subtotal: x.subtotal, couponDiscount: x.couponDiscount, pointsUsed: x.pointsUsed, shippingFee: x.shippingFee, total: x.total });
  for (const [name, acc, items, cid, pts, want] of cases) {
    await t.reset();
    const n = await as(acc);
    await n.fill(items);
    const co = await n.openCheckout();
    const q = (await n.quote(co.token, cid, pts)).body;
    expect(pick(q), `${name} quote 항목`).toEqual(want);
    const o = await n.order(co.token, cid, pts);
    expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
    expect(pick(o.body.order), `${name} 주문 항목`).toEqual(want);
  }
});

test('TC-COM-002 화면 금액 = API 금액', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4], [15, 1]]);
  // 모든 금액 항목을 정확히 일치로 비교한다(검토 3-2 R1-02). 표시 형식은 tc/README.md "화면 표시 형식"
  // 장바구니: 행별 가격·금액과 상품 합계
  const cart = await ui.cart();
  await page.goto('/#/cart');
  await expect(page.locator('tr[data-product-id]'), '장바구니 행 수').toHaveCount(cart.items.length);
  for (const it of cart.items) {
    const cells = page.locator(`tr[data-product-id="${it.productId}"] td.num`);
    await expect(cells.nth(0), `장바구니 id${it.productId} 가격`).toHaveText(won(it.price));
    await expect(cells.nth(1), `장바구니 id${it.productId} 금액`).toHaveText(won(it.lineTotal));
  }
  await expect(page.locator('#subtotal'), '장바구니 합계').toHaveText(won(cart.subtotal));
  // 주문서(정액 선택): 6개 항목
  await page.goto('/#/checkout');
  const quoteResp = page.waitForResponse(r => r.url().includes('/api/checkout/quote'));
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  const q = await (await quoteResp).json();
  for (const [sel, v] of [['#amt-subtotal', won(q.subtotal)], ['#amt-coupon', `-${won(q.couponDiscount)}`], ['#amt-points', `-${won(q.pointsUsed)}`], ['#amt-shipping', won(q.shippingFee)], ['#amt-total', won(q.total)], ['#amt-earn', `${q.earnPoints}P`]] as const)
    await expect(page.locator(sel), `주문서 ${sel}`).toHaveText(v);
  // 완료: 화면의 금액 항목은 결제 금액·적립 예정 포인트 두 개
  const orderResp = page.waitForResponse(r => r.url().endsWith('/api/orders') && r.request().method() === 'POST');
  await page.locator('#order-btn').click();
  const o = (await (await orderResp).json()).order;
  await expect(page).toHaveURL(/#\/complete\//);
  await expect(page.locator('#order-total'), '완료 결제 금액').toHaveText(won(o.total));
  await expect(page.locator('#order-earn'), '완료 적립').toHaveText(`${o.earnPoints}P`);
  const doneAmounts = await page.locator('#app').evaluate(el => (el.textContent ?? '').match(/[\d,]+(원|P)/g) ?? []);
  expect(doneAmounts, '완료 화면 금액 표시는 두 개뿐').toEqual([won(o.total), `${o.earnPoints}P`]);
  // 주문 목록
  const list = (await ui.orders()).find(x => x.orderNo === o.orderNo);
  await page.goto('/#/orders');
  await expect(page.locator(`tr[data-order-no="${o.orderNo}"] td`).nth(3), '목록 금액').toHaveText(won(list.total));
  // 주문 상세: 상품별 가격·수량·금액과 금액표 6행
  const d = (await ui.orderDetail(o.orderNo)).body;
  const det = d.order ?? d;
  await page.goto(`/#/orders/${o.orderNo}`);
  const amounts = page.locator('table.amounts');
  const want: [string, string][] = [['상품 합계', won(det.subtotal)], ['쿠폰 할인', `-${won(det.couponDiscount)}`], ['포인트 사용', `-${won(det.pointsUsed)}`], ['배송비', won(det.shippingFee)], ['결제 금액', won(det.total)], ['적립 예정 포인트', `${det.earnPoints}P`]];
  await expect(amounts.locator('tr'), '상세 금액표 행 수').toHaveCount(want.length);
  for (const [i, [label, v]] of want.entries()) {
    const row = amounts.locator('tr').nth(i);
    await expect(row.locator('td').nth(0), `상세 ${i + 1}행 항목명`).toContainText(label);
    await expect(row.locator('td').nth(1), `상세 ${label}`).toHaveText(v);
  }
  const itemRows = page.locator('#app table:not(.amounts) tbody tr');
  await expect(itemRows, '상세 상품 행 수').toHaveCount(det.items.length);
  for (const [i, it] of (det.items as any[]).entries()) {
    const cells = itemRows.nth(i).locator('td.num');
    await expect(cells.nth(0), `상세 상품 ${i + 1} 가격`).toHaveText(won(it.price));
    await expect(cells.nth(1), `상세 상품 ${i + 1} 수량`).toHaveText(String(it.qty));
    await expect(cells.nth(2), `상세 상품 ${i + 1} 금액`).toHaveText(won(it.lineTotal));
  }
});

test('TC-TST-001 reset이 데이터·시계를 초기화', async ({ as, t }) => {
  const n = await as('normal');
  // 실제 날짜와 겹치지 않는 먼 날짜로 고정한다(검토 3-2 R1-09). 쿠폰은 지급 쿠폰(만료 2030-12-31)을 쓴다
  const FIXED = '2030-01-01T10:00:00+09:00';
  await t.clock(FIXED);
  const cid = await t.coupon('normal@minishop.test', 'fixed', '2030-12-31');
  await n.buyOk([[1, 2]], { couponId: cid });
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
  const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '');
  const before = kstDate();
  const o = await n.buyOk([[1, 1]]);
  const after = kstDate();
  expect(o.orderNo, '새 주문 번호 -0001').toMatch(/-0001$/);
  // 시계 고정 해제: 주문 번호 날짜가 실제 오늘(KST). 자정을 넘는 경우를 위해 전후 날짜 둘 다 허용
  expect([`ORD-${before}-0001`, `ORD-${after}-0001`], '시계 고정 해제(실제 오늘 KST)').toContain(o.orderNo);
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
