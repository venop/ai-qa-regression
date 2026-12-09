import { test, expect, loginPage, type Shop } from './support/shop';

const E_MIN = '최소 1,000P';
const E_HELD = '보유 포인트 초과';
const E_LIMIT = '사용 한도 초과';
const E_BOTH = '쿠폰과 포인트는 함께 사용할 수 없습니다';
const RICH = 'rich@minishop.test';

/** 주문서를 열고 points로 quote */
async function q(n: Shop, points: string, couponId: number | null = null) {
  const co = await n.openCheckout();
  const x = await n.quote(co.token, couponId, points);
  expect(x.status, `quote ${points}: ${JSON.stringify(x.body)}`).toBe(200);
  return { co, body: x.body };
}

test('TC-PNT-001 최소 사용 경계 999/1,000/1,001', async ({ as, t }) => {
  const n = await as('rich');
  await n.fill([[6, 4]]);
  const a = await q(n, '999');
  expect(a.body.pointsError).toContain(E_MIN);
  expect(a.body.pointsUsed).toBe(0);
  expect(a.body.total).toBe(23000);
  const ao = await n.order(a.co.token, null, '999');
  expect(ao.status).toBeGreaterThanOrEqual(400);
  expect(ao.body.error).toBe('포인트를 사용할 수 없습니다 (최소 1,000P)');
  for (const [p, total] of [['1000', 22000], ['1001', 21999]] as const) {
    await t.reset();
    const o = await n.buy([[6, 4]], { points: p });
    expect(o.status, `${p}: ${JSON.stringify(o.body)}`).toBe(201);
    expect(o.body.order.total, p).toBe(total);
  }
});

test('TC-PNT-002 보유 포인트 경계 2,999/3,000/3,001(보유 3,000)', async ({ as, t }) => {
  const n = await as('rich');
  for (const p of ['2999', '3000']) {
    await t.reset();
    await t.points(RICH, 3000);
    const o = await n.buy([[6, 4]], { points: p });
    expect(o.status, `${p}: ${JSON.stringify(o.body)}`).toBe(201);
    expect(o.body.order.pointsUsed).toBe(Number(p));
  }
  await t.reset();
  await t.points(RICH, 3000);
  await n.fill([[6, 4]]);
  const x = await q(n, '3001');
  expect(x.body.pointsError).toContain(E_HELD);
  const o = await n.order(x.co.token, null, '3001');
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toContain(E_HELD);
});

test('TC-PNT-003 사용 한도 50% 경계 9,999/10,000/10,001', async ({ as, t }) => {
  const n = await as('rich');
  // "사용 가능" = 입력한 포인트가 그대로 쓰이고 결제 금액에 반영됨(검토 3-2 R1-05). 20,000 + 배송 3,000 − 포인트
  for (const [p, total] of [['9999', 13001], ['10000', 13000]] as const) {
    await t.reset();
    await n.fill([[6, 4]]);
    const x = await q(n, p);
    expect(x.body.pointsError ?? null, `${p} quote 오류 없음`).toBeFalsy();
    expect({ pointsUsed: x.body.pointsUsed, total: x.body.total }, `${p} quote`).toEqual({ pointsUsed: Number(p), total });
    const o = await n.order(x.co.token, null, p);
    expect(o.status, `${p}: ${JSON.stringify(o.body)}`).toBe(201);
    expect({ pointsUsed: o.body.order.pointsUsed, total: o.body.order.total }, `${p} 주문`).toEqual({ pointsUsed: Number(p), total });
    expect((await n.me()).points, `${p} 보유 차감`).toBe(50000 - Number(p));
  }
  await t.reset();
  await n.fill([[6, 4]]);
  const x = await q(n, '10001');
  expect(x.body.pointLimit).toBe(10000);
  expect(x.body.pointsError).toContain(E_LIMIT);
  const o = await n.order(x.co.token, null, '10001');
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toContain(E_LIMIT);
});

/** 화면: 장바구니를 채우고 주문서에서 전액 사용 */
async function useAll(page: import('@playwright/test').Page) {
  // 같은 해시로 goto하면 화면이 다시 그려지지 않으므로 다른 화면을 거친다
  await page.goto('/#/products');
  await page.goto('/#/checkout');
  await expect(page.locator('#points-all')).toBeVisible();
  await page.locator('#points-all').click();
}

test('TC-PNT-004 전액 사용: 보유 < 한도', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4]]);
  await useAll(page);
  await expect(page.locator('#points')).toHaveValue('5000');
  await expect(page.locator('#amt-total')).toHaveText('18,000원');
});

test('TC-PNT-005 전액 사용: 보유 > 한도', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  await ui.fill([[6, 4]]);
  await useAll(page);
  await expect(page.locator('#points')).toHaveValue('10000');
  await expect(page.locator('#amt-total')).toHaveText('13,000원');
});

test('TC-PNT-006 전액 사용: 보유 = 한도', async ({ page, ui, t }) => {
  await t.points(RICH, 10000);
  await loginPage(page, 'rich');
  await ui.fill([[6, 4]]);
  await useAll(page);
  await expect(page.locator('#points')).toHaveValue('10000');
  await expect(page.locator('#amt-total')).toHaveText('13,000원');
  await expect(page.locator('#points-error')).toBeEmpty();
});

test('TC-PNT-007 전액 사용 값이 1,000 미만', async ({ page, ui, t }) => {
  await loginPage(page, 'rich');
  await t.points(RICH, 999);
  await ui.fill([[6, 4]]);
  await useAll(page);
  await expect(page.locator('#points'), '(a)').toHaveValue('999');
  await expect(page.locator('#points-error'), '(a)').toContainText(E_MIN);
  await expect(page.locator('#order-btn'), '(a)').toBeDisabled();
  await t.points(RICH, 50000);
  await ui.fill([[15, 1]]);
  await useAll(page);
  await expect(page.locator('#points'), '(b)').toHaveValue('500');
  await expect(page.locator('#points-error'), '(b)').toContainText(E_MIN);
  await expect(page.locator('#order-btn'), '(b)').toBeDisabled();
});

test('TC-PNT-008 한도가 최소값과 같을 때(상품 합계 2,000)', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  await ui.fill([[15, 2]]);
  await useAll(page);
  await expect(page.locator('#points')).toHaveValue('1000');
  await expect(page.locator('#points-error')).toBeEmpty();
  await expect(page.locator('#amt-total')).toHaveText('4,000원');
  await expect(page.locator('#order-btn')).toBeEnabled();
  await page.locator('#order-btn').click();
  await expect(page).toHaveURL(/#\/complete\//);
  await expect(page.locator('#order-total')).toContainText('4,000원');
});

test('TC-PNT-009 범위 밖 입력 시 주문하기 비활성·이유 표시(화면)', async ({ page, ui, t }) => {
  await t.points(RICH, 3000);
  await loginPage(page, 'rich');
  await ui.fill([[6, 4]]);
  await page.goto('/#/checkout');
  const pts = page.locator('#points'), err = page.locator('#points-error'), btn = page.locator('#order-btn');
  for (const [v, e] of [['999', E_MIN], ['3001', E_HELD]] as const) {
    await pts.fill(v);
    await expect(err, v).toContainText(e);
    await expect(btn, v).toBeDisabled();
  }
  await t.points(RICH, 50000);
  await page.goto('/#/products');
  await page.goto('/#/checkout');
  await pts.fill('10001');
  await expect(err, '10001').toContainText(E_LIMIT);
  await expect(btn, '10001').toBeDisabled();
  await pts.fill('1000');
  await expect(err, '1000').toBeEmpty();
  await expect(btn, '1000').toBeEnabled();
});

test('TC-PNT-010 오류가 여러 개면 하나만, 정해진 순서로', async ({ as, t }) => {
  const n = await as('rich');
  await t.points(RICH, 500);
  await n.fill([[6, 4]]);
  expect((await q(n, '800')).body.pointsError, '(a)').toBe(E_MIN);
  await t.points(RICH, 3000);
  await n.fill([[15, 4]]);
  expect((await q(n, '3500')).body.pointsError, '(b)').toBe(E_HELD);
});

test('TC-PNT-011 소수·음수·문자 입력', async ({ as }) => {
  const n = await as('rich');
  await n.fill([[6, 4]]);
  for (const p of ['1000.5', '-1000', 'abc']) {
    const { body } = await q(n, p);
    expect(body.pointsError, p).toBe(E_MIN);
    expect(body.pointsUsed, p).toBe(0);
  }
});

test('TC-PNT-012 빈칸·0은 사용 안 함', async ({ as, t }) => {
  const n = await as('rich');
  for (const p of ['', '0']) {
    await t.reset();
    await n.fill([[6, 4]]);
    const { co, body } = await q(n, p);
    expect(body.pointsError ?? null, `"${p}"`).toBeFalsy();
    expect(body.pointsUsed).toBe(0);
    expect(body.total).toBe(23000);
    const o = await n.order(co.token, null, p);
    expect(o.status, `"${p}": ${JSON.stringify(o.body)}`).toBe(201);
    expect(o.body.order.total).toBe(23000);
  }
});

test('TC-PNT-013 쉼표·공백·앞자리 0이 들어간 입력', async ({ as }) => {
  const n = await as('rich');
  await n.fill([[6, 4]]);
  for (const p of [' 1000 ', '01000']) {
    const { body } = await q(n, p);
    expect(body.pointsError ?? null, `"${p}"`).toBeFalsy();
    expect(body.pointsUsed, `"${p}"`).toBe(1000);
    expect(body.total, `"${p}"`).toBe(22000);
  }
  const { body } = await q(n, '1,000');
  expect(body.pointsError).toBe(E_MIN);
  expect(body.pointsUsed).toBe(0);
  expect(body.total).toBe(23000);
});

// v2 기대 결과(6-1): B-06(쿠폰·포인트 상호 비활성) 삭제. 어느 쪽을 골라도 다른 쪽이 비활성화되지 않는다
test('TC-PNT-014 화면에서 쿠폰 선택과 포인트 입력이 서로 비활성화되지 않음(B-06 삭제)', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4]]);
  await page.goto('/#/checkout');
  const radio = (v: string) => page.locator(`#coupon-list input[name=coupon][value="${v}"]`);
  await radio('1').check();
  await expect(radio('1'), '1) 선택됨').toBeChecked();
  await expect(page.locator('#points'), '1)').toBeEnabled();
  await expect(page.locator('#points-all'), '1)').toBeEnabled();
  await radio('').check();
  await expect(page.locator('#points'), '2)').toBeEnabled();
  await expect(page.locator('#points-all'), '2)').toBeEnabled();
  await page.locator('#points').fill('1');
  await expect(page.locator('#points-error'), '3)').toContainText(E_MIN);
  await expect(radio('1'), '3)').toBeEnabled();
  await page.locator('#points').fill('0');
  await expect(radio('1'), '4)').toBeEnabled();
});

// v2 기대 결과(6-1): 함께 보내면 둘 다 적용. (b) 1P는 함께 사용 거절이 아니라 포인트 최소 1,000P로 거절
test('TC-PNT-015 서버: 쿠폰과 포인트를 함께 보내면 둘 다 적용(B-06 삭제)', async ({ as, t }) => {
  const n = await as('normal');
  const a = await n.buy([[6, 4]], { couponId: 1, points: '1000' });
  expect(a.status, `(a) ${JSON.stringify(a.body)}`).toBe(201);
  const ao = a.body.order;
  expect({ d: ao.couponDiscount, p: ao.pointsUsed, fee: ao.shippingFee, total: ao.total, earn: ao.earnPoints }, '(a) 금액')
    .toEqual({ d: 3000, p: 1000, fee: 3000, total: 19000, earn: 160 });
  const meA = await n.me();
  expect(meA.points, '(a) 보유').toBe(4000);
  expect(meA.coupons.map((c: any) => c.id), '(a) 정액 쿠폰 사용 처리').not.toContain(1);
  await t.reset();
  const b = await n.buy([[6, 4]], { couponId: 1, points: '1' });
  expect(b.status, '(b)').toBeGreaterThanOrEqual(400);
  expect(b.body.error, '(b)').toBe('포인트를 사용할 수 없습니다 (최소 1,000P)');
  expect(b.body.error, '(b) 옛 함께 사용 문구 아님').not.toBe(E_BOTH);
  expect(await n.orders(), '(b) 주문 없음').toEqual([]);
  const meB = await n.me();
  expect(meB.points, '(b) 포인트 변화 없음').toBe(5000);
  expect(meB.coupons.map((c: any) => c.id), '(b) 쿠폰 변화 없음').toContain(1);
  expect((await n.product(6)).body.stock, '(b) 재고 변화 없음').toBe(100);
  for (const p of ['0', '']) {
    await t.reset();
    const o = await n.buy([[6, 4]], { couponId: 1, points: p });
    expect(o.status, `"${p}": ${JSON.stringify(o.body)}`).toBe(201);
    expect(o.body.order.couponDiscount).toBe(3000);
    expect(o.body.order.pointsUsed).toBe(0);
  }
});

// v2 기대 결과(6-1): 함께 사용 거절이 없어져 B-08 순서의 첫 번째(장바구니 변경)가 나온다
test('TC-PNT-016 쿠폰·포인트를 함께 보내도 재확인은 장바구니 변경이 먼저', async ({ as }) => {
  const n = await as('normal');
  await n.fill([[6, 4]]);
  const co = await n.openCheckout();
  await n.setQty(6, 5);
  const o = await n.order(co.token, 1, '1000');
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe('장바구니가 변경되었습니다. 다시 확인해 주세요');
  expect(await n.orders(), '주문 없음').toEqual([]);
  const me = await n.me();
  expect(me.points, '포인트 변화 없음').toBe(5000);
  expect(me.coupons.map((c: any) => c.id), '쿠폰 변화 없음').toContain(1);
});

test('TC-PNT-017 적립 예정 포인트: 포인트 사용분 빼고 1% 버림', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  const o = await ui.buyOk([[10, 2]], { points: '1050' });
  // v2 기대 결과(6-1): 무료 배송 기준 40,000원이라 배송비 3,000
  expect(o.shippingFee).toBe(3000);
  expect(o.total).toBe(31950);
  expect(o.earnPoints).toBe(289);
  await page.goto(`/#/complete/${o.orderNo}`);
  await expect(page.locator('#order-earn')).toHaveText('289P');
});

test('TC-PNT-018 적립 예정 포인트: 쿠폰 할인 빼고, 배송비 제외', async ({ as }) => {
  const n = await as('normal');
  const o = await n.buyOk([[6, 4], [15, 1]], { couponId: 1 });
  expect(o.total).toBe(21000);
  expect(o.shippingFee).toBe(3000);
  expect(o.earnPoints).toBe(180);
});

test('TC-PNT-019 주문 시에는 적립하지 않음', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  const o = await ui.buyOk([[6, 4]], { points: '1000' });
  expect((await ui.me()).points).toBe(49000);
  expect(o.earnPoints).toBe(190);
  await page.goto(`/#/complete/${o.orderNo}`);
  await expect(page.locator('#app')).toContainText('적립 예정 포인트');
  await expect(page.locator('#order-earn')).toHaveText('190P');
});

test('TC-PNT-020 주문서를 연 뒤 보유 포인트가 줄면 주문 거절', async ({ as, t }) => {
  await t.points(RICH, 3000);
  const n = await as('rich');
  await n.fill([[6, 4]]);
  const { co } = await q(n, '3000');
  await t.points(RICH, 2999);
  const o = await n.order(co.token, null, '3000');
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe('포인트를 사용할 수 없습니다 (보유 포인트 초과)');
  expect((await n.me()).points).toBe(2999);
  expect((await n.product(6)).body.stock).toBe(100);
  expect((await n.cart()).items.map((i: any) => [i.productId, i.qty])).toEqual([[6, 4]]);
});

test('TC-PNT-021 포인트 한도 50% 1원 경계·버림 19,999/20,000/20,001', async ({ as, t }) => {
  const n = await as('rich');
  const cases: [string, number, number, string, string][] = [
    ['(a)', 19999, 9999, '9999', '10000'], ['(b)', 20000, 10000, '10000', '10001'], ['(c)', 20001, 10000, '10000', '10001']];
  for (const [name, price, limit, okP, ngP] of cases) {
    await t.reset();
    await t.price(15, price);
    await n.fill([[15, 1]]);
    const ok = await q(n, okP);
    expect(ok.body.pointLimit, `${name} 한도`).toBe(limit);
    expect(ok.body.pointsError ?? null, `${name} ${okP}`).toBeFalsy();
    const ng = await q(n, ngP);
    expect(ng.body.pointsError, `${name} ${ngP}`).toBe(E_LIMIT);
    if (name === '(c)') {
      const o = await n.order(ok.co.token, null, '10000');
      expect(o.status, JSON.stringify(o.body)).toBe(201);
      expect(o.body.order.total).toBe(13001);
      expect(o.body.order.earnPoints).toBe(100);
    }
  }
});

test('TC-PNT-022 전액 사용 1원 경계 19,999/20,000/20,001', async ({ page, ui, t }) => {
  await loginPage(page, 'rich');
  for (const [price, v] of [[19999, '9999'], [20000, '10000'], [20001, '10000']] as const) {
    await t.reset();
    await t.price(15, price);
    await ui.fill([[15, 1]]);
    await page.goto('/#/products');
    await useAll(page);
    await expect(page.locator('#points'), String(price)).toHaveValue(v);
    await expect(page.locator('#points-error'), String(price)).toBeEmpty();
  }
});

test('TC-PNT-023 한도가 최소 1,000P와 만나는 곳 1,999/2,000/2,001', async ({ page, ui, t }) => {
  await loginPage(page, 'rich');
  await t.price(15, 1999);
  await ui.fill([[15, 1]]);
  await useAll(page);
  await expect(page.locator('#points'), '(a)').toHaveValue('999');
  await expect(page.locator('#points-error'), '(a)').toContainText(E_MIN);
  await expect(page.locator('#order-btn'), '(a)').toBeDisabled();
  for (const [name, price, total] of [['(b)', 2000, '4,000원'], ['(c)', 2001, '4,001원']] as const) {
    await t.reset();
    await t.price(15, price);
    await ui.fill([[15, 1]]);
    await page.goto('/#/products');
    await useAll(page);
    await expect(page.locator('#points'), name).toHaveValue('1000');
    await expect(page.locator('#amt-total'), name).toHaveText(total);
    await expect(page.locator('#amt-earn'), name).toHaveText('10P');
    await page.locator('#order-btn').click();
    await expect(page, name).toHaveURL(/#\/complete\//);
    await expect(page.locator('#order-total'), name).toHaveText(total);
    await expect(page.locator('#order-earn'), name).toHaveText('10P');
    // 적립을 API로도 확인(검토 3-2 R1-06)
    const no = page.url().split('/').pop()!;
    const d = (await ui.orderDetail(no)).body;
    expect((d.order ?? d).earnPoints, `${name} 적립(API)`).toBe(10);
  }
});

test('TC-PNT-024 적립 1% 버림 경계 99/100/10,099', async ({ as, t }) => {
  const n = await as('new');
  for (const [price, earn, total] of [[99, 0, 3099], [100, 1, 3100], [10099, 100, 13099]] as const) {
    await t.reset();
    await t.price(15, price);
    const o = await n.buyOk([[15, 1]]);
    expect({ earn: o.earnPoints, total: o.total }, String(price)).toEqual({ earn, total });
  }
});
