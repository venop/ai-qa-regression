import { test, expect, loginPage, runRounds, fireRaw, briefRaw, rotate, logRound, installClickCounter, clicksDelivered, type Shop } from './support/shop';

const E_STOCK = '재고가 부족합니다';
const E_CHANGED = '장바구니가 변경되었습니다. 다시 확인해 주세요';
const E_TOKEN = '주문서 정보가 없습니다. 장바구니에서 다시 주문해 주세요';
const NORMAL = 'normal@minishop.test';
const detail = async (n: Shop, no: string) => { const x = await n.orderDetail(no); expect(x.status, `상세 ${no}`).toBe(200); return x.body.order ?? x.body; };
const cartOf = async (n: Shop) => (await n.cart()).items.map((i: any) => [i.productId, i.qty]);

test('TC-ORD-001 주문서 금액 항목 표시', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4], [15, 1]]);
  await page.goto('/#/checkout');
  // 값은 TC 기대 결과, 표시 형식(원·P·부호)은 화면 형식(tc/README.md "화면 표시 형식"). 정확히 일치로 본다(검토 3-2 R1-03)
  for (const [sel, v] of [['#amt-subtotal', '21,000원'], ['#amt-coupon', '-0원'], ['#amt-points', '-0원'], ['#amt-shipping', '3,000원'], ['#amt-total', '24,000원'], ['#amt-earn', '210P']] as const)
    await expect(page.locator(sel), sel).toHaveText(v);
});

test('TC-ORD-002 쿠폰·포인트를 바꾸면 모든 항목 재계산', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4], [15, 1]]);
  await page.goto('/#/checkout');
  const chk = async (label: string, d: string, p: string, total: string, earn: string) => {
    await expect(page.locator('#amt-coupon'), `${label} 할인`).toHaveText(d);
    await expect(page.locator('#amt-points'), `${label} 포인트`).toHaveText(p);
    await expect(page.locator('#amt-total'), `${label} 결제`).toHaveText(total);
    await expect(page.locator('#amt-earn'), `${label} 적립`).toHaveText(earn);
    await expect(page.locator('#amt-subtotal'), `${label} 상품 합계`).toHaveText('21,000원');
    await expect(page.locator('#amt-shipping'), `${label} 배송비`).toHaveText('3,000원');
  };
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  await chk('1)', '-3,000원', '-0원', '21,000원', '180P');
  await page.locator('#coupon-list input[name=coupon][value=""]').check();
  await chk('2)', '-0원', '-0원', '24,000원', '210P');
  await page.locator('#points').fill('1000');
  await chk('3)', '-0원', '-1,000원', '23,000원', '200P');
});

test('TC-ORD-003 주문서를 연 뒤 재고 부족 → 거절, 아무것도 바뀌지 않음', async ({ as, t }) => {
  const n = await as('rich');
  await n.fill([[1, 5]]);
  const co = await n.openCheckout();
  expect((await n.quote(co.token, null, '2000')).status).toBe(200);
  await t.stock(1, 4);
  const o = await n.order(co.token, null, '2000');
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_STOCK);
  expect((await n.product(1)).body.stock).toBe(4);
  expect((await n.me()).points).toBe(50000);
  expect(await cartOf(n)).toEqual([[1, 5]]);
  expect(await n.orders()).toEqual([]);
});

test('TC-ORD-004 주문서를 연 뒤 장바구니 변경 → 거절', async ({ as }) => {
  const n = await as('normal');
  await n.fill([[1, 2]]);
  const co = await n.openCheckout();
  await n.setQty(1, 3);
  const o = await n.order(co.token);
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_CHANGED);
  expect(await n.orders()).toEqual([]);
});

test('TC-ORD-005 바꿨다가 되돌리면 주문 성공', async ({ as, t }) => {
  const n = await as('normal');
  await n.fill([[1, 2], [6, 1]]);
  let co = await n.openCheckout();
  await n.setQty(1, 3);
  await n.setQty(1, 2);
  const a = await n.order(co.token);
  expect(a.status, `(a) ${JSON.stringify(a.body)}`).toBe(201);
  await t.reset();
  await n.fill([[1, 2], [6, 1]]);
  co = await n.openCheckout();
  await n.remove(6);
  await n.add(6, 1);
  const b = await n.order(co.token);
  expect(b.status, `(b) ${JSON.stringify(b.body)}`).toBe(201);
});

test('TC-ORD-006 다른 탭에서 장바구니 변경(화면)', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 1]]);
  await page.goto('/#/checkout');
  await expect(page.locator('#order-btn')).toBeEnabled();
  const tabB = await page.context().newPage();
  await tabB.goto('/#/products/6');
  await tabB.locator('#add-btn').click();
  await expect(tabB.locator('#add-msg')).not.toBeEmpty();
  await page.bringToFront();
  await page.locator('#order-btn').click();
  await expect(page.locator('#app')).toContainText(E_CHANGED);
  expect(await ui.orders()).toEqual([]);
});

test('TC-ORD-007 실패가 겹치면 장바구니 변경이 재고 부족보다 먼저', async ({ as, t }) => {
  const n = await as('normal');
  await n.fill([[1, 5]]);
  const co = await n.openCheckout();
  await n.add(6, 1);
  await t.stock(1, 4);
  const o = await n.order(co.token);
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_CHANGED);
});

test('TC-ORD-008 재고 부족이 쿠폰보다 먼저', async ({ as, t }) => {
  const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
  const n = await as('new');
  await n.fill([[1, 2]]);
  await t.clock('2026-12-31T23:59:59+09:00');
  const co = await n.openCheckout();
  expect((await n.quote(co.token, cid)).body.couponDiscount).toBe(3000);
  await t.stock(1, 1);
  await t.clock('2027-01-01T00:00:00+09:00');
  const o = await n.order(co.token, cid);
  expect(o.status).toBeGreaterThanOrEqual(400);
  expect(o.body.error).toBe(E_STOCK);
});

/** 주문 본문 */
const orderBody = (token: string, couponId: number | null = null, points = '') => ({ token, couponId, points });
/** 동시 요청 결과의 공통 로그 */
const rawLog = (f: Awaited<ReturnType<typeof fireRaw>>) => ({ lastSent: +f.lastSent.toFixed(3), firstResp: +f.firstResp.toFixed(3), sendOrder: f.results.map(r => r.label), results: briefRaw(f.results) });
/** 201을 받은 요청의 label. 정확히 1건이 아니면 '기타' */
const winner = (f: Awaited<ReturnType<typeof fireRaw>>) => { const w = f.results.filter(r => r.status === 201); return w.length === 1 ? w[0].label : '기타'; };

test('TC-ORD-009 동시 주문: 재고 1, 두 계정 → 하나만 성공', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const nm = await as('normal'), rc = await as('rich');
  // 의도한 경우: 일반이 이기는 경우, 많음이 이기는 경우(각 1회 이상). 회차마다 먼저 보내는 계정을 바꾼다
  await runRounds(info, runDir, {
    outcomes: ['일반 성공', '많음 성공'],
    round: async (i) => {
      await t.reset();
      await nm.fill([[8, 1]]); await rc.fill([[8, 1]]);
      const a = await nm.openCheckout(), b = await rc.openCheckout();
      const f = await fireRaw(rotate([
        { label: '일반', shop: nm, method: 'POST', path: '/api/orders', data: orderBody(a.token, 1) },
        { label: '많음', shop: rc, method: 'POST', path: '/api/orders', data: orderBody(b.token, null, '1000') },
      ], i));
      const rn = f.results.find(r => r.label === '일반')!, rr = f.results.find(r => r.label === '많음')!;
      const w = winner(f);
      return {
        overlapped: f.overlapped,
        outcome: w === '기타' ? '기타' : `${w} 성공`,
        log: rawLog(f),
        check: async () => {
          const ok = [rn, rr].filter(r => r.status === 201);
          expect(ok.length, '성공 1건').toBe(1);
          const fail = rn.status === 201 ? rr : rn;
          expect(fail.body.error, '실패 문구').toBe(E_STOCK);
          expect((await nm.product(8)).body.stock, '재고 0').toBe(0);
          const meN = await nm.me(), meR = await rc.me();
          if (rn.status === 201) {
            expect(meN.coupons.map((c: any) => c.id), '일반 쿠폰 차감').not.toContain(1);
            expect(meR.points, '많음 포인트 그대로').toBe(50000);
            expect(await cartOf(rc), '많음 장바구니 그대로').toEqual([[8, 1]]);
          } else {
            expect(meR.points, '많음 포인트 차감').toBe(49000);
            expect(meN.coupons.find((c: any) => c.id === 1)?.statusLabel, '일반 쿠폰 사용 가능').toBe('사용 가능');
            expect(await cartOf(nm), '일반 장바구니 그대로').toEqual([[8, 1]]);
          }
        },
      };
    },
  });
});

test('TC-ORD-010 동시 주문: 재고 2, 두 계정 각 1개 → 둘 다 성공', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const nm = await as('normal'), rc = await as('rich');
  // 의도한 경우: 어느 계정이 먼저 보내도 둘 다 성공(송신 순서 두 가지 각 1회 이상)
  await runRounds(info, runDir, {
    outcomes: ['일반 먼저·둘 다 성공', '많음 먼저·둘 다 성공'],
    round: async (i) => {
      await t.reset();
      await t.stock(8, 2);
      await nm.fill([[8, 1]]); await rc.fill([[8, 1]]);
      const a = await nm.openCheckout(), b = await rc.openCheckout();
      const f = await fireRaw(rotate([
        { label: '일반', shop: nm, method: 'POST', path: '/api/orders', data: orderBody(a.token) },
        { label: '많음', shop: rc, method: 'POST', path: '/api/orders', data: orderBody(b.token) },
      ], i));
      const both = f.results.every(r => r.status === 201);
      return {
        overlapped: f.overlapped,
        outcome: both ? `${f.results[0].label} 먼저·둘 다 성공` : '기타',
        log: rawLog(f),
        check: async () => {
          expect(f.results.map(r => r.status), '둘 다 201').toEqual([201, 201]);
          expect((await nm.product(8)).body.stock, '재고 0').toBe(0);
        },
      };
    },
  });
});

test('TC-ORD-011 동시 주문: 재고 1, 세 계정 → 1건만 성공', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const labels = ['일반', '많음', '신규'];
  const accs = [await as('normal'), await as('rich'), await as('new')];
  // 의도한 경우: 세 계정이 각각 이기는 경우(각 1회 이상). 회차마다 먼저 보내는 계정을 돌린다
  await runRounds(info, runDir, {
    outcomes: labels.map(l => `${l} 성공`),
    round: async (i) => {
      await t.reset();
      for (const s of accs) await s.fill([[8, 1]]);
      const toks: string[] = [];
      for (const s of accs) toks.push((await s.openCheckout()).token);
      const f = await fireRaw(rotate(accs.map((s, k) => ({ label: labels[k], shop: s, method: 'POST', path: '/api/orders', data: orderBody(toks[k]) })), i));
      const w = winner(f);
      return {
        overlapped: f.overlapped,
        outcome: w === '기타' ? '기타' : `${w} 성공`,
        log: rawLog(f),
        check: async () => {
          expect(f.results.filter(r => r.status === 201).length, '성공 1건').toBe(1);
          const fails = f.results.filter(r => r.status !== 201);
          expect(fails.length, '실패 2건').toBe(2);
          for (const r of fails) expect(r.body.error).toBe(E_STOCK);
          expect((await accs[0].product(8)).body.stock, '재고 0').toBe(0);
        },
      };
    },
  });
});

test('TC-ORD-012 주문 완료 시 재고·쿠폰·포인트·장바구니가 한 번에 처리', async ({ as }) => {
  const n = await as('normal'), r = await as('rich');
  await n.buyOk([[1, 2], [7, 1]], { couponId: 2 });
  expect((await n.product(1)).body.stock, '(a) id1').toBe(48);
  expect((await n.product(7)).body.stock, '(a) id7').toBe(29);
  const me = await n.me();
  expect(me.coupons.map((c: any) => c.id), '(a) 정률 사라짐').not.toContain(2);
  expect(me.points, '(a) 포인트 그대로').toBe(5000);
  expect(await cartOf(n), '(a) 장바구니').toEqual([]);
  await r.buyOk([[6, 4]], { points: '5000' });
  expect((await r.product(6)).body.stock, '(b) id6').toBe(96);
  expect((await r.me()).points, '(b) 보유').toBe(45000);
  expect(await cartOf(r), '(b) 장바구니').toEqual([]);
});

test('TC-ORD-013 주문 번호 형식과 계정 공용 일련번호', async ({ as, t }) => {
  await t.clock('2026-12-14T10:00:00+09:00');
  const n = await as('normal'), r = await as('rich');
  const nos = [(await n.buyOk([[1, 1]])).orderNo, (await r.buyOk([[1, 1]])).orderNo, (await n.buyOk([[1, 1]])).orderNo];
  expect(nos).toEqual(['ORD-20261214-0001', 'ORD-20261214-0002', 'ORD-20261214-0003']);
});

test('TC-ORD-014 reset하면 일련번호 다시 시작', async ({ as, t }) => {
  await t.clock('2026-12-14T10:00:00+09:00');
  const n = await as('normal');
  for (let i = 0; i < 3; i++) await n.buyOk([[1, 1]]);
  await t.reset();
  await t.clock('2026-12-14T10:00:00+09:00');
  expect((await n.buyOk([[1, 1]])).orderNo).toBe('ORD-20261214-0001');
});

test('TC-ORD-015 날짜 경계에서 일련번호 재시작(KST)', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T23:59:59+09:00');
  const a = (await n.buyOk([[1, 1]])).orderNo, b = (await n.buyOk([[1, 1]])).orderNo;
  await t.clock('2026-12-15T00:00:00+09:00');
  const c = (await n.buyOk([[1, 1]])).orderNo;
  expect([a, b, c]).toEqual(['ORD-20261214-0001', 'ORD-20261214-0002', 'ORD-20261215-0001']);
});

test('TC-ORD-016 UTC 15:00Z가 KST 다음 날로 번호 부여', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T14:59:59Z');
  expect((await n.buyOk([[1, 1]])).orderNo, '(a)').toBe('ORD-20261214-0001');
  await t.clock('2026-12-14T15:00:00Z');
  expect((await n.buyOk([[1, 1]])).orderNo, '(b)').toBe('ORD-20261215-0001');
});

test('TC-ORD-017 일련번호 9999 다음은 10000', async ({ as, t, runDir }, info) => {
  test.setTimeout(20 * 60_000);
  await t.stock(15, 20000);
  await t.clock('2026-12-14T10:00:00+09:00');
  const n = await as('normal');
  const one = async () => {
    expect((await n.add(15, 1)).status).toBeLessThan(300);
    const co = await n.openCheckout();
    const o = await n.order(co.token);
    expect(o.status, JSON.stringify(o.body)).toBe(201);
    return o.body.order.orderNo as string;
  };
  // 1) 시범 100건으로 1만 건 예상 시간 계산
  const t0 = performance.now();
  for (let i = 0; i < 100; i++) await one();
  const per = (performance.now() - t0) / 100;
  const est = `시범 100건 ${(per * 100 / 1000).toFixed(1)}초, 건당 ${per.toFixed(1)}ms → 1만 건 예상 ${(per * 10000 / 1000).toFixed(0)}초`;
  info.annotations.push({ type: 'estimate', description: est });
  logRound(runDir, info, { tc: 'TC-ORD-017', step: 'trial', count: 100, msPerOrder: per, estimateSec: per * 10 });
  // 2) 나머지 주문
  let no9999 = '', no10000 = '';
  for (let i = 101; i <= 10000; i++) {
    const no = await one();
    if (i === 9999) no9999 = no;
    if (i === 10000) no10000 = no;
  }
  logRound(runDir, info, { tc: 'TC-ORD-017', step: 'done', totalSec: (performance.now() - t0) / 1000, no9999, no10000 });
  expect(no9999).toBe('ORD-20261214-9999');
  expect(no10000).toBe('ORD-20261214-10000');
});

test('TC-ORD-018 같은 토큰으로 다시 요청하면 같은 주문', async ({ as }) => {
  const n = await as('rich');
  await n.fill([[1, 1]]);
  const co = await n.openCheckout();
  const a = await n.order(co.token, null, '1000');
  const b = await n.order(co.token, null, '1000');
  expect(a.status).toBe(201);
  expect(b.status).toBe(200);
  expect(b.body.order.orderNo).toBe(a.body.order.orderNo);
  expect((await n.orders()).length).toBe(1);
  expect((await n.product(1)).body.stock).toBe(49);
  expect((await n.me()).points).toBe(49000);
});

test('TC-ORD-019 같은 토큰 동시 요청(연타 API)', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const n = await as('rich');
  // 의도한 경우: 같은 요청 5개라 결과 종류는 하나(201 1건 + 200 4건, 같은 주문 번호). 어느 요청이 201인지는 로그에 남긴다
  const OK = '1건 생성·4건 같은 주문';
  await runRounds(info, runDir, {
    outcomes: [OK],
    round: async () => {
      await t.reset();
      await n.fill([[1, 1]]);
      const co = await n.openCheckout();
      const f = await fireRaw(Array.from({ length: 5 }, (_, k) => ({ label: `요청${k + 1}`, shop: n, method: 'POST', path: '/api/orders', data: orderBody(co.token, null, '1000') })));
      const st = f.results.map(r => r.status);
      const same = new Set(f.results.map(r => r.body?.order?.orderNo)).size === 1;
      return {
        overlapped: f.overlapped,
        outcome: st.filter(s => s === 201).length === 1 && st.filter(s => s === 200).length === 4 && same ? OK : '기타',
        log: { ...rawLog(f), winnerSlot: f.results.findIndex(r => r.status === 201) },
        check: async () => {
          const st = f.results.map(r => r.status);
          expect(st.filter(s => s === 201).length, `201 한 건 ${st}`).toBe(1);
          expect(st.filter(s => s === 200).length, `나머지 200 ${st}`).toBe(4);
          expect(new Set(f.results.map(r => r.body?.order?.orderNo)).size, '같은 주문 번호').toBe(1);
          expect((await n.orders()).length, '주문 1건').toBe(1);
          expect((await n.product(1)).body.stock, '재고 49').toBe(49);
          expect((await n.me()).points, '보유 49,000').toBe(49000);
        },
      };
    },
  });
});

test('TC-ORD-020 주문하기 연타(화면)', async ({ page, ui, runDir }, info) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 1]]);
  const reqs: number[] = [];
  const clicks: { at: number; how: string }[] = [];
  const t0 = Date.now();
  page.on('request', r => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/orders') reqs.push(Date.now() - t0); });
  let release!: () => void;
  const held = new Promise<void>(res => { release = res; });
  await page.route('**/api/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await held;
    await route.continue();
  });
  await page.goto('/#/checkout');
  const btn = page.locator('#order-btn');
  await expect(btn).toBeEnabled();
  await installClickCounter(page, ['#order-btn']);
  await btn.click();
  clicks.push({ at: Date.now() - t0, how: 'click' });
  await expect(btn, '3) 처리 중 비활성').toBeDisabled();
  for (let i = 0; i < 4; i++) {
    await btn.dispatchEvent('click');
    clicks.push({ at: Date.now() - t0, how: 'dispatchEvent' });
  }
  await page.waitForTimeout(300);
  const delivered = await clicksDelivered(page); // 완료 화면으로 바뀌기 전에 읽는다
  release();
  await expect(page).toHaveURL(/#\/complete\//);
  await page.unrouteAll({ behavior: 'wait' });
  const orders = await ui.orders();
  const stock = (await ui.product(1)).body.stock;
  logRound(runDir, info, { tc: 'TC-ORD-020', clicks, deliveredClicks: delivered, postOrderRequestsAt: reqs, orders: orders.length, stock });
  expect(clicks.length, '보낸 클릭 5번 기록').toBe(5);
  expect(reqs.length, '보낸 주문 요청 1건').toBe(1);
  expect(orders.length, '주문 1건').toBe(1);
  expect(stock, 'id1 재고 49').toBe(49);
});

test('TC-ORD-021 같은 토큰 재요청에 다른 쿠폰·포인트 값', async ({ as }) => {
  const n = await as('normal');
  await n.fill([[6, 4]]);
  const co = await n.openCheckout();
  const a = await n.order(co.token, 1);
  expect(a.status).toBe(201);
  const b = await n.order(co.token, null, '');
  expect(b.status, '같은 토큰 재요청은 200').toBe(200);
  expect(b.body.order?.orderNo).toBe(a.body.order.orderNo);
  expect(b.body.order?.couponDiscount).toBe(3000);
  expect((await n.orders()).length).toBe(1);
});

test('TC-ORD-022 같은 계정 두 주문서 동시 주문 → 1건만', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const n = await as('rich');
  // 의도한 경우: 토큰 A가 이기는 경우, B가 이기는 경우(각 1회 이상). 회차마다 먼저 보내는 토큰을 바꾼다
  await runRounds(info, runDir, {
    outcomes: ['A 성공', 'B 성공'],
    round: async (i) => {
      await t.reset();
      await n.fill([[1, 2]]);
      const A = (await n.openCheckout()).token, B = (await n.openCheckout()).token;
      const f = await fireRaw(rotate([
        { label: 'A', shop: n, method: 'POST', path: '/api/orders', data: orderBody(A, null, '1000') },
        { label: 'B', shop: n, method: 'POST', path: '/api/orders', data: orderBody(B, null, '1000') },
      ], i));
      const w = winner(f);
      return {
        overlapped: f.overlapped,
        outcome: w === '기타' ? '기타' : `${w} 성공`,
        log: rawLog(f),
        check: async () => {
          expect(f.results.filter(r => r.status === 201).length, '201 한 건').toBe(1);
          const other = f.results.find(r => r.status !== 201);
          expect(other?.body?.error, '다른 쪽 문구').toBe(E_CHANGED);
          expect((await n.orders()).length, '주문 1건').toBe(1);
          expect((await n.product(1)).body.stock, '재고 48').toBe(48);
          expect((await n.me()).points, '보유 49,000').toBe(49000);
        },
      };
    },
  });
});

test('TC-ORD-023 모르는 토큰·다른 계정 토큰', async ({ as }) => {
  const r = await as('rich');
  await r.fill([[1, 1]]);
  const rt = (await r.openCheckout()).token;
  const n = await as('normal');
  await n.fill([[6, 1]]);
  for (const tok of ['없는토큰', rt]) {
    const o = await n.order(tok);
    expect(o.status, tok).toBeGreaterThanOrEqual(400);
    expect(o.body.error, tok).toBe(E_TOKEN);
  }
});

test('TC-ORD-024 실패한 주문서 토큰으로 다시 주문', async ({ as, t }) => {
  const n = await as('normal');
  await n.fill([[1, 5]]);
  const co = await n.openCheckout();
  await t.stock(1, 4);
  const a = await n.order(co.token);
  expect(a.body.error, '2)').toBe(E_STOCK);
  await t.stock(1, 50);
  const b = await n.order(co.token);
  expect(b.status, `3) ${JSON.stringify(b.body)}`).toBe(201);
  expect((await n.orders()).length).toBe(1);
  expect((await n.product(1)).body.stock).toBe(45);
});

/** 일반 계정 21,000원 주문(쿠폰·포인트 없음) */
async function order21000(n: Shop) { return n.buyOk([[6, 4], [15, 1]]); }

test('TC-ORD-025 구매 확정 경계 167:59:59 / 168:00:00 / 168:00:01', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await order21000(n);
  expect(o.earnPoints).toBe(210);
  for (const [name, now, label, pts] of [['(a)', '2026-12-21T09:59:59+09:00', '결제 완료', 5000], ['(b)', '2026-12-21T10:00:00+09:00', '구매 확정', 5210], ['(c)', '2026-12-21T10:00:01+09:00', '구매 확정', 5210]] as const) {
    await t.clock(now);
    expect((await detail(n, o.orderNo)).statusLabel, name).toBe(label);
    expect((await n.me()).points, name).toBe(pts);
  }
});

test('TC-ORD-026 확정 후 시각을 되돌려도 결제 완료로 돌아가지 않음', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await order21000(n);
  await t.clock('2026-12-21T10:00:00+09:00');
  expect((await detail(n, o.orderNo)).statusLabel).toBe('구매 확정');
  expect((await n.me()).points).toBe(5210);
  await t.clock('2026-12-20T10:00:00+09:00');
  expect((await detail(n, o.orderNo)).statusLabel).toBe('구매 확정');
  expect((await n.me()).points).toBe(5210);
});

test('TC-ORD-027 조회 시점의 상태 표시(화면)', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await order21000(ui);
  const row = page.locator(`tr[data-order-no="${o.orderNo}"]`);
  await page.goto('/#/orders');
  await expect(row, '1) 목록').toContainText('결제 완료');
  await page.goto('/#/me');
  await expect(page.locator('#my-points'), '1) 내 정보').toHaveText('5,000P');
  await t.clock('2026-12-21T10:00:00+09:00');
  await page.goto('/#/orders');
  await page.reload();
  await expect(row, '3) 목록').toContainText('구매 확정');
  await page.goto('/#/me');
  await page.reload();
  await expect(page.locator('#my-points'), '3) 내 정보').toHaveText('5,210P');
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#order-status')).toContainText('구매 확정');
  const amounts = page.locator('table.amounts');
  await expect(amounts).toContainText('적립 포인트');
  await expect(amounts).not.toContainText('적립 예정');
  await expect(amounts.locator('tr', { hasText: '적립 포인트' })).toContainText('210');
});

test('TC-ORD-028 취소된 주문은 168시간이 지나도 확정·적립 안 됨', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await order21000(n);
  expect((await n.cancel(o.orderNo)).status).toBe(200);
  await t.clock('2026-12-21T10:00:00+09:00');
  expect((await detail(n, o.orderNo)).statusLabel).toBe('취소됨');
  expect((await n.me()).points).toBe(5000);
});

test('TC-ORD-029 주문마다 자기 주문 시각 기준으로 확정', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const A = (await n.buyOk([[1, 1]])).orderNo;
  await t.clock('2026-12-14T11:00:00+09:00');
  const B = (await n.buyOk([[1, 1]])).orderNo;
  await t.clock('2026-12-21T10:00:00+09:00');
  expect([(await detail(n, A)).statusLabel, (await detail(n, B)).statusLabel], '3)').toEqual(['구매 확정', '결제 완료']);
  await t.clock('2026-12-21T11:00:00+09:00');
  expect([(await detail(n, A)).statusLabel, (await detail(n, B)).statusLabel], '4)').toEqual(['구매 확정', '구매 확정']);
});

test('TC-ORD-030 주문 완료 화면 표시', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[6, 4], [15, 1]]);
  await page.goto('/#/checkout');
  await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  await page.locator('#order-btn').click();
  await expect(page).toHaveURL(/#\/complete\/ORD-\d{8}-\d{4,}$/);
  await expect(page.locator('#order-no')).toHaveText(/^ORD-\d{8}-\d{4,}$/);
  await expect(page.locator('#order-total')).toHaveText('21,000원');
  await expect(page.locator('#app')).toContainText('적립 예정 포인트');
  await expect(page.locator('#order-earn')).toHaveText('180P');
});
