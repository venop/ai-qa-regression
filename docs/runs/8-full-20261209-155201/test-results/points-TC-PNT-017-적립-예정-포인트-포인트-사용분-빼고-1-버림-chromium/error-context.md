# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: points.spec.ts >> TC-PNT-017 적립 예정 포인트: 포인트 사용분 빼고 1% 버림
- Location: tests\points.spec.ts:279:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 289
Received: 290
```

# Test source

```ts
  185 |   const n = await as('rich');
  186 |   for (const p of ['', '0']) {
  187 |     await t.reset();
  188 |     await n.fill([[6, 4]]);
  189 |     const { co, body } = await q(n, p);
  190 |     expect(body.pointsError ?? null, `"${p}"`).toBeFalsy();
  191 |     expect(body.pointsUsed).toBe(0);
  192 |     expect(body.total).toBe(23000);
  193 |     const o = await n.order(co.token, null, p);
  194 |     expect(o.status, `"${p}": ${JSON.stringify(o.body)}`).toBe(201);
  195 |     expect(o.body.order.total).toBe(23000);
  196 |   }
  197 | });
  198 | 
  199 | test('TC-PNT-013 쉼표·공백·앞자리 0이 들어간 입력', async ({ as }) => {
  200 |   const n = await as('rich');
  201 |   await n.fill([[6, 4]]);
  202 |   for (const p of [' 1000 ', '01000']) {
  203 |     const { body } = await q(n, p);
  204 |     expect(body.pointsError ?? null, `"${p}"`).toBeFalsy();
  205 |     expect(body.pointsUsed, `"${p}"`).toBe(1000);
  206 |     expect(body.total, `"${p}"`).toBe(22000);
  207 |   }
  208 |   const { body } = await q(n, '1,000');
  209 |   expect(body.pointsError).toBe(E_MIN);
  210 |   expect(body.pointsUsed).toBe(0);
  211 |   expect(body.total).toBe(23000);
  212 | });
  213 | 
  214 | // v2 기대 결과(6-1): B-06(쿠폰·포인트 상호 비활성) 삭제. 어느 쪽을 골라도 다른 쪽이 비활성화되지 않는다
  215 | test('TC-PNT-014 화면에서 쿠폰 선택과 포인트 입력이 서로 비활성화되지 않음(B-06 삭제)', async ({ page, ui }) => {
  216 |   await loginPage(page, 'normal');
  217 |   await ui.fill([[6, 4]]);
  218 |   await page.goto('/#/checkout');
  219 |   const radio = (v: string) => page.locator(`#coupon-list input[name=coupon][value="${v}"]`);
  220 |   await radio('1').check();
  221 |   await expect(radio('1'), '1) 선택됨').toBeChecked();
  222 |   await expect(page.locator('#points'), '1)').toBeEnabled();
  223 |   await expect(page.locator('#points-all'), '1)').toBeEnabled();
  224 |   await radio('').check();
  225 |   await expect(page.locator('#points'), '2)').toBeEnabled();
  226 |   await expect(page.locator('#points-all'), '2)').toBeEnabled();
  227 |   await page.locator('#points').fill('1');
  228 |   await expect(page.locator('#points-error'), '3)').toContainText(E_MIN);
  229 |   await expect(radio('1'), '3)').toBeEnabled();
  230 |   await page.locator('#points').fill('0');
  231 |   await expect(radio('1'), '4)').toBeEnabled();
  232 | });
  233 | 
  234 | // v2 기대 결과(6-1): 함께 보내면 둘 다 적용. (b) 1P는 함께 사용 거절이 아니라 포인트 최소 1,000P로 거절
  235 | test('TC-PNT-015 서버: 쿠폰과 포인트를 함께 보내면 둘 다 적용(B-06 삭제)', async ({ as, t }) => {
  236 |   const n = await as('normal');
  237 |   const a = await n.buy([[6, 4]], { couponId: 1, points: '1000' });
  238 |   expect(a.status, `(a) ${JSON.stringify(a.body)}`).toBe(201);
  239 |   const ao = a.body.order;
  240 |   expect({ d: ao.couponDiscount, p: ao.pointsUsed, fee: ao.shippingFee, total: ao.total, earn: ao.earnPoints }, '(a) 금액')
  241 |     .toEqual({ d: 3000, p: 1000, fee: 3000, total: 19000, earn: 160 });
  242 |   const meA = await n.me();
  243 |   expect(meA.points, '(a) 보유').toBe(4000);
  244 |   expect(meA.coupons.map((c: any) => c.id), '(a) 정액 쿠폰 사용 처리').not.toContain(1);
  245 |   await t.reset();
  246 |   const b = await n.buy([[6, 4]], { couponId: 1, points: '1' });
  247 |   expect(b.status, '(b)').toBeGreaterThanOrEqual(400);
  248 |   expect(b.body.error, '(b)').toBe('포인트를 사용할 수 없습니다 (최소 1,000P)');
  249 |   expect(b.body.error, '(b) 옛 함께 사용 문구 아님').not.toBe(E_BOTH);
  250 |   expect(await n.orders(), '(b) 주문 없음').toEqual([]);
  251 |   const meB = await n.me();
  252 |   expect(meB.points, '(b) 포인트 변화 없음').toBe(5000);
  253 |   expect(meB.coupons.map((c: any) => c.id), '(b) 쿠폰 변화 없음').toContain(1);
  254 |   expect((await n.product(6)).body.stock, '(b) 재고 변화 없음').toBe(100);
  255 |   for (const p of ['0', '']) {
  256 |     await t.reset();
  257 |     const o = await n.buy([[6, 4]], { couponId: 1, points: p });
  258 |     expect(o.status, `"${p}": ${JSON.stringify(o.body)}`).toBe(201);
  259 |     expect(o.body.order.couponDiscount).toBe(3000);
  260 |     expect(o.body.order.pointsUsed).toBe(0);
  261 |   }
  262 | });
  263 | 
  264 | // v2 기대 결과(6-1): 함께 사용 거절이 없어져 B-08 순서의 첫 번째(장바구니 변경)가 나온다
  265 | test('TC-PNT-016 쿠폰·포인트를 함께 보내도 재확인은 장바구니 변경이 먼저', async ({ as }) => {
  266 |   const n = await as('normal');
  267 |   await n.fill([[6, 4]]);
  268 |   const co = await n.openCheckout();
  269 |   await n.setQty(6, 5);
  270 |   const o = await n.order(co.token, 1, '1000');
  271 |   expect(o.status).toBeGreaterThanOrEqual(400);
  272 |   expect(o.body.error).toBe('장바구니가 변경되었습니다. 다시 확인해 주세요');
  273 |   expect(await n.orders(), '주문 없음').toEqual([]);
  274 |   const me = await n.me();
  275 |   expect(me.points, '포인트 변화 없음').toBe(5000);
  276 |   expect(me.coupons.map((c: any) => c.id), '쿠폰 변화 없음').toContain(1);
  277 | });
  278 | 
  279 | test('TC-PNT-017 적립 예정 포인트: 포인트 사용분 빼고 1% 버림', async ({ page, ui }) => {
  280 |   await loginPage(page, 'rich');
  281 |   const o = await ui.buyOk([[10, 2]], { points: '1050' });
  282 |   // v2 기대 결과(6-1): 무료 배송 기준 40,000원이라 배송비 3,000
  283 |   expect(o.shippingFee).toBe(3000);
  284 |   expect(o.total).toBe(31950);
> 285 |   expect(o.earnPoints).toBe(289);
      |                        ^ Error: expect(received).toBe(expected) // Object.is equality
  286 |   await page.goto(`/#/complete/${o.orderNo}`);
  287 |   await expect(page.locator('#order-earn')).toHaveText('289P');
  288 | });
  289 | 
  290 | test('TC-PNT-018 적립 예정 포인트: 쿠폰 할인 빼고, 배송비 제외', async ({ as }) => {
  291 |   const n = await as('normal');
  292 |   const o = await n.buyOk([[6, 4], [15, 1]], { couponId: 1 });
  293 |   expect(o.total).toBe(21000);
  294 |   expect(o.shippingFee).toBe(3000);
  295 |   expect(o.earnPoints).toBe(180);
  296 | });
  297 | 
  298 | test('TC-PNT-019 주문 시에는 적립하지 않음', async ({ page, ui }) => {
  299 |   await loginPage(page, 'rich');
  300 |   const o = await ui.buyOk([[6, 4]], { points: '1000' });
  301 |   expect((await ui.me()).points).toBe(49000);
  302 |   expect(o.earnPoints).toBe(190);
  303 |   await page.goto(`/#/complete/${o.orderNo}`);
  304 |   await expect(page.locator('#app')).toContainText('적립 예정 포인트');
  305 |   await expect(page.locator('#order-earn')).toHaveText('190P');
  306 | });
  307 | 
  308 | test('TC-PNT-020 주문서를 연 뒤 보유 포인트가 줄면 주문 거절', async ({ as, t }) => {
  309 |   await t.points(RICH, 3000);
  310 |   const n = await as('rich');
  311 |   await n.fill([[6, 4]]);
  312 |   const { co } = await q(n, '3000');
  313 |   await t.points(RICH, 2999);
  314 |   const o = await n.order(co.token, null, '3000');
  315 |   expect(o.status).toBeGreaterThanOrEqual(400);
  316 |   expect(o.body.error).toBe('포인트를 사용할 수 없습니다 (보유 포인트 초과)');
  317 |   expect((await n.me()).points).toBe(2999);
  318 |   expect((await n.product(6)).body.stock).toBe(100);
  319 |   expect((await n.cart()).items.map((i: any) => [i.productId, i.qty])).toEqual([[6, 4]]);
  320 | });
  321 | 
  322 | test('TC-PNT-021 포인트 한도 50% 1원 경계·버림 19,999/20,000/20,001', async ({ as, t }) => {
  323 |   const n = await as('rich');
  324 |   const cases: [string, number, number, string, string][] = [
  325 |     ['(a)', 19999, 9999, '9999', '10000'], ['(b)', 20000, 10000, '10000', '10001'], ['(c)', 20001, 10000, '10000', '10001']];
  326 |   for (const [name, price, limit, okP, ngP] of cases) {
  327 |     await t.reset();
  328 |     await t.price(15, price);
  329 |     await n.fill([[15, 1]]);
  330 |     const ok = await q(n, okP);
  331 |     expect(ok.body.pointLimit, `${name} 한도`).toBe(limit);
  332 |     expect(ok.body.pointsError ?? null, `${name} ${okP}`).toBeFalsy();
  333 |     const ng = await q(n, ngP);
  334 |     expect(ng.body.pointsError, `${name} ${ngP}`).toBe(E_LIMIT);
  335 |     if (name === '(c)') {
  336 |       const o = await n.order(ok.co.token, null, '10000');
  337 |       expect(o.status, JSON.stringify(o.body)).toBe(201);
  338 |       expect(o.body.order.total).toBe(13001);
  339 |       expect(o.body.order.earnPoints).toBe(100);
  340 |     }
  341 |   }
  342 | });
  343 | 
  344 | test('TC-PNT-022 전액 사용 1원 경계 19,999/20,000/20,001', async ({ page, ui, t }) => {
  345 |   await loginPage(page, 'rich');
  346 |   for (const [price, v] of [[19999, '9999'], [20000, '10000'], [20001, '10000']] as const) {
  347 |     await t.reset();
  348 |     await t.price(15, price);
  349 |     await ui.fill([[15, 1]]);
  350 |     await page.goto('/#/products');
  351 |     await useAll(page);
  352 |     await expect(page.locator('#points'), String(price)).toHaveValue(v);
  353 |     await expect(page.locator('#points-error'), String(price)).toBeEmpty();
  354 |   }
  355 | });
  356 | 
  357 | test('TC-PNT-023 한도가 최소 1,000P와 만나는 곳 1,999/2,000/2,001', async ({ page, ui, t }) => {
  358 |   await loginPage(page, 'rich');
  359 |   await t.price(15, 1999);
  360 |   await ui.fill([[15, 1]]);
  361 |   await useAll(page);
  362 |   await expect(page.locator('#points'), '(a)').toHaveValue('999');
  363 |   await expect(page.locator('#points-error'), '(a)').toContainText(E_MIN);
  364 |   await expect(page.locator('#order-btn'), '(a)').toBeDisabled();
  365 |   for (const [name, price, total] of [['(b)', 2000, '4,000원'], ['(c)', 2001, '4,001원']] as const) {
  366 |     await t.reset();
  367 |     await t.price(15, price);
  368 |     await ui.fill([[15, 1]]);
  369 |     await page.goto('/#/products');
  370 |     await useAll(page);
  371 |     await expect(page.locator('#points'), name).toHaveValue('1000');
  372 |     await expect(page.locator('#amt-total'), name).toHaveText(total);
  373 |     await expect(page.locator('#amt-earn'), name).toHaveText('10P');
  374 |     await page.locator('#order-btn').click();
  375 |     await expect(page, name).toHaveURL(/#\/complete\//);
  376 |     await expect(page.locator('#order-total'), name).toHaveText(total);
  377 |     await expect(page.locator('#order-earn'), name).toHaveText('10P');
  378 |     // 적립을 API로도 확인(검토 3-2 R1-06)
  379 |     const no = page.url().split('/').pop()!;
  380 |     const d = (await ui.orderDetail(no)).body;
  381 |     expect((d.order ?? d).earnPoints, `${name} 적립(API)`).toBe(10);
  382 |   }
  383 | });
  384 | 
  385 | test('TC-PNT-024 적립 1% 버림 경계 99/100/10,099', async ({ as, t }) => {
```