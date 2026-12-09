# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v2.spec.ts >> TC-CNL-014 쿠폰·포인트를 함께 쓴 주문의 완료·상세·취소 확인창·내 정보 표시(화면)
- Location: tests\v2.spec.ts:371:1

# Error details

```
Error: 4) 보유 포인트

expect(locator).toHaveText(expected) failed

Locator:  locator('#my-points')
Expected: "5,000P"
Received: "0P"
Timeout:  5000ms

Call log:
  - 4) 보유 포인트 locator('#my-points') with timeout 5000ms
  - waiting for locator('#my-points')
    14 × locator resolved to <strong id="my-points">0P</strong>
       - unexpected value "0P"

```

```yaml
- strong: 0P
```

# Test source

```ts
  298 |   await t.reset();
  299 |   const cid = await t.coupon(NEW, 'fixed', '2026-12-31');
  300 |   await t.points(NEW, 3000);
  301 |   await t.clock('2026-12-31T23:59:59+09:00');
  302 |   const m = await as('new');
  303 |   await m.fill([[6, 4]]);
  304 |   const r = await openQuote(m, cid, '3000');
  305 |   expect(r.q.couponError ?? null, '(c) quote 쿠폰 오류 없음').toBeFalsy();
  306 |   expect(r.q.pointsError ?? null, '(c) quote 포인트 오류 없음').toBeFalsy();
  307 |   await t.points(NEW, 2999);
  308 |   await t.clock('2027-01-01T00:00:00+09:00');
  309 |   const c = await m.order(r.co.token, cid, '3000');
  310 |   expect(c.status, '(c)').toBeGreaterThanOrEqual(400);
  311 |   expect(c.body.error, '(c)').toBe(O_CPN_EXP);
  312 |   await unchanged(m, '(c)', 2999, cid, [[6, 4]]);
  313 | });
  314 | 
  315 | test('TC-ORD-032 주문서 계산(quote)에서 쿠폰 오류와 포인트 오류가 겹칠 때 표시', async ({ as, t }) => {
  316 |   // QV-01 결정(2026-12-09): 쿠폰이 실패하면 쿠폰 할인 0으로 한도를 계산하고, 포인트 오류가 있으면 쿠폰 오류와 함께 표시
  317 |   const pick = (q: any) => ({ cpnMin: String(q.couponError ?? '').includes('최소 주문 금액 미달'), err: q.pointsError || null, limit: q.pointLimit, canOrder: q.canOrder });
  318 |   const n = await as('normal');
  319 |   // (a) 보유 5,000P, 15,000P
  320 |   await t.price(15, 19999);
  321 |   await n.fill([[15, 1]]);
  322 |   const a = await openQuote(n, 1, '15000');
  323 |   expect(pick(a.q), '(a) 15000').toEqual({ cpnMin: true, err: '보유 포인트 초과', limit: 9999, canOrder: false });
  324 |   // (b)(c) 보유 20,000P: 한도 9,999(쿠폰 할인 0 기준) 경계
  325 |   await t.reset();
  326 |   await t.price(15, 19999);
  327 |   await t.points(NORMAL, 20000);
  328 |   await n.fill([[15, 1]]);
  329 |   const co = await n.openCheckout();
  330 |   const b = await n.quote(co.token, 1, '9999');
  331 |   expect(b.status, `(b) ${JSON.stringify(b.body)}`).toBe(200);
  332 |   expect(pick(b.body), '(b) 9999').toEqual({ cpnMin: true, err: null, limit: 9999, canOrder: false });
  333 |   const c = await n.quote(co.token, 1, '10000');
  334 |   expect(c.status, `(c) ${JSON.stringify(c.body)}`).toBe(200);
  335 |   expect(pick(c.body), '(c) 10000').toEqual({ cpnMin: true, err: E_LIMIT, limit: 9999, canOrder: false });
  336 | });
  337 | 
  338 | // ── 취소 ──
  339 | 
  340 | test('TC-CNL-013 쿠폰·포인트를 함께 쓴 주문 취소 → 둘 다 복원', async ({ as, t }) => {
  341 |   // (a) 초기 쿠폰
  342 |   const n = await as('normal');
  343 |   const o = await n.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  344 |   expect({ total: o.total, earn: o.earnPoints }, '(a) 주문').toEqual({ total: 15000, earn: 120 });
  345 |   let me = await n.me();
  346 |   expect(me.points, '(a) 주문 뒤 보유').toBe(0);
  347 |   expect(me.coupons.map((c: any) => c.id), '(a) 주문 뒤 쿠폰').not.toContain(1);
  348 |   expect((await n.product(6)).body.stock, '(a) 주문 뒤 재고').toBe(96);
  349 |   expect((await n.cancel(o.orderNo)).status, '(a) 취소').toBe(200);
  350 |   expect((await detail(n, o.orderNo)).statusLabel, '(a) 상태').toBe('취소됨');
  351 |   me = await n.me();
  352 |   expect(me.points, '(a) 취소 뒤 보유').toBe(5000);
  353 |   expect(me.coupons.find((c: any) => c.id === 1)?.statusLabel, '(a) 취소 뒤 쿠폰').toBe('사용 가능');
  354 |   expect((await n.product(6)).body.stock, '(a) 취소 뒤 재고').toBe(100);
  355 |   const again = await n.buy([[6, 4]], { couponId: 1, points: '5000' });
  356 |   expect(again.status, `(a) 다시 주문 ${JSON.stringify(again.body)}`).toBe(201);
  357 |   // (b) 만료된 지급 쿠폰
  358 |   await t.reset();
  359 |   const cid = await t.coupon(NEW, 'fixed', '2026-12-31');
  360 |   await t.points(NEW, 5000);
  361 |   await t.clock('2026-12-31T10:00:00+09:00');
  362 |   const m = await as('new');
  363 |   const ob = await m.buyOk([[6, 4]], { couponId: cid, points: '5000' });
  364 |   await t.clock('2027-01-01T00:00:00+09:00');
  365 |   expect((await m.cancel(ob.orderNo)).status, '(b) 취소').toBe(200);
  366 |   me = await m.me();
  367 |   expect(me.points, '(b) 보유').toBe(5000);
  368 |   expect(me.coupons.find((c: any) => c.id === cid)?.statusLabel, '(b) 쿠폰').toBe('기간 만료');
  369 | });
  370 | 
  371 | test('TC-CNL-014 쿠폰·포인트를 함께 쓴 주문의 완료·상세·취소 확인창·내 정보 표시(화면)', async ({ page, ui }) => {
  372 |   await loginPage(page, 'normal');
  373 |   const o = await ui.buyOk([[6, 4]], { couponId: 1, points: '5000' });
  374 |   // 1) 완료
  375 |   await page.goto(`/#/complete/${o.orderNo}`);
  376 |   await expect(page.locator('#order-total'), '1) 결제').toHaveText('15,000원');
  377 |   await expect(page.locator('#order-earn'), '1) 적립').toHaveText('120P');
  378 |   // 2) 상세 금액표
  379 |   await page.goto(`/#/orders/${o.orderNo}`);
  380 |   const rows = page.locator('table.amounts tr');
  381 |   const want: [string, string][] = [['상품 합계', '20,000원'], ['쿠폰 할인', '-3,000원'], ['포인트 사용', '-5,000원'], ['배송비', '3,000원'], ['결제 금액', '15,000원'], ['적립 예정 포인트', '120P']];
  382 |   await expect(rows, '2) 금액표 행 수').toHaveCount(want.length);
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
> 398 |   await expect(page.locator('#my-points'), '4) 보유 포인트').toHaveText('5,000P');
      |                                                         ^ Error: 4) 보유 포인트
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
  483 |   expect(o.status, '3) 주문').toBeGreaterThanOrEqual(400);
  484 |   expect(o.body.error, '3) 주문').toBe(O_PT_LIMIT);
  485 |   await unchanged(n, '3)', 50000, 1, null);
  486 | });
  487 | 
```