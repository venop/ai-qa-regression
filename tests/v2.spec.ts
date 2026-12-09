// v2 신규 TC (6-1). 근거: docs/spec/v2-changes.md, docs/release/v2-changes.md, docs/spec/v1.md(바뀌지 않은 규칙)
// TC 원본은 tc/testcases.csv(비고 "[v2 신규]"). 기대 결과의 숫자는 TC 기대 결과 열과 같다.
import { test, expect, loginPage, type Shop } from './support/shop';

const NORMAL = 'normal@minishop.test';
const NEW = 'new@minishop.test';
const E_MIN = '최소 1,000P';
const E_LIMIT = '사용 한도 초과';
const O_PT_MIN = '포인트를 사용할 수 없습니다 (최소 1,000P)';
const O_PT_LIMIT = '포인트를 사용할 수 없습니다 (사용 한도 초과)';
const O_CPN_MIN = '쿠폰을 사용할 수 없습니다 (최소 주문 금액 미달)';
const O_CPN_NOT = '쿠폰을 사용할 수 없습니다 (보유하지 않은 쿠폰)';
const O_CPN_EXP = '쿠폰을 사용할 수 없습니다 (기간 만료)';
const E_DONE = '이미 취소된 주문입니다';

/** 금액 항목만 뽑기(quote 응답·주문 객체 공통) */
const amt = (x: any) => ({ d: x.couponDiscount, p: x.pointsUsed, fee: x.shippingFee, total: x.total, earn: x.earnPoints });
const notice = (n: string) => new RegExp(`(^|[^\\d,])${n}원 더 담으면 무료 배송`);
const detail = async (n: Shop, no: string) => { const x = await n.orderDetail(no); expect(x.status).toBe(200); return x.body.order ?? x.body; };
const cartPairs = async (n: Shop) => (await n.cart()).items.map((i: any) => [i.productId, i.qty]);

/** 주문서를 열고 quote(200 확인) */
async function openQuote(n: Shop, couponId: number | null, points: string) {
  const co = await n.openCheckout();
  const x = await n.quote(co.token, couponId, points);
  expect(x.status, `quote ${couponId}/${points}: ${JSON.stringify(x.body)}`).toBe(200);
  return { co, q: x.body };
}

/** 거절된 주문 뒤 데이터가 그대로인지: 주문 0건, 보유 포인트, 쿠폰 보유, 장바구니(TC 기대 결과에 있을 때만, null이면 확인 안 함) */
async function unchanged(n: Shop, name: string, points: number, couponId: number | null, cart: [number, number][] | null) {
  expect(await n.orders(), `${name} 주문 없음`).toEqual([]);
  const me = await n.me();
  expect(me.points, `${name} 보유 포인트`).toBe(points);
  if (couponId !== null) expect(me.coupons.map((c: any) => c.id), `${name} 쿠폰 보유`).toContain(couponId);
  if (cart) expect(await cartPairs(n), `${name} 장바구니`).toEqual(cart);
}

// ── 장바구니 ──

test('TC-CART-023 장바구니를 돌려주는 API의 무료 배송 안내 문구', async ({ as }) => {
  const n = await as('normal');
  const text = '40,000원 이상 구매 시 무료 배송';
  const pick = (b: any) => b?.freeShippingNotice ?? b?.cart?.freeShippingNotice;
  const a = await n.add(1, 1);
  expect(a.status, `1) POST ${JSON.stringify(a.body)}`).toBeLessThan(300);
  expect(pick(a.body), '1) POST /api/cart').toBe(text);
  const b = await n.setQty(1, 2);
  expect(b.status, `2) PATCH ${JSON.stringify(b.body)}`).toBeLessThan(300);
  expect(pick(b.body), '2) PATCH /api/cart/1').toBe(text);
  expect(pick(await n.cart()), '3) GET /api/cart').toBe(text);
  const c = await n.remove(1);
  expect(c.status, `4) DELETE ${JSON.stringify(c.body)}`).toBeLessThan(300);
  expect(pick(c.body), '4) DELETE /api/cart/1').toBe(text);
});

// ── 쿠폰·포인트 경계 ──

test('TC-CPN-020 쿠폰 최소 주문 금액 1원 경계와 포인트 동시 사용', async ({ as, t }) => {
  const n = await as('normal');
  const cases: [string, number, number, any][] = [
    ['(a) 19,999 정액', 19999, 1, null],
    ['(b) 20,000 정액', 20000, 1, { d: 3000, limit: 8500, p: 1000, fee: 3000, total: 19000, earn: 160 }],
    ['(c) 29,999 정률', 29999, 2, null],
    ['(d) 30,000 정률', 30000, 2, { d: 3000, limit: 13500, p: 1000, fee: 3000, total: 29000, earn: 260 }],
  ];
  for (const [name, price, cid, want] of cases) {
    await t.reset();
    await t.points(NORMAL, 50000);
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const { co, q } = await openQuote(n, cid, '1000');
    const o = await n.order(co.token, cid, '1000');
    if (!want) {
      expect(String(q.couponError ?? ''), `${name} quote couponError`).toContain('최소 주문 금액 미달');
      expect(o.status, name).toBeGreaterThanOrEqual(400);
      expect(o.body.error, name).toBe(O_CPN_MIN);
      await unchanged(n, name, 50000, cid, null);
    } else {
      expect({ ...amt(q), limit: q.pointLimit }, `${name} quote`).toEqual({ d: want.d, p: want.p, fee: want.fee, total: want.total, earn: want.earn, limit: want.limit });
      expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
      expect(amt(o.body.order), `${name} 주문`).toEqual({ d: want.d, p: want.p, fee: want.fee, total: want.total, earn: want.earn });
    }
  }
});

test('TC-PNT-025 쿠폰 할인 후 포인트 한도 1원 경계·버림(정액)', async ({ as, t }) => {
  const n = await as('normal');
  // (a) 40,000 + 정액: 한도 18,500
  await t.points(NORMAL, 50000);
  await t.price(15, 40000);
  await n.fill([[15, 1]]);
  let r = await openQuote(n, 1, '18500');
  expect(r.q.pointLimit, '(a) 한도').toBe(18500);
  expect(r.q.pointsError ?? null, '(a) 18,500').toBeFalsy();
  r = await openQuote(n, 1, '18501');
  expect(r.q.pointsError, '(a) 18,501').toBe(E_LIMIT);
  const ng = await n.order(r.co.token, 1, '18501');
  expect(ng.status, '(a) 18,501 주문').toBeGreaterThanOrEqual(400);
  expect(ng.body.error, '(a) 18,501 주문').toBe(O_PT_LIMIT);
  // (b) 40,001 + 정액: 37,001 × 50% = 18,500.5 → 18,500
  await t.reset();
  await t.points(NORMAL, 50000);
  await t.price(15, 40001);
  await n.fill([[15, 1]]);
  const ok = await openQuote(n, 1, '18500');
  expect(ok.q.pointLimit, '(b) 한도').toBe(18500);
  expect(ok.q.pointsError ?? null, '(b) 18,500').toBeFalsy();
  const over = await openQuote(n, 1, '18501');
  expect(over.q.pointsError, '(b) 18,501').toBe(E_LIMIT);
  const o = await n.order(over.co.token, 1, '18500');
  expect(o.status, `(b) 주문 ${JSON.stringify(o.body)}`).toBe(201);
  expect(amt(o.body.order), '(b) 주문').toEqual({ d: 3000, p: 18500, fee: 0, total: 18501, earn: 185 });
});

test('TC-PNT-026 정률 쿠폰 할인 버림과 포인트 한도', async ({ as, t }) => {
  const n = await as('normal');
  const cases: [string, number, number, string, string][] = [['(a) 33,335', 33335, 15001, '15001', '15002'], ['(b) 33,339', 33339, 15003, '15003', '15004']];
  for (const [name, price, limit, okP, ngP] of cases) {
    await t.reset();
    await t.points(NORMAL, 50000);
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const ok = await openQuote(n, 2, okP);
    expect(ok.q.couponDiscount, `${name} 할인`).toBe(3333);
    expect(ok.q.pointLimit, `${name} 한도`).toBe(limit);
    expect(ok.q.pointsError ?? null, `${name} ${okP}`).toBeFalsy();
    const ng = await openQuote(n, 2, ngP);
    expect(ng.q.pointsError, `${name} ${ngP}`).toBe(E_LIMIT);
    if (price === 33335) {
      const o = await n.order(ok.co.token, 2, okP);
      expect(o.status, `${name} 주문 ${JSON.stringify(o.body)}`).toBe(201);
      expect(amt(o.body.order), `${name} 주문`).toEqual({ d: 3333, p: 15001, fee: 3000, total: 18001, earn: 150 });
    }
  }
});

test('TC-PNT-027 포인트 최소 1,000P 경계 999/1,000/1,001과 쿠폰 동시 사용', async ({ as, t }) => {
  const n = await as('normal');
  await n.fill([[6, 4]]);
  const a = await openQuote(n, 1, '999');
  expect(a.q.pointsError, '999 quote').toBe(E_MIN);
  expect({ d: a.q.couponDiscount, p: a.q.pointsUsed, total: a.q.total }, '999 quote 금액').toEqual({ d: 3000, p: 0, total: 20000 });
  const ao = await n.order(a.co.token, 1, '999');
  expect(ao.status, '999 주문').toBeGreaterThanOrEqual(400);
  expect(ao.body.error, '999 주문').toBe(O_PT_MIN);
  await unchanged(n, '999', 5000, 1, null);
  for (const [p, total, earn, held] of [['1000', 19000, 160, 4000], ['1001', 18999, 159, 3999]] as const) {
    await t.reset();
    const o = await n.buy([[6, 4]], { couponId: 1, points: p });
    expect(o.status, `${p}: ${JSON.stringify(o.body)}`).toBe(201);
    expect(amt(o.body.order), p).toEqual({ d: 3000, p: Number(p), fee: 3000, total, earn });
    expect((await n.me()).points, `${p} 보유`).toBe(held);
  }
});

// ── 주문서 화면 ──

test('TC-PNT-028 쿠폰을 고른 뒤 전액 사용(화면)', async ({ page, ui, t }) => {
  await t.points(NORMAL, 50000);
  await loginPage(page, 'normal');
  await ui.fill([[17, 1], [6, 1]]);
  await page.goto('/#/checkout');
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  await expect(page.locator('#amt-coupon')).toHaveText('-3,000원');
  await page.locator('#points-all').click();
  await expect(page.locator('#points')).toHaveValue('18500');
  for (const [sel, v] of [['#amt-coupon', '-3,000원'], ['#amt-points', '-18,500원'], ['#amt-shipping', '0원'], ['#amt-total', '18,500원'], ['#amt-earn', '185P']] as const)
    await expect(page.locator(sel), sel).toHaveText(v);
  await expect(page.locator('#points-error')).toBeEmpty();
  await expect(page.locator('#order-btn')).toBeEnabled();
});

test('TC-PNT-029 포인트 입력 뒤 쿠폰 선택·변경 시 한도 재계산(화면)', async ({ page, ui, t }) => {
  const radio = (v: string) => page.locator(`#coupon-list input[name=coupon][value="${v}"]`);
  const pts = page.locator('#points'), err = page.locator('#points-error'), btn = page.locator('#order-btn');
  // (a) 20,000
  await t.points(NORMAL, 50000);
  await loginPage(page, 'normal');
  await ui.fill([[6, 4]]);
  await page.goto('/#/checkout');
  await pts.fill('10000');
  await expect(page.locator('#amt-points'), '(a) 1) 반영').toHaveText('-10,000원');
  await expect(err, '(a) 1)').toBeEmpty();
  await expect(btn, '(a) 1)').toBeEnabled();
  await radio('1').check();
  await expect(page.locator('#amt-coupon'), '(a) 2) 쿠폰 반영').toHaveText('-3,000원');
  await expect(pts, '(a) 2) 입력 유지').toHaveValue('10000');
  await expect(err, '(a) 2)').toContainText(E_LIMIT);
  await expect(btn, '(a) 2)').toBeDisabled();
  await radio('').check();
  await expect(err, '(a) 3)').toBeEmpty();
  await expect(btn, '(a) 3)').toBeEnabled();
  await pts.fill('8500');
  await radio('1').check();
  await expect(page.locator('#amt-total'), '(a) 4)').toHaveText('11,500원');
  await expect(err, '(a) 4)').toBeEmpty();
  await expect(btn, '(a) 4)').toBeEnabled();
  // (b) 50,000: 정액 한도 23,500 / 정률 한도 22,500
  await t.reset();
  await t.points(NORMAL, 50000);
  await ui.fill([[11, 1]]);
  await page.goto('/#/products');
  await page.goto('/#/checkout');
  await radio('1').check();
  await expect(page.locator('#amt-coupon'), '(b) 1)').toHaveText('-3,000원');
  await pts.fill('23500');
  await expect(page.locator('#amt-points'), '(b) 2) 반영').toHaveText('-23,500원');
  await expect(err, '(b) 2)').toBeEmpty();
  await radio('2').check();
  await expect(page.locator('#amt-coupon'), '(b) 3) 정률 반영').toHaveText('-5,000원');
  await expect(pts, '(b) 3) 입력 유지').toHaveValue('23500');
  await expect(err, '(b) 3)').toContainText(E_LIMIT);
  await expect(btn, '(b) 3)').toBeDisabled();
  await radio('1').check();
  await expect(page.locator('#amt-coupon'), '(b) 4) 정액 반영').toHaveText('-3,000원');
  await expect(err, '(b) 4)').toBeEmpty();
  await expect(btn, '(b) 4)').toBeEnabled();
});

test('TC-PNT-030 적립 예정 포인트: 쿠폰·포인트를 함께 빼고 1% 버림, 구매 확정 때 적립', async ({ as, t }) => {
  await t.price(15, 25399);
  await t.clock('2026-12-14T10:00:00+09:00');
  const n = await as('normal');
  const o = await n.buyOk([[15, 1]], { couponId: 1, points: '1000' });
  expect(amt(o), '1) 주문').toEqual({ d: 3000, p: 1000, fee: 3000, total: 24399, earn: 213 });
  expect((await n.me()).points, '2) 주문 때 적립 없음').toBe(4000);
  await t.clock('2026-12-21T10:00:00+09:00');
  expect((await detail(n, o.orderNo)).statusLabel, '4) 상태').toBe('구매 확정');
  expect((await n.me()).points, '4) 확정 후 보유').toBe(4213);
});

// ── 배송비 ──

test('TC-SHP-009 무료 배송 40,000 1원 경계 39,999/40,000/40,001', async ({ as, t }) => {
  const n = await as('new');
  for (const [price, fee, total, earn] of [[39999, 3000, 42999, 399], [40000, 0, 40000, 400], [40001, 0, 40001, 400]] as const) {
    await t.reset();
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const co = await n.openCheckout();
    expect({ fee: co.shippingFee, total: co.total, earn: co.earnPoints }, `${price} 주문서`).toEqual({ fee, total, earn });
    const o = await n.order(co.token);
    expect(o.status, `${price} ${JSON.stringify(o.body)}`).toBe(201);
    expect({ fee: o.body.order.shippingFee, total: o.body.order.total, earn: o.body.order.earnPoints }, `${price} 주문`).toEqual({ fee, total, earn });
  }
});

test('TC-SHP-010 무료 배송 안내 40,000 1원 경계(화면)', async ({ page, ui, t }) => {
  await loginPage(page, 'new');
  for (const [price, text, fee] of [[39999, notice('1'), '3,000원'], [40000, null, '0원'], [40001, null, '0원']] as const) {
    await t.reset();
    await t.price(15, price);
    await ui.fill([[15, 1]]);
    await page.goto('/#/products');
    await page.goto('/#/checkout');
    await expect(page.locator('#amt-shipping'), String(price)).toHaveText(fee);
    if (text) await expect(page.locator('#app'), String(price)).toContainText(text);
    else await expect(page.locator('#app'), String(price)).not.toContainText('더 담으면 무료 배송');
  }
});

test('TC-SHP-011 쿠폰·포인트를 함께 써서 할인 뒤 금액이 40,000 아래여도 배송비는 할인 전 상품 합계 기준', async ({ as, t }) => {
  const n = await as('normal');
  for (const [name, price, want] of [['(a) 40,000', 40000, { d: 3000, p: 5000, fee: 0, total: 32000, earn: 320 }], ['(b) 39,999', 39999, { d: 3000, p: 5000, fee: 3000, total: 34999, earn: 319 }]] as const) {
    await t.reset();
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const { co, q } = await openQuote(n, 1, '5000');
    expect(amt(q), `${name} quote`).toEqual(want);
    const o = await n.order(co.token, 1, '5000');
    expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
    expect(amt(o.body.order), `${name} 주문`).toEqual(want);
  }
});

// ── 주문 재확인 ──

test('TC-ORD-031 재확인에서 쿠폰이 실패하면 쿠폰 오류만 표시', async ({ as, t }) => {
  const n = await as('normal');
  // (a) 최소 주문 금액 미달 + 포인트 15,000(보유 5,000·한도 모두 넘음)
  await t.price(15, 19999);
  await n.fill([[15, 1]]);
  let co = await n.openCheckout();
  const a = await n.order(co.token, 1, '15000');
  expect(a.status, '(a)').toBeGreaterThanOrEqual(400);
  expect(a.body.error, '(a)').toBe(O_CPN_MIN);
  await unchanged(n, '(a)', 5000, 1, [[15, 1]]);
  // (b) 보유하지 않은 쿠폰 + 포인트 999
  await t.reset();
  await n.fill([[6, 4]]);
  co = await n.openCheckout();
  const b = await n.order(co.token, 999, '999');
  expect(b.status, '(b)').toBeGreaterThanOrEqual(400);
  expect(b.body.error, '(b)').toBe(O_CPN_NOT);
  await unchanged(n, '(b)', 5000, 1, [[6, 4]]);
  // (c) 주문서를 연 뒤 쿠폰 만료 + 보유 포인트 감소
  await t.reset();
  const cid = await t.coupon(NEW, 'fixed', '2026-12-31');
  await t.points(NEW, 3000);
  await t.clock('2026-12-31T23:59:59+09:00');
  const m = await as('new');
  await m.fill([[6, 4]]);
  const r = await openQuote(m, cid, '3000');
  expect(r.q.couponError ?? null, '(c) quote 쿠폰 오류 없음').toBeFalsy();
  expect(r.q.pointsError ?? null, '(c) quote 포인트 오류 없음').toBeFalsy();
  await t.points(NEW, 2999);
  await t.clock('2027-01-01T00:00:00+09:00');
  const c = await m.order(r.co.token, cid, '3000');
  expect(c.status, '(c)').toBeGreaterThanOrEqual(400);
  expect(c.body.error, '(c)').toBe(O_CPN_EXP);
  await unchanged(m, '(c)', 2999, cid, [[6, 4]]);
});

test('TC-ORD-032 주문서 계산(quote)에서 쿠폰 오류와 포인트 오류가 겹칠 때 표시', async ({ as, t }) => {
  // QV-01 결정(2026-12-09): 쿠폰이 실패하면 쿠폰 할인 0으로 한도를 계산하고, 포인트 오류가 있으면 쿠폰 오류와 함께 표시
  const pick = (q: any) => ({ cpnMin: String(q.couponError ?? '').includes('최소 주문 금액 미달'), err: q.pointsError || null, limit: q.pointLimit, canOrder: q.canOrder });
  const n = await as('normal');
  // (a) 보유 5,000P, 15,000P
  await t.price(15, 19999);
  await n.fill([[15, 1]]);
  const a = await openQuote(n, 1, '15000');
  expect(pick(a.q), '(a) 15000').toEqual({ cpnMin: true, err: '보유 포인트 초과', limit: 9999, canOrder: false });
  // (b)(c) 보유 20,000P: 한도 9,999(쿠폰 할인 0 기준) 경계
  await t.reset();
  await t.price(15, 19999);
  await t.points(NORMAL, 20000);
  await n.fill([[15, 1]]);
  const co = await n.openCheckout();
  const b = await n.quote(co.token, 1, '9999');
  expect(b.status, `(b) ${JSON.stringify(b.body)}`).toBe(200);
  expect(pick(b.body), '(b) 9999').toEqual({ cpnMin: true, err: null, limit: 9999, canOrder: false });
  const c = await n.quote(co.token, 1, '10000');
  expect(c.status, `(c) ${JSON.stringify(c.body)}`).toBe(200);
  expect(pick(c.body), '(c) 10000').toEqual({ cpnMin: true, err: E_LIMIT, limit: 9999, canOrder: false });
});

// ── 취소 ──

test('TC-CNL-013 쿠폰·포인트를 함께 쓴 주문 취소 → 둘 다 복원', async ({ as, t }) => {
  // (a) 초기 쿠폰
  const n = await as('normal');
  const o = await n.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  expect({ total: o.total, earn: o.earnPoints }, '(a) 주문').toEqual({ total: 15000, earn: 120 });
  let me = await n.me();
  expect(me.points, '(a) 주문 뒤 보유').toBe(0);
  expect(me.coupons.map((c: any) => c.id), '(a) 주문 뒤 쿠폰').not.toContain(1);
  expect((await n.product(6)).body.stock, '(a) 주문 뒤 재고').toBe(96);
  expect((await n.cancel(o.orderNo)).status, '(a) 취소').toBe(200);
  expect((await detail(n, o.orderNo)).statusLabel, '(a) 상태').toBe('취소됨');
  me = await n.me();
  expect(me.points, '(a) 취소 뒤 보유').toBe(5000);
  expect(me.coupons.find((c: any) => c.id === 1)?.statusLabel, '(a) 취소 뒤 쿠폰').toBe('사용 가능');
  expect((await n.product(6)).body.stock, '(a) 취소 뒤 재고').toBe(100);
  const again = await n.buy([[6, 4]], { couponId: 1, points: '5000' });
  expect(again.status, `(a) 다시 주문 ${JSON.stringify(again.body)}`).toBe(201);
  // (b) 만료된 지급 쿠폰
  await t.reset();
  const cid = await t.coupon(NEW, 'fixed', '2026-12-31');
  await t.points(NEW, 5000);
  await t.clock('2026-12-31T10:00:00+09:00');
  const m = await as('new');
  const ob = await m.buyOk([[6, 4]], { couponId: cid, points: '5000' });
  await t.clock('2027-01-01T00:00:00+09:00');
  expect((await m.cancel(ob.orderNo)).status, '(b) 취소').toBe(200);
  me = await m.me();
  expect(me.points, '(b) 보유').toBe(5000);
  expect(me.coupons.find((c: any) => c.id === cid)?.statusLabel, '(b) 쿠폰').toBe('기간 만료');
});

test('TC-CNL-014 쿠폰·포인트를 함께 쓴 주문의 완료·상세·취소 확인창·내 정보 표시(화면)', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  const o = await ui.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  // 1) 완료
  await page.goto(`/#/complete/${o.orderNo}`);
  await expect(page.locator('#order-total'), '1) 결제').toHaveText('15,000원');
  await expect(page.locator('#order-earn'), '1) 적립').toHaveText('120P');
  // 2) 상세 금액표
  await page.goto(`/#/orders/${o.orderNo}`);
  const rows = page.locator('table.amounts tr');
  const want: [string, string][] = [['상품 합계', '20,000원'], ['쿠폰 할인', '-3,000원'], ['포인트 사용', '-5,000원'], ['배송비', '3,000원'], ['결제 금액', '15,000원'], ['적립 예정 포인트', '120P']];
  await expect(rows, '2) 금액표 행 수').toHaveCount(want.length);
  for (const [i, [label, v]] of want.entries()) {
    await expect(rows.nth(i).locator('td').nth(0), `2) ${i + 1}행 항목명`).toContainText(label);
    await expect(rows.nth(i).locator('td').nth(1), `2) ${label}`).toHaveText(v);
  }
  // 3) 취소 확인창
  const prev = (await detail(ui, o.orderNo)).cancelPreview;
  expect(String(prev?.coupon?.name ?? prev?.coupon ?? ''), '3) cancelPreview 쿠폰').toContain('정액 쿠폰');
  expect(prev?.points, '3) cancelPreview 포인트').toBe(5000);
  await page.locator('#cancel-btn').click();
  await expect(page.locator('#restore-coupon'), '3) 복원 쿠폰').toContainText('정액 쿠폰');
  await expect(page.locator('#restore-points'), '3) 복원 포인트').toHaveText('5,000P');
  // 4) 확인 → 내 정보
  await page.locator('#cancel-confirm').click();
  await expect.poll(async () => (await detail(ui, o.orderNo)).statusLabel, { message: '4) 상태' }).toBe('취소됨');
  await page.goto('/#/me');
  await expect(page.locator('#my-points'), '4) 보유 포인트').toHaveText('5,000P');
  const me = await ui.me();
  const idx = me.coupons.findIndex((c: any) => c.id === 1);
  expect(idx, '4) 정액 쿠폰 보유').toBeGreaterThanOrEqual(0);
  const row = page.locator('#app table tbody tr').nth(idx);
  await expect(row, '4) 정액 쿠폰 이름').toContainText('정액 쿠폰');
  await expect(row, '4) 정액 쿠폰 상태').toContainText('사용 가능');
});

test('TC-CNL-015 쿠폰·포인트를 함께 쓴 주문을 다시 취소해도 한 번만 복원', async ({ as }) => {
  const n = await as('normal');
  const o = await n.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  expect((await n.cancel(o.orderNo)).status, '첫 취소').toBe(200);
  const x = await n.cancel(o.orderNo);
  expect(x.status, '1)').toBeGreaterThanOrEqual(400);
  expect(x.body.error, '1)').toBe(E_DONE);
  const me = await n.me();
  expect(me.points, '2) 보유').toBe(5000);
  const fixed = me.coupons.filter((c: any) => c.id === 1);
  expect(fixed.length, '2) 정액 쿠폰 1장').toBe(1);
  expect(fixed[0].statusLabel, '2) 정액 쿠폰 상태').toBe('사용 가능');
  expect((await n.product(6)).body.stock, '2) 재고').toBe(100);
});

// ── 계산 예시 (docs/spec/v2-changes.md 3장) ──

/** 쿠폰을 고른 뒤 maxUsablePoints(전액 사용 값)로 quote·주문 */
async function exampleAllPoints(n: Shop, couponId: number, wantMax: number, want: ReturnType<typeof amt>, wantLimit: number) {
  const co = await n.openCheckout();
  const q1 = (await n.quote(co.token, couponId, '')).body;
  expect({ max: q1.maxUsablePoints, limit: q1.pointLimit }, '1) 전액 사용 값').toEqual({ max: wantMax, limit: wantLimit });
  const pts = String(q1.maxUsablePoints);
  const q2 = (await n.quote(co.token, couponId, pts)).body;
  expect(q2.pointsError ?? null, '2) quote 오류 없음').toBeFalsy();
  expect({ ...amt(q2), limit: q2.pointLimit }, '2) quote').toEqual({ ...want, limit: wantLimit });
  const o = await n.order(co.token, couponId, pts);
  expect(o.status, `2) 주문 ${JSON.stringify(o.body)}`).toBe(201);
  expect(amt(o.body.order), '2) 주문').toEqual(want);
}

test('TC-COM-003 계산 예시 1: 합계 40,000 + 정액 쿠폰 + 포인트 전액', async ({ as, t }) => {
  await t.points(NORMAL, 50000);
  const n = await as('normal');
  await n.fill([[17, 1], [6, 1]]);
  await exampleAllPoints(n, 1, 18500, { d: 3000, p: 18500, fee: 0, total: 18500, earn: 185 }, 18500);
});

test('TC-COM-004 계산 예시 2: 합계 39,999 + 정률 쿠폰 + 포인트 전액', async ({ as, t }) => {
  await t.points(NORMAL, 50000);
  await t.price(15, 39999);
  const n = await as('normal');
  await n.fill([[15, 1]]);
  await exampleAllPoints(n, 2, 18000, { d: 3999, p: 18000, fee: 3000, total: 21000, earn: 180 }, 18000);
});

test('TC-COM-005 계산 예시 3: 합계 35,000 + 포인트 1,000(v1.1에서는 무료 배송)', async ({ as }) => {
  const n = await as('rich');
  await n.fill([[17, 1]]);
  const { co, q } = await openQuote(n, null, '1000');
  const want = { d: 0, p: 1000, fee: 3000, total: 37000, earn: 340 };
  expect({ ...amt(q), limit: q.pointLimit }, 'quote').toEqual({ ...want, limit: 17500 });
  const o = await n.order(co.token, null, '1000');
  expect(o.status, JSON.stringify(o.body)).toBe(201);
  expect(amt(o.body.order), '주문').toEqual(want);
});

test('TC-COM-006 계산 예시 4: 합계 60,000 + 정률 쿠폰(최대 할인) + 포인트 전액', async ({ as, t }) => {
  await t.points(NORMAL, 50000);
  const n = await as('normal');
  await n.fill([[2, 1], [14, 1]]);
  await exampleAllPoints(n, 2, 27500, { d: 5000, p: 27500, fee: 0, total: 27500, earn: 275 }, 27500);
});

test('TC-COM-007 계산 예시 5: 합계 20,000, 포인트 10,000 입력 후 정액 쿠폰 선택', async ({ as, t }) => {
  await t.points(NORMAL, 50000);
  const n = await as('normal');
  await n.fill([[6, 4]]);
  const co = await n.openCheckout();
  const q1 = (await n.quote(co.token, null, '10000')).body;
  expect(q1.pointLimit, '1) 한도').toBe(10000);
  expect(q1.pointsError ?? null, '1) 오류 없음').toBeFalsy();
  const q2 = (await n.quote(co.token, 1, '10000')).body;
  expect({ d: q2.couponDiscount, limit: q2.pointLimit, err: q2.pointsError, canOrder: q2.canOrder, p: q2.pointsUsed, total: q2.total }, '2) 쿠폰 선택 후')
    .toEqual({ d: 3000, limit: 8500, err: E_LIMIT, canOrder: false, p: 0, total: 20000 });
  const o = await n.order(co.token, 1, '10000');
  expect(o.status, '3) 주문').toBeGreaterThanOrEqual(400);
  expect(o.body.error, '3) 주문').toBe(O_PT_LIMIT);
  await unchanged(n, '3)', 50000, 1, null);
});
