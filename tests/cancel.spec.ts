import { test, expect, loginPage, runRounds, fireRaw, briefRaw, logRound, installClickCounter, clicksDelivered, type Shop } from './support/shop';

const E_DONE = '이미 취소된 주문입니다';
const E_CONFIRMED = '구매 확정된 주문은 취소할 수 없습니다';
const detail = async (n: Shop, no: string) => { const x = await n.orderDetail(no); expect(x.status).toBe(200); return x.body.order ?? x.body; };

test('TC-CNL-001 결제 완료 주문 취소 → 재고·쿠폰 복원', async ({ as }) => {
  const n = await as('normal');
  const o = await n.buyOk([[1, 2]], { couponId: 1 });
  expect((await n.cancel(o.orderNo)).status).toBe(200);
  expect((await detail(n, o.orderNo)).statusLabel).toBe('취소됨');
  expect((await n.product(1)).body.stock).toBe(50);
  expect((await n.me()).coupons.find((c: any) => c.id === 1)?.statusLabel).toBe('사용 가능');
});

test('TC-CNL-002 포인트 사용 주문 취소 → 포인트 복원', async ({ as }) => {
  const n = await as('rich');
  const o = await n.buyOk([[6, 4]], { points: '10000' });
  expect((await n.me()).points).toBe(40000);
  expect((await n.cancel(o.orderNo)).status).toBe(200);
  expect((await n.me()).points).toBe(50000);
});

test('TC-CNL-003 재고 1 상품 주문 취소 → 품절 해제', async ({ as }) => {
  const n = await as('normal');
  const o = await n.buyOk([[8, 1]]);
  expect((await n.product(8)).body.soldOut).toBe(true);
  expect((await n.cancel(o.orderNo)).status).toBe(200);
  const p = (await n.product(8)).body;
  expect(p.stock).toBe(1);
  expect(p.soldOut).toBe(false);
});

test('TC-CNL-004 취소 가능 시간 경계 167:59:59 / 168:00:00', async ({ as, t }) => {
  const n = await as('normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  let o = await n.buyOk([[1, 1]]);
  await t.clock('2026-12-21T09:59:59+09:00');
  expect((await n.cancel(o.orderNo)).status, '(a) 취소 성공').toBe(200);
  await t.reset();
  await t.clock('2026-12-14T10:00:00+09:00');
  o = await n.buyOk([[1, 1]]);
  await t.clock('2026-12-21T10:00:00+09:00');
  const x = await n.cancel(o.orderNo);
  expect(x.status, '(b)').toBeGreaterThanOrEqual(400);
  expect(x.body.error, '(b)').toBe(E_CONFIRMED);
  expect((await detail(n, o.orderNo)).statusLabel, '(b) 상태').toBe('구매 확정');
  expect((await n.product(1)).body.stock, '(b) 재고').toBe(49);
});

test('TC-CNL-005 구매 확정 주문은 취소 버튼이 없음(화면)', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await t.clock('2026-12-14T10:00:00+09:00');
  const o = await ui.buyOk([[1, 1]]);
  await t.clock('2026-12-21T10:00:00+09:00');
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#order-status')).toContainText('구매 확정');
  await expect(page.locator('#cancel-btn')).toHaveCount(0);
});

test('TC-CNL-006 취소된 주문 다시 취소', async ({ page, ui }) => {
  await loginPage(page, 'rich');
  const o = await ui.buyOk([[6, 4]], { points: '1000' });
  expect((await ui.cancel(o.orderNo)).status).toBe(200);
  const x = await ui.cancel(o.orderNo);
  expect(x.status, '1)').toBeGreaterThanOrEqual(400);
  expect(x.body.error, '1)').toBe(E_DONE);
  expect((await ui.product(6)).body.stock, '2) 재고').toBe(100);
  expect((await ui.me()).points, '2) 포인트').toBe(50000);
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#order-status')).toContainText('취소됨');
  await expect(page.locator('#cancel-btn'), '3)').toHaveCount(0);
});

test('TC-CNL-007 취소 동시 요청(연타 API)', async ({ as, t, runDir }, info) => {
  test.setTimeout(180_000);
  const n = await as('normal');
  // 의도한 경우: 같은 요청 5개라 결과 종류는 하나(성공 1건 + "이미 취소" 4건). 어느 요청이 성공했는지는 로그에 남긴다
  const OK = '1건 취소·4건 이미 취소';
  await runRounds(info, runDir, {
    outcomes: [OK],
    round: async () => {
      await t.reset();
      const o = await n.buyOk([[1, 2]], { couponId: 1 });
      const f = await fireRaw(Array.from({ length: 5 }, (_, k) => ({ label: `요청${k + 1}`, shop: n, method: 'POST', path: `/api/orders/${o.orderNo}/cancel` })));
      const st = f.results.map(r => r.status);
      const ok = st.filter(s => s === 200).length === 1 && f.results.filter(r => r.status !== 200).every(r => r.body?.error === E_DONE);
      return {
        overlapped: f.overlapped,
        outcome: ok ? OK : '기타',
        log: { lastSent: +f.lastSent.toFixed(3), firstResp: +f.firstResp.toFixed(3), sendOrder: f.results.map(r => r.label), results: briefRaw(f.results), winnerSlot: st.indexOf(200) },
        check: async () => {
          const st = f.results.map(r => r.status);
          expect(st.filter(s => s === 200).length, `성공 1건 ${st}`).toBe(1);
          for (const r of f.results.filter(r => r.status !== 200)) expect(r.body.error).toBe(E_DONE);
          expect((await n.product(1)).body.stock, '재고 50').toBe(50);
          expect((await n.me()).coupons.filter((c: any) => c.id === 1).length, '쿠폰 1장').toBe(1);
        },
      };
    },
  });
});

test('TC-CNL-008 취소 확인 버튼 연타(화면)', async ({ page, ui, runDir }, info) => {
  await loginPage(page, 'rich');
  const o = await ui.buyOk([[6, 4]], { points: '1000' });
  expect((await ui.me()).points).toBe(49000);
  const t0 = Date.now();
  const reqs: number[] = [];
  const resps: { at: number; status: number; body: string }[] = [];
  const clicks: { at: number; target: string }[] = [];
  const isCancel = (u: string) => new URL(u).pathname === `/api/orders/${o.orderNo}/cancel`;
  page.on('request', r => { if (r.method() === 'POST' && isCancel(r.url())) reqs.push(Date.now() - t0); });
  page.on('response', async r => { if (r.request().method() === 'POST' && isCancel(r.url())) resps.push({ at: Date.now() - t0, status: r.status(), body: await r.text().catch(() => '') }); });
  let release!: () => void;
  const held = new Promise<void>(res => { release = res; });
  await page.route(`**/api/orders/${o.orderNo}/cancel`, async route => { await held; await route.continue(); });
  await page.goto(`/#/orders/${o.orderNo}`);
  await installClickCounter(page, ['#cancel-confirm', '#cancel-btn']);
  await page.locator('#cancel-btn').click();
  const confirm = page.locator('#cancel-confirm');
  await confirm.click();
  clicks.push({ at: Date.now() - t0, target: 'cancel-confirm(click)' });
  for (let i = 0; i < 4; i++) {
    const target = (await confirm.count()) ? confirm : page.locator('#cancel-btn');
    const name = (await confirm.count()) ? 'cancel-confirm' : 'cancel-btn';
    if (await target.count()) { await target.dispatchEvent('click'); clicks.push({ at: Date.now() - t0, target: `${name}(dispatchEvent)` }); }
  }
  await page.waitForTimeout(300);
  const delivered = await clicksDelivered(page);
  release();
  await expect.poll(() => resps.length, { message: '응답 수신' }).toBe(reqs.length);
  await page.unrouteAll({ behavior: 'wait' });
  const me = await ui.me();
  const d = await detail(ui, o.orderNo);
  const stock = (await ui.product(6)).body.stock;
  logRound(runDir, info, { tc: 'TC-CNL-008', clicks, deliveredClicks: delivered, cancelRequestsAt: reqs, responses: resps, points: me.points, status: d.statusLabel, stock });
  expect(clicks.length, '추가 클릭 4번을 보냈다').toBe(5);
  expect(d.statusLabel).toBe('취소됨');
  expect(me.points, '정확히 1,000만 복원').toBe(50000);
  expect(stock, 'id6 재고').toBe(100);
  const ok = resps.filter(r => r.status === 200);
  expect(ok.length, '성공 응답 1건').toBe(1);
  for (const r of resps.filter(r => r.status !== 200)) expect(JSON.parse(r.body).error).toBe(E_DONE);
});

test('TC-CNL-009 취소 전 복원 내용 확인창', async ({ page, ui, as }) => {
  const cases = [['(a)', 'normal', { couponId: 1 }, '정액 쿠폰', '0P'], ['(b)', 'rich', { points: '10000' }, '없음', '10,000P']] as const;
  for (const [name, acc, opt, cpnText, ptText] of cases) {
    const s = await as(acc);
    const o = await s.buyOk([[6, 4]], opt as any);
    const prev = (await detail(s, o.orderNo)).cancelPreview;
    await page.context().clearCookies();
    await loginPage(page, acc);
    await page.goto(`/#/orders/${o.orderNo}`);
    await page.locator('#cancel-btn').click();
    await expect(page.locator('#restore-coupon'), `${name} 쿠폰`).toContainText(cpnText);
    await expect(page.locator('#restore-points'), `${name} 포인트`).toHaveText(ptText);
    expect(prev, `${name} cancelPreview`).toBeTruthy();
    const prevCoupon = prev.coupon ? (prev.coupon.name ?? prev.coupon) : '없음';
    expect(String(prevCoupon), `${name} cancelPreview 쿠폰`).toContain(cpnText);
    expect(prev.points, `${name} cancelPreview 포인트`).toBe(Number(ptText.replace(/[^0-9]/g, '')));
    await page.locator('#cancel-close').click();
    await expect(page.locator('.modal[role=dialog]')).toHaveCount(0);
    expect((await detail(s, o.orderNo)).statusLabel, `${name} 상태 유지`).toBe('결제 완료');
  }
});

test('TC-CNL-010 만료된 쿠폰 복원 안내', async ({ page, ui, t }) => {
  const cid = await t.coupon('new@minishop.test', 'fixed', '2026-12-31');
  await loginPage(page, 'new');
  await t.clock('2026-12-31T10:00:00+09:00');
  const o = await ui.buyOk([[6, 4]], { couponId: cid });
  await t.clock('2027-01-01T00:00:00+09:00');
  await page.goto(`/#/orders/${o.orderNo}`);
  await page.locator('#cancel-btn').click();
  const modal = page.locator('.modal[role=dialog]');
  await expect(modal.locator('#restore-coupon')).toContainText('정액 쿠폰');
  await expect(modal).toContainText(/기간 만료|쓸 수 없/);
});

test('TC-CNL-011 부분 취소 없음', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  const o = await ui.buyOk([[1, 1], [6, 1]]);
  await page.goto(`/#/orders/${o.orderNo}`);
  await expect(page.locator('#cancel-btn')).toHaveCount(1);
  await expect(page.locator('#app button')).toHaveCount(1);
  await expect(page.locator('#app input[type=checkbox]')).toHaveCount(0);
});

test('TC-CNL-012 다른 계정 주문 취소', async ({ as }) => {
  const r = await as('rich');
  const o = await r.buyOk([[1, 1]]);
  const n = await as('normal');
  const x = await n.cancel(o.orderNo);
  expect(x.status).toBe(404);
  expect(x.body.error).toBe('주문을 찾을 수 없습니다');
  expect((await detail(r, o.orderNo)).statusLabel).toBe('결제 완료');
});
