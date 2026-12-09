import { test, expect, loginPage } from './support/shop';

const E_MIN = '쿠폰을 사용할 수 없습니다 (최소 주문 금액 미달)';
const E_EXP = '쿠폰을 사용할 수 없습니다 (기간 만료)';
const E_NOT = '쿠폰을 사용할 수 없습니다 (보유하지 않은 쿠폰)';
const cpn = (co: any, id: number) => co.coupons.find((c: any) => c.id === id);

/** 주문 금액 항목만 뽑기 */
const amt = (o: any) => ({ discount: o.couponDiscount, shipping: o.shippingFee, total: o.total, earn: o.earnPoints });

test('TC-CPN-001 정액 쿠폰 최소 주문 금액 경계 19,000/20,000/21,000', async ({ as, t }) => {
  const n = await as('normal');
  const a = await n.buy([[16, 1]], { couponId: 1 });
  expect(a.status, '(a) 19,000').toBeGreaterThanOrEqual(400);
  expect(a.body.error).toBe(E_MIN);
  await t.reset();
  const b = await n.buyOk([[6, 4]], { couponId: 1 });
  expect(amt(b), '(b) 20,000').toMatchObject({ discount: 3000, shipping: 3000, total: 20000 });
  await t.reset();
  const c = await n.buyOk([[6, 4], [15, 1]], { couponId: 1 });
  expect(amt(c), '(c) 21,000').toMatchObject({ discount: 3000, total: 21000 });
});

test('TC-CPN-002 최소 주문 금액에 배송비를 넣지 않음', async ({ as }) => {
  const n = await as('normal');
  for (const [name, items, id] of [['(a) 17,000+3,000 정액', [[6, 3], [15, 2]], 1], ['(b) 27,000+3,000 정률', [[7, 1], [12, 1]], 2]] as const) {
    await n.fill(items as any);
    const co = await n.openCheckout();
    expect(co.subtotal + co.shippingFee, name).toBe(id === 1 ? 20000 : 30000);
    expect(cpn(co, id).usable, name).toBe(false);
    expect(cpn(co, id).reason, name).toBe('최소 주문 금액 미달');
    const o = await n.order(co.token, id);
    expect(o.status, name).toBeGreaterThanOrEqual(400);
    expect(o.body.error, name).toBe(E_MIN);
  }
});

test('TC-CPN-003 정률 쿠폰 최소 주문 금액 경계 29,000/30,000/31,000', async ({ as, t }) => {
  const n = await as('normal');
  const a = await n.buy([[3, 1]], { couponId: 2 });
  expect(a.status, '(a) 29,000').toBeGreaterThanOrEqual(400);
  expect(a.body.error).toBe(E_MIN);
  await t.reset();
  // v2 기대 결과(6-1): 무료 배송 기준 40,000원이라 배송비 3,000
  expect(amt(await n.buyOk([[10, 2]], { couponId: 2 })), '(b) 30,000').toMatchObject({ discount: 3000, shipping: 3000, total: 30000 });
  await t.reset();
  expect(amt(await n.buyOk([[20, 1]], { couponId: 2 })), '(c) 31,000').toMatchObject({ discount: 3100, shipping: 3000, total: 30900 });
});

test('TC-CPN-004 정률 최대 할인 경계 49,000/50,000/51,000', async ({ as, t }) => {
  const n = await as('normal');
  const cases: [string, [number, number][], number, number][] = [
    ['(a) 49,000', [[2, 1], [15, 4]], 4900, 44100], ['(b) 50,000', [[11, 1]], 5000, 45000], ['(c) 51,000', [[11, 1], [15, 1]], 5000, 46000]];
  for (const [name, items, d, total] of cases) {
    await t.reset();
    expect(amt(await n.buyOk(items, { couponId: 2 })), name).toMatchObject({ discount: d, total });
  }
});

test('TC-CPN-005 주문서 쿠폰 목록: 못 쓰는 쿠폰은 흐리게·이유 표시', async ({ page, ui, t }) => {
  await t.clock('2026-12-10T10:00:00+09:00');
  const extra = await t.coupon('normal@minishop.test', 'fixed', '2026-12-09');
  await loginPage(page, 'normal');
  await ui.fill([[7, 1], [12, 1]]);
  await page.goto('/#/checkout');
  const lab = (id: number) => page.locator(`#coupon-list label[data-coupon-id="${id}"]`);
  await expect(lab(1)).not.toHaveClass(/\bdim\b/);
  await expect(lab(1).locator('input')).toBeEnabled();
  await expect(lab(2)).toHaveClass(/\bdim\b/);
  await expect(lab(2).locator('input')).toBeDisabled();
  await expect(lab(2)).toContainText('최소 주문 금액 미달');
  await expect(lab(extra)).toHaveClass(/\bdim\b/);
  await expect(lab(extra).locator('input')).toBeDisabled();
  await expect(lab(extra)).toContainText('기간 만료');
  await expect(page.locator('#coupon-list input[name=coupon][value=""]')).toHaveCount(1);
  await expect(page.locator('#coupon-list')).toContainText('사용 안 함');
  for (const [id, name, desc, min, exp] of [[1, '정액 쿠폰', '3,000원 할인', '20,000원', '2027-12-31'], [2, '정률 쿠폰', '10% 할인', '30,000원', '2027-12-31'], [extra, '정액 쿠폰', '3,000원 할인', '20,000원', '2026-12-09']] as const) {
    for (const s of [name, desc, min, exp]) await expect(lab(id), `쿠폰 ${id}: ${s}`).toContainText(s);
  }
});

test('TC-CPN-006 이유가 둘 다 해당하면 "기간 만료"', async ({ page, ui, t }) => {
  await t.clock('2026-12-10T10:00:00+09:00');
  const extra = await t.coupon('normal@minishop.test', 'rate', '2026-12-09');
  await loginPage(page, 'normal');
  await ui.fill([[7, 1], [12, 1]]);
  await page.goto('/#/checkout');
  const reason = page.locator(`#coupon-list label[data-coupon-id="${extra}"] .reason`);
  await expect(reason).toContainText('기간 만료');
  await expect(reason).not.toContainText('최소 주문 금액 미달');
});

test('TC-CPN-007 쿠폰은 1장만 선택', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[11, 1]]);
  await page.goto('/#/checkout');
  const checked = page.locator('#coupon-list input[name=coupon]:checked');
  for (const [val, disc] of [['1', '-3,000원'], ['2', '-5,000원'], ['', '-0원']] as const) {
    await page.locator(`#coupon-list input[name=coupon][value="${val}"]`).check();
    await expect(page.locator('#amt-coupon')).toHaveText(disc);
    await expect(checked).toHaveCount(1);
    await expect(checked).toHaveValue(val);
  }
});

test('TC-CPN-008 쿠폰 만료 경계 23:59:58 / 23:59:59 / 00:00:00(KST)', async ({ as, t }) => {
  const n = await as('new');
  for (const [name, now, ok] of [['(a) 23:59:58', '2026-12-31T23:59:58+09:00', true], ['(b) 23:59:59', '2026-12-31T23:59:59+09:00', true], ['(c) 00:00:00', '2027-01-01T00:00:00+09:00', false]] as const) {
    await t.reset();
    const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
    await n.fill([[6, 4]]);
    await t.clock(now);
    const co = await n.openCheckout();
    const o = await n.order(co.token, cid);
    if (ok) {
      expect(cpn(co, cid).usable, name).toBe(true);
      expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
      expect(o.body.order.couponDiscount, name).toBe(3000);
    } else {
      expect(cpn(co, cid).usable, name).toBe(false);
      expect(cpn(co, cid).reason, name).toBe('기간 만료');
      expect(o.status, name).toBeGreaterThanOrEqual(400);
      expect(o.body.error, name).toBe(E_EXP);
    }
  }
});

test('TC-CPN-009 UTC로 준 시각도 KST로 만료 판단', async ({ as, t }) => {
  const n = await as('new');
  for (const [name, now, ok] of [['(a) 14:59:59Z', '2026-12-31T14:59:59Z', true], ['(b) 15:00:00Z', '2026-12-31T15:00:00Z', false]] as const) {
    await t.reset();
    const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
    await n.fill([[6, 4]]);
    await t.clock(now);
    const co = await n.openCheckout();
    const o = await n.order(co.token, cid);
    if (ok) expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
    else { expect(o.status, name).toBeGreaterThanOrEqual(400); expect(o.body.error, name).toBe(E_EXP); }
  }
});

test('TC-CPN-010 주문서를 연 뒤 만료되면 주문 거절', async ({ as, t }) => {
  const n = await as('new');
  const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
  await n.fill([[6, 4]]);
  await t.clock('2026-12-31T23:59:59+09:00');
  const co = await n.openCheckout();
  expect((await n.quote(co.token, cid)).status).toBe(200);
  await t.clock('2027-01-01T00:00:00+09:00');
  const o = await n.order(co.token, cid);
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_EXP);
  expect((await n.product(6)).body.stock, '재고 변화 없음').toBe(100);
  expect((await n.me()).coupons.map((c: any) => c.id), '쿠폰 변화 없음').toContain(cid);
  expect((await n.cart()).items.map((i: any) => [i.productId, i.qty]), '장바구니 변화 없음').toEqual([[6, 4]]);
});

test('TC-CPN-011 사용한 쿠폰은 보유 목록에서 사라짐', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.buyOk([[6, 4]], { couponId: 1 });
  const ids = (await ui.me()).coupons.map((c: any) => c.id);
  expect(ids).not.toContain(1);
  expect(ids).toContain(2);
  await page.goto('/#/me');
  await expect(page.locator('#app')).toContainText('정률 쿠폰');
  await expect(page.locator('#app')).not.toContainText('정액 쿠폰');
  await ui.fill([[6, 4]]);
  const co = await ui.openCheckout();
  expect(co.coupons.map((c: any) => c.id)).not.toContain(1);
  expect(co.coupons.map((c: any) => c.id)).toContain(2);
});

test('TC-CPN-012 주문 취소 시 쿠폰 복원(만료 전)', async ({ as }) => {
  const n = await as('normal');
  const o = await n.buyOk([[6, 4]], { couponId: 1 });
  expect((await n.cancel(o.orderNo)).status).toBe(200);
  const c1 = (await n.me()).coupons.find((c: any) => c.id === 1);
  expect(c1?.statusLabel).toBe('사용 가능');
  const again = await n.buyOk([[6, 4]], { couponId: 1 });
  expect(again.couponDiscount).toBe(3000);
});

test('TC-CPN-013 만료일이 지난 뒤 취소하면 "기간 만료"로 돌아오고 쓸 수 없음', async ({ as, t }) => {
  const n = await as('new');
  const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
  await t.clock('2026-12-31T10:00:00+09:00');
  const o = await n.buyOk([[6, 4]], { couponId: cid });
  await t.clock('2027-01-01T00:00:00+09:00');
  expect((await n.cancel(o.orderNo)).status, '취소 성공').toBe(200);
  const c = (await n.me()).coupons.find((x: any) => x.id === cid);
  expect(c, '보유 목록에 돌아옴').toBeTruthy();
  expect(c.statusLabel).toBe('기간 만료');
  await n.fill([[6, 4]]);
  const co = await n.openCheckout();
  expect(cpn(co, cid).usable).toBe(false);
  expect(cpn(co, cid).reason).toBe('기간 만료');
  const r = await n.order(co.token, cid);
  expect(r.status).toBeGreaterThanOrEqual(400);
  expect(r.body.error).toBe(E_EXP);
});

test('TC-CPN-014 보유하지 않은 쿠폰으로 주문(API)', async ({ as }) => {
  const n = await as('new');
  await n.fill([[6, 4]]);
  const co = await n.openCheckout();
  for (const id of [999, 1]) {
    const o = await n.order(co.token, id);
    expect(o.status, `couponId ${id}`).toBeGreaterThanOrEqual(400);
    expect(o.body.error, `couponId ${id}`).toBe(E_NOT);
  }
});

test('TC-CPN-015 이미 사용한 쿠폰으로 다시 주문(API)', async ({ as }) => {
  const n = await as('normal');
  await n.buyOk([[6, 4]], { couponId: 1 });
  const o = await n.buy([[6, 4]], { couponId: 1 });
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_NOT);
});

/** 1원 경계: id15 가격을 바꾼 뒤 1개 담고 쿠폰으로 주문 (가격 변경은 담기 전) */
async function priceCase(t: any, n: any, price: number, couponId: number) {
  await t.reset();
  await t.price(15, price);
  return n.buy([[15, 1]], { couponId });
}

test('TC-CPN-016 정액 쿠폰 최소 주문 금액 1원 경계 19,999/20,000/20,001', async ({ as, t }) => {
  const n = await as('normal');
  const a = await priceCase(t, n, 19999, 1);
  expect(a.status, '(a)').toBeGreaterThanOrEqual(400);
  expect(a.body.error).toBe(E_MIN);
  const b = await priceCase(t, n, 20000, 1);
  expect(b.status).toBe(201);
  expect(amt(b.body.order), '(b)').toEqual({ discount: 3000, shipping: 3000, total: 20000, earn: 170 });
  const c = await priceCase(t, n, 20001, 1);
  expect(c.status).toBe(201);
  expect(amt(c.body.order), '(c)').toEqual({ discount: 3000, shipping: 3000, total: 20001, earn: 170 });
});

test('TC-CPN-017 정률 쿠폰 최소 주문 금액 1원 경계 29,999/30,000/30,001', async ({ as, t }) => {
  const n = await as('normal');
  const a = await priceCase(t, n, 29999, 2);
  expect(a.status, '(a)').toBeGreaterThanOrEqual(400);
  expect(a.body.error).toBe(E_MIN);
  const b = await priceCase(t, n, 30000, 2);
  expect(b.status).toBe(201);
  // v2 기대 결과(6-1): 무료 배송 기준 40,000원이라 배송비 3,000
  expect(amt(b.body.order), '(b)').toEqual({ discount: 3000, shipping: 3000, total: 30000, earn: 270 });
  const c = await priceCase(t, n, 30001, 2);
  expect(c.status).toBe(201);
  expect(amt(c.body.order), '(c)').toEqual({ discount: 3000, shipping: 3000, total: 30001, earn: 270 });
});

test('TC-CPN-018 정률 할인 버림(소수 0.5 이상)', async ({ as, t }) => {
  const n = await as('normal');
  // v2 기대 결과(6-1): 무료 배송 기준 40,000원이라 배송비 3,000이 붙는다
  for (const [name, price, total] of [['(a) 33,335', 33335, 33002], ['(b) 33,339', 33339, 33006], ['(c) 33,333', 33333, 33000]] as const) {
    await t.reset();
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const co = await n.openCheckout();
    const q = await n.quote(co.token, 2);
    expect(q.body.couponDiscount, `${name} quote`).toBe(3333);
    const o = await n.order(co.token, 2);
    expect(o.status, name).toBe(201);
    expect(amt(o.body.order), name).toEqual({ discount: 3333, shipping: 3000, total, earn: 300 });
  }
});

test('TC-CPN-019 정률 최대 할인 1원 경계 49,999/50,000/50,001', async ({ as, t }) => {
  const n = await as('normal');
  for (const [name, price, d, total] of [['(a) 49,999', 49999, 4999, 45000], ['(b) 50,000', 50000, 5000, 45000], ['(c) 50,001', 50001, 5000, 45001]] as const) {
    const o = await priceCase(t, n, price, 2);
    expect(o.status, name).toBe(201);
    expect(amt(o.body.order), name).toMatchObject({ discount: d, total });
  }
});
