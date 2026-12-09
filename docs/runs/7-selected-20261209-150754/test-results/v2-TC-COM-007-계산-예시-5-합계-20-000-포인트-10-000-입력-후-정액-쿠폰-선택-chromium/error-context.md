# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v2.spec.ts >> TC-COM-007 계산 예시 5: 합계 20,000, 포인트 10,000 입력 후 정액 쿠폰 선택
- Location: tests\v2.spec.ts:471:1

# Error details

```
Error: 3) 주문

expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 400
Received:    201
```

# Test source

```ts
  383 |   for (const [i, [label, v]] of want.entries()) {
  384 |     await expect(rows.nth(i).locator('td').nth(0), `2) ${i + 1}행 항목명`).toContainText(label);
  385 |     await expect(rows.nth(i).locator('td').nth(1), `2) ${label}`).toHaveText(v);
  386 |   }
  387 |   // 3) 취소 확인창
  388 |   const prev = (await detail(ui, o.orderNo)).cancelPreview;
  389 |   expect(String(prev?.coupon?.name ?? prev?.coupon ?? ''), '3) cancelPreview 쿠폰').toContain('정액 쿠폰');
  390 |   expect(prev?.points, '3) cancelPreview 포인트').toBe(5000);
  391 |   await page.locator('#cancel-btn').click();
  392 |   await expect(page.locator('#restore-coupon'), '3) 복원 쿠폰').toContainText('정액 쿠폰');
  393 |   await expect(page.locator('#restore-points'), '3) 복원 포인트').toHaveText('5,000P');
  394 |   // 4) 확인 → 내 정보
  395 |   await page.locator('#cancel-confirm').click();
  396 |   await expect.poll(async () => (await detail(ui, o.orderNo)).statusLabel, { message: '4) 상태' }).toBe('취소됨');
  397 |   await page.goto('/#/me');
  398 |   await expect(page.locator('#my-points'), '4) 보유 포인트').toHaveText('5,000P');
  399 |   const me = await ui.me();
  400 |   const idx = me.coupons.findIndex((c: any) => c.id === 1);
  401 |   expect(idx, '4) 정액 쿠폰 보유').toBeGreaterThanOrEqual(0);
  402 |   const row = page.locator('#app table tbody tr').nth(idx);
  403 |   await expect(row, '4) 정액 쿠폰 이름').toContainText('정액 쿠폰');
  404 |   await expect(row, '4) 정액 쿠폰 상태').toContainText('사용 가능');
  405 | });
  406 | 
  407 | test('TC-CNL-015 쿠폰·포인트를 함께 쓴 주문을 다시 취소해도 한 번만 복원', async ({ as }) => {
  408 |   const n = await as('normal');
  409 |   const o = await n.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  410 |   expect((await n.cancel(o.orderNo)).status, '첫 취소').toBe(200);
  411 |   const x = await n.cancel(o.orderNo);
  412 |   expect(x.status, '1)').toBeGreaterThanOrEqual(400);
  413 |   expect(x.body.error, '1)').toBe(E_DONE);
  414 |   const me = await n.me();
  415 |   expect(me.points, '2) 보유').toBe(5000);
  416 |   const fixed = me.coupons.filter((c: any) => c.id === 1);
  417 |   expect(fixed.length, '2) 정액 쿠폰 1장').toBe(1);
  418 |   expect(fixed[0].statusLabel, '2) 정액 쿠폰 상태').toBe('사용 가능');
  419 |   expect((await n.product(6)).body.stock, '2) 재고').toBe(100);
  420 | });
  421 | 
  422 | // ── 계산 예시 (docs/spec/v2-changes.md 3장) ──
  423 | 
  424 | /** 쿠폰을 고른 뒤 maxUsablePoints(전액 사용 값)로 quote·주문 */
  425 | async function exampleAllPoints(n: Shop, couponId: number, wantMax: number, want: ReturnType<typeof amt>, wantLimit: number) {
  426 |   const co = await n.openCheckout();
  427 |   const q1 = (await n.quote(co.token, couponId, '')).body;
  428 |   expect({ max: q1.maxUsablePoints, limit: q1.pointLimit }, '1) 전액 사용 값').toEqual({ max: wantMax, limit: wantLimit });
  429 |   const pts = String(q1.maxUsablePoints);
  430 |   const q2 = (await n.quote(co.token, couponId, pts)).body;
  431 |   expect(q2.pointsError ?? null, '2) quote 오류 없음').toBeFalsy();
  432 |   expect({ ...amt(q2), limit: q2.pointLimit }, '2) quote').toEqual({ ...want, limit: wantLimit });
  433 |   const o = await n.order(co.token, couponId, pts);
  434 |   expect(o.status, `2) 주문 ${JSON.stringify(o.body)}`).toBe(201);
  435 |   expect(amt(o.body.order), '2) 주문').toEqual(want);
  436 | }
  437 | 
  438 | test('TC-COM-003 계산 예시 1: 합계 40,000 + 정액 쿠폰 + 포인트 전액', async ({ as, t }) => {
  439 |   await t.points(NORMAL, 50000);
  440 |   const n = await as('normal');
  441 |   await n.fill([[17, 1], [6, 1]]);
  442 |   await exampleAllPoints(n, 1, 18500, { d: 3000, p: 18500, fee: 0, total: 18500, earn: 185 }, 18500);
  443 | });
  444 | 
  445 | test('TC-COM-004 계산 예시 2: 합계 39,999 + 정률 쿠폰 + 포인트 전액', async ({ as, t }) => {
  446 |   await t.points(NORMAL, 50000);
  447 |   await t.price(15, 39999);
  448 |   const n = await as('normal');
  449 |   await n.fill([[15, 1]]);
  450 |   await exampleAllPoints(n, 2, 18000, { d: 3999, p: 18000, fee: 3000, total: 21000, earn: 180 }, 18000);
  451 | });
  452 | 
  453 | test('TC-COM-005 계산 예시 3: 합계 35,000 + 포인트 1,000(v1.1에서는 무료 배송)', async ({ as }) => {
  454 |   const n = await as('rich');
  455 |   await n.fill([[17, 1]]);
  456 |   const { co, q } = await openQuote(n, null, '1000');
  457 |   const want = { d: 0, p: 1000, fee: 3000, total: 37000, earn: 340 };
  458 |   expect({ ...amt(q), limit: q.pointLimit }, 'quote').toEqual({ ...want, limit: 17500 });
  459 |   const o = await n.order(co.token, null, '1000');
  460 |   expect(o.status, JSON.stringify(o.body)).toBe(201);
  461 |   expect(amt(o.body.order), '주문').toEqual(want);
  462 | });
  463 | 
  464 | test('TC-COM-006 계산 예시 4: 합계 60,000 + 정률 쿠폰(최대 할인) + 포인트 전액', async ({ as, t }) => {
  465 |   await t.points(NORMAL, 50000);
  466 |   const n = await as('normal');
  467 |   await n.fill([[2, 1], [14, 1]]);
  468 |   await exampleAllPoints(n, 2, 27500, { d: 5000, p: 27500, fee: 0, total: 27500, earn: 275 }, 27500);
  469 | });
  470 | 
  471 | test('TC-COM-007 계산 예시 5: 합계 20,000, 포인트 10,000 입력 후 정액 쿠폰 선택', async ({ as, t }) => {
  472 |   await t.points(NORMAL, 50000);
  473 |   const n = await as('normal');
  474 |   await n.fill([[6, 4]]);
  475 |   const co = await n.openCheckout();
  476 |   const q1 = (await n.quote(co.token, null, '10000')).body;
  477 |   expect(q1.pointLimit, '1) 한도').toBe(10000);
  478 |   expect(q1.pointsError ?? null, '1) 오류 없음').toBeFalsy();
  479 |   const q2 = (await n.quote(co.token, 1, '10000')).body;
  480 |   expect({ d: q2.couponDiscount, limit: q2.pointLimit, err: q2.pointsError, canOrder: q2.canOrder, p: q2.pointsUsed, total: q2.total }, '2) 쿠폰 선택 후')
  481 |     .toEqual({ d: 3000, limit: 8500, err: E_LIMIT, canOrder: false, p: 0, total: 20000 });
  482 |   const o = await n.order(co.token, 1, '10000');
> 483 |   expect(o.status, '3) 주문').toBeGreaterThanOrEqual(400);
      |                             ^ Error: 3) 주문
  484 |   expect(o.body.error, '3) 주문').toBe(O_PT_LIMIT);
  485 |   await unchanged(n, '3)', 50000, 1, null);
  486 | });
  487 | 
```