# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v2.spec.ts >> TC-ORD-032 주문서 계산(quote)에서 쿠폰 오류와 포인트 오류가 겹칠 때 표시
- Location: tests\v2.spec.ts:315:1

# Error details

```
Error: (a) 15000

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 1

  Object {
    "canOrder": false,
    "cpnMin": true,
-   "err": "보유 포인트 초과",
+   "err": "사용 한도 초과",
    "limit": 9999,
  }
```

# Test source

```ts
  223 |   await t.clock('2026-12-14T10:00:00+09:00');
  224 |   const n = await as('normal');
  225 |   const o = await n.buyOk([[15, 1]], { couponId: 1, points: '1000' });
  226 |   expect(amt(o), '1) 주문').toEqual({ d: 3000, p: 1000, fee: 3000, total: 24399, earn: 213 });
  227 |   expect((await n.me()).points, '2) 주문 때 적립 없음').toBe(4000);
  228 |   await t.clock('2026-12-21T10:00:00+09:00');
  229 |   expect((await detail(n, o.orderNo)).statusLabel, '4) 상태').toBe('구매 확정');
  230 |   expect((await n.me()).points, '4) 확정 후 보유').toBe(4213);
  231 | });
  232 | 
  233 | // ── 배송비 ──
  234 | 
  235 | test('TC-SHP-009 무료 배송 40,000 1원 경계 39,999/40,000/40,001', async ({ as, t }) => {
  236 |   const n = await as('new');
  237 |   for (const [price, fee, total, earn] of [[39999, 3000, 42999, 399], [40000, 0, 40000, 400], [40001, 0, 40001, 400]] as const) {
  238 |     await t.reset();
  239 |     await t.price(15, price);
  240 |     await n.fill([[15, 1]]);
  241 |     const co = await n.openCheckout();
  242 |     expect({ fee: co.shippingFee, total: co.total, earn: co.earnPoints }, `${price} 주문서`).toEqual({ fee, total, earn });
  243 |     const o = await n.order(co.token);
  244 |     expect(o.status, `${price} ${JSON.stringify(o.body)}`).toBe(201);
  245 |     expect({ fee: o.body.order.shippingFee, total: o.body.order.total, earn: o.body.order.earnPoints }, `${price} 주문`).toEqual({ fee, total, earn });
  246 |   }
  247 | });
  248 | 
  249 | test('TC-SHP-010 무료 배송 안내 40,000 1원 경계(화면)', async ({ page, ui, t }) => {
  250 |   await loginPage(page, 'new');
  251 |   for (const [price, text, fee] of [[39999, notice('1'), '3,000원'], [40000, null, '0원'], [40001, null, '0원']] as const) {
  252 |     await t.reset();
  253 |     await t.price(15, price);
  254 |     await ui.fill([[15, 1]]);
  255 |     await page.goto('/#/products');
  256 |     await page.goto('/#/checkout');
  257 |     await expect(page.locator('#amt-shipping'), String(price)).toHaveText(fee);
  258 |     if (text) await expect(page.locator('#app'), String(price)).toContainText(text);
  259 |     else await expect(page.locator('#app'), String(price)).not.toContainText('더 담으면 무료 배송');
  260 |   }
  261 | });
  262 | 
  263 | test('TC-SHP-011 쿠폰·포인트를 함께 써서 할인 뒤 금액이 40,000 아래여도 배송비는 할인 전 상품 합계 기준', async ({ as, t }) => {
  264 |   const n = await as('normal');
  265 |   for (const [name, price, want] of [['(a) 40,000', 40000, { d: 3000, p: 5000, fee: 0, total: 32000, earn: 320 }], ['(b) 39,999', 39999, { d: 3000, p: 5000, fee: 3000, total: 34999, earn: 319 }]] as const) {
  266 |     await t.reset();
  267 |     await t.price(15, price);
  268 |     await n.fill([[15, 1]]);
  269 |     const { co, q } = await openQuote(n, 1, '5000');
  270 |     expect(amt(q), `${name} quote`).toEqual(want);
  271 |     const o = await n.order(co.token, 1, '5000');
  272 |     expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
  273 |     expect(amt(o.body.order), `${name} 주문`).toEqual(want);
  274 |   }
  275 | });
  276 | 
  277 | // ── 주문 재확인 ──
  278 | 
  279 | test('TC-ORD-031 재확인에서 쿠폰이 실패하면 쿠폰 오류만 표시', async ({ as, t }) => {
  280 |   const n = await as('normal');
  281 |   // (a) 최소 주문 금액 미달 + 포인트 15,000(보유 5,000·한도 모두 넘음)
  282 |   await t.price(15, 19999);
  283 |   await n.fill([[15, 1]]);
  284 |   let co = await n.openCheckout();
  285 |   const a = await n.order(co.token, 1, '15000');
  286 |   expect(a.status, '(a)').toBeGreaterThanOrEqual(400);
  287 |   expect(a.body.error, '(a)').toBe(O_CPN_MIN);
  288 |   await unchanged(n, '(a)', 5000, 1, [[15, 1]]);
  289 |   // (b) 보유하지 않은 쿠폰 + 포인트 999
  290 |   await t.reset();
  291 |   await n.fill([[6, 4]]);
  292 |   co = await n.openCheckout();
  293 |   const b = await n.order(co.token, 999, '999');
  294 |   expect(b.status, '(b)').toBeGreaterThanOrEqual(400);
  295 |   expect(b.body.error, '(b)').toBe(O_CPN_NOT);
  296 |   await unchanged(n, '(b)', 5000, 1, [[6, 4]]);
  297 |   // (c) 주문서를 연 뒤 쿠폰 만료 + 보유 포인트 감소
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
> 323 |   expect(pick(a.q), '(a) 15000').toEqual({ cpnMin: true, err: '보유 포인트 초과', limit: 9999, canOrder: false });
      |                                  ^ Error: (a) 15000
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
```