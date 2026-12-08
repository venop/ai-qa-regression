import { test, expect, loginPage } from './support/shop';

const rowsOf = (page: import('@playwright/test').Page) => page.locator('tr[data-order-no]');
const rowCells = (page: import('@playwright/test').Page) => rowsOf(page).evaluateAll(trs => trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => (td.textContent ?? '').trim())));

test('TC-HIS-001 주문 목록 최신순·표시 항목', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  const made: { no: string; total: number }[] = [];
  for (const [now, pid] of [['2026-12-14T10:00:00+09:00', 1], ['2026-12-15T10:00:00+09:00', 6], ['2026-12-16T10:00:00+09:00', 13]] as const) {
    await t.clock(now);
    const o = await ui.buyOk([[pid, 1]]);
    made.push({ no: o.orderNo, total: o.total });
  }
  await page.goto('/#/orders');
  await expect(rowsOf(page)).toHaveCount(3);
  const cells = await rowCells(page);
  expect(cells.map(c => c[1]), '주문일 순서').toEqual(['2026-12-16', '2026-12-15', '2026-12-14']);
  const want = [[made[2], '머그컵'], [made[1], 'Wool Socks'], [made[0], '베이직 반팔 티셔츠']] as const;
  want.forEach(([m, name], i) => {
    expect(cells[i][0], `행 ${i} 번호`).toBe(m.no);
    expect(cells[i][2], `행 ${i} 대표 상품`).toBe(name);
    expect(cells[i][3], `행 ${i} 금액`).toBe(`${m.total.toLocaleString('en-US')}원`);
    expect(cells[i][4], `행 ${i} 상태`).toBe('결제 완료');
  });
});

test('TC-HIS-002 대표 상품·외 N건 경계 0/1/2', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  const a = await ui.buyOk([[13, 3]]);
  const b = await ui.buyOk([[13, 1], [1, 1]]);
  const c = await ui.buyOk([[13, 1], [1, 1], [6, 1]]);
  await page.goto('/#/orders');
  await expect(rowsOf(page)).toHaveCount(3);
  for (const [o, name] of [[a, '머그컵'], [b, '머그컵 외 1건'], [c, '머그컵 외 2건']] as const) {
    const cell = page.locator(`tr[data-order-no="${o.orderNo}"] td`).nth(2);
    await expect(cell).toHaveText(name);
  }
});

test('TC-HIS-003 먼저 담은 상품을 지웠다가 다시 담은 경우 대표 상품', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  await ui.clearCart();
  await ui.add(13, 1);
  await ui.add(1, 1);
  await ui.remove(13);
  await ui.add(13, 1);
  const co = await ui.openCheckout();
  const o = await ui.order(co.token);
  expect(o.status).toBe(201);
  await page.goto('/#/orders');
  await expect(page.locator(`tr[data-order-no="${o.body.order.orderNo}"] td`).nth(2)).toHaveText('베이직 반팔 티셔츠 외 1건');
});

test('TC-HIS-004 같은 시각 주문은 나중 것이 위', async ({ as, t }) => {
  await t.clock('2026-12-14T10:00:00+09:00');
  const n = await as('normal');
  await n.buyOk([[1, 1]]);
  await n.buyOk([[1, 1]]);
  expect((await n.orders()).map(o => o.orderNo)).toEqual(['ORD-20261214-0002', 'ORD-20261214-0001']);
});

test('TC-HIS-005 주문 상세는 주문 당시 값을 유지', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await n.buyOk([[1, 2]], { couponId: 1 });
  const pick = (d: any) => ({
    items: d.items.map((i: any) => ({ productId: i.productId, price: i.price, qty: i.qty, lineTotal: i.lineTotal })),
    subtotal: d.subtotal, couponDiscount: d.couponDiscount, pointsUsed: d.pointsUsed, shippingFee: d.shippingFee, total: d.total, earnPoints: d.earnPoints,
  });
  const get = async () => { const x = await n.orderDetail(o.orderNo); expect(x.status).toBe(200); return x.body.order ?? x.body; };
  const before = pick(await get());
  expect(before).toEqual({ items: [{ productId: 1, price: 12000, qty: 2, lineTotal: 24000 }], subtotal: 24000, couponDiscount: 3000, pointsUsed: 0, shippingFee: 3000, total: 24000, earnPoints: 210 });
  await t.stock(1, 0);
  await t.price(1, 1);
  await t.clock('2026-12-21T10:00:00+09:00');
  const after = await get();
  expect(after.statusLabel).toBe('구매 확정');
  expect(pick(after)).toEqual(before);
});

test('TC-HIS-006 주문일 형식과 KST 표시', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await t.clock('2026-12-14T15:30:00Z');
  const o = await ui.buyOk([[1, 1]]);
  await page.goto('/#/orders');
  await expect(page.locator(`tr[data-order-no="${o.orderNo}"] td`).nth(1)).toHaveText('2026-12-15');
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#app')).toContainText('2026-12-15 00:30:00');
});

test('TC-HIS-007 다른 계정의 주문 조회', async ({ page, as }) => {
  const r = await as('rich');
  const o = await r.buyOk([[1, 1]]);
  const n = await as('normal');
  const x = await n.orderDetail(o.orderNo);
  expect(x.status).toBe(404);
  expect(x.body.error).toBe('주문을 찾을 수 없습니다');
  expect((await n.orders()).map(i => i.orderNo)).not.toContain(o.orderNo);
  await loginPage(page, 'normal');
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#app')).toContainText('주문을 찾을 수 없습니다');
});

test('TC-HIS-008 세 가지 상태가 목록에 표시', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const A = await ui.buyOk([[1, 1]]);
  const B = await ui.buyOk([[1, 1]]);
  expect((await ui.cancel(B.orderNo)).status).toBe(200);
  await t.clock('2026-12-21T10:00:00+09:00');
  const C = await ui.buyOk([[1, 1]]);
  await page.goto('/#/orders');
  for (const [o, label] of [[A, '구매 확정'], [B, '취소됨'], [C, '결제 완료']] as const)
    await expect(page.locator(`tr[data-order-no="${o.orderNo}"] td`).nth(4), o.orderNo).toHaveText(label);
});
