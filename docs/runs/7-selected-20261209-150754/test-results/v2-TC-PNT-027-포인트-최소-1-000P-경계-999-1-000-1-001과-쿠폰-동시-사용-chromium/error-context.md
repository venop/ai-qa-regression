# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v2.spec.ts >> TC-PNT-027 포인트 최소 1,000P 경계 999/1,000/1,001과 쿠폰 동시 사용
- Location: tests\v2.spec.ts:138:1

# Error details

```
Error: 1001

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 1

  Object {
    "d": 3000,
-   "earn": 159,
+   "earn": 160,
    "fee": 3000,
    "p": 1001,
    "total": 18999,
  }
```

# Test source

```ts
  52  |   const c = await n.remove(1);
  53  |   expect(c.status, `4) DELETE ${JSON.stringify(c.body)}`).toBeLessThan(300);
  54  |   expect(pick(c.body), '4) DELETE /api/cart/1').toBe(text);
  55  | });
  56  | 
  57  | // ── 쿠폰·포인트 경계 ──
  58  | 
  59  | test('TC-CPN-020 쿠폰 최소 주문 금액 1원 경계와 포인트 동시 사용', async ({ as, t }) => {
  60  |   const n = await as('normal');
  61  |   const cases: [string, number, number, any][] = [
  62  |     ['(a) 19,999 정액', 19999, 1, null],
  63  |     ['(b) 20,000 정액', 20000, 1, { d: 3000, limit: 8500, p: 1000, fee: 3000, total: 19000, earn: 160 }],
  64  |     ['(c) 29,999 정률', 29999, 2, null],
  65  |     ['(d) 30,000 정률', 30000, 2, { d: 3000, limit: 13500, p: 1000, fee: 3000, total: 29000, earn: 260 }],
  66  |   ];
  67  |   for (const [name, price, cid, want] of cases) {
  68  |     await t.reset();
  69  |     await t.points(NORMAL, 50000);
  70  |     await t.price(15, price);
  71  |     await n.fill([[15, 1]]);
  72  |     const { co, q } = await openQuote(n, cid, '1000');
  73  |     const o = await n.order(co.token, cid, '1000');
  74  |     if (!want) {
  75  |       expect(String(q.couponError ?? ''), `${name} quote couponError`).toContain('최소 주문 금액 미달');
  76  |       expect(o.status, name).toBeGreaterThanOrEqual(400);
  77  |       expect(o.body.error, name).toBe(O_CPN_MIN);
  78  |       await unchanged(n, name, 50000, cid, null);
  79  |     } else {
  80  |       expect({ ...amt(q), limit: q.pointLimit }, `${name} quote`).toEqual({ d: want.d, p: want.p, fee: want.fee, total: want.total, earn: want.earn, limit: want.limit });
  81  |       expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
  82  |       expect(amt(o.body.order), `${name} 주문`).toEqual({ d: want.d, p: want.p, fee: want.fee, total: want.total, earn: want.earn });
  83  |     }
  84  |   }
  85  | });
  86  | 
  87  | test('TC-PNT-025 쿠폰 할인 후 포인트 한도 1원 경계·버림(정액)', async ({ as, t }) => {
  88  |   const n = await as('normal');
  89  |   // (a) 40,000 + 정액: 한도 18,500
  90  |   await t.points(NORMAL, 50000);
  91  |   await t.price(15, 40000);
  92  |   await n.fill([[15, 1]]);
  93  |   let r = await openQuote(n, 1, '18500');
  94  |   expect(r.q.pointLimit, '(a) 한도').toBe(18500);
  95  |   expect(r.q.pointsError ?? null, '(a) 18,500').toBeFalsy();
  96  |   r = await openQuote(n, 1, '18501');
  97  |   expect(r.q.pointsError, '(a) 18,501').toBe(E_LIMIT);
  98  |   const ng = await n.order(r.co.token, 1, '18501');
  99  |   expect(ng.status, '(a) 18,501 주문').toBeGreaterThanOrEqual(400);
  100 |   expect(ng.body.error, '(a) 18,501 주문').toBe(O_PT_LIMIT);
  101 |   // (b) 40,001 + 정액: 37,001 × 50% = 18,500.5 → 18,500
  102 |   await t.reset();
  103 |   await t.points(NORMAL, 50000);
  104 |   await t.price(15, 40001);
  105 |   await n.fill([[15, 1]]);
  106 |   const ok = await openQuote(n, 1, '18500');
  107 |   expect(ok.q.pointLimit, '(b) 한도').toBe(18500);
  108 |   expect(ok.q.pointsError ?? null, '(b) 18,500').toBeFalsy();
  109 |   const over = await openQuote(n, 1, '18501');
  110 |   expect(over.q.pointsError, '(b) 18,501').toBe(E_LIMIT);
  111 |   const o = await n.order(over.co.token, 1, '18500');
  112 |   expect(o.status, `(b) 주문 ${JSON.stringify(o.body)}`).toBe(201);
  113 |   expect(amt(o.body.order), '(b) 주문').toEqual({ d: 3000, p: 18500, fee: 0, total: 18501, earn: 185 });
  114 | });
  115 | 
  116 | test('TC-PNT-026 정률 쿠폰 할인 버림과 포인트 한도', async ({ as, t }) => {
  117 |   const n = await as('normal');
  118 |   const cases: [string, number, number, string, string][] = [['(a) 33,335', 33335, 15001, '15001', '15002'], ['(b) 33,339', 33339, 15003, '15003', '15004']];
  119 |   for (const [name, price, limit, okP, ngP] of cases) {
  120 |     await t.reset();
  121 |     await t.points(NORMAL, 50000);
  122 |     await t.price(15, price);
  123 |     await n.fill([[15, 1]]);
  124 |     const ok = await openQuote(n, 2, okP);
  125 |     expect(ok.q.couponDiscount, `${name} 할인`).toBe(3333);
  126 |     expect(ok.q.pointLimit, `${name} 한도`).toBe(limit);
  127 |     expect(ok.q.pointsError ?? null, `${name} ${okP}`).toBeFalsy();
  128 |     const ng = await openQuote(n, 2, ngP);
  129 |     expect(ng.q.pointsError, `${name} ${ngP}`).toBe(E_LIMIT);
  130 |     if (price === 33335) {
  131 |       const o = await n.order(ok.co.token, 2, okP);
  132 |       expect(o.status, `${name} 주문 ${JSON.stringify(o.body)}`).toBe(201);
  133 |       expect(amt(o.body.order), `${name} 주문`).toEqual({ d: 3333, p: 15001, fee: 3000, total: 18001, earn: 150 });
  134 |     }
  135 |   }
  136 | });
  137 | 
  138 | test('TC-PNT-027 포인트 최소 1,000P 경계 999/1,000/1,001과 쿠폰 동시 사용', async ({ as, t }) => {
  139 |   const n = await as('normal');
  140 |   await n.fill([[6, 4]]);
  141 |   const a = await openQuote(n, 1, '999');
  142 |   expect(a.q.pointsError, '999 quote').toBe(E_MIN);
  143 |   expect({ d: a.q.couponDiscount, p: a.q.pointsUsed, total: a.q.total }, '999 quote 금액').toEqual({ d: 3000, p: 0, total: 20000 });
  144 |   const ao = await n.order(a.co.token, 1, '999');
  145 |   expect(ao.status, '999 주문').toBeGreaterThanOrEqual(400);
  146 |   expect(ao.body.error, '999 주문').toBe(O_PT_MIN);
  147 |   await unchanged(n, '999', 5000, 1, null);
  148 |   for (const [p, total, earn, held] of [['1000', 19000, 160, 4000], ['1001', 18999, 159, 3999]] as const) {
  149 |     await t.reset();
  150 |     const o = await n.buy([[6, 4]], { couponId: 1, points: p });
  151 |     expect(o.status, `${p}: ${JSON.stringify(o.body)}`).toBe(201);
> 152 |     expect(amt(o.body.order), p).toEqual({ d: 3000, p: Number(p), fee: 3000, total, earn });
      |                                  ^ Error: 1001
  153 |     expect((await n.me()).points, `${p} 보유`).toBe(held);
  154 |   }
  155 | });
  156 | 
  157 | // ── 주문서 화면 ──
  158 | 
  159 | test('TC-PNT-028 쿠폰을 고른 뒤 전액 사용(화면)', async ({ page, ui, t }) => {
  160 |   await t.points(NORMAL, 50000);
  161 |   await loginPage(page, 'normal');
  162 |   await ui.fill([[17, 1], [6, 1]]);
  163 |   await page.goto('/#/checkout');
  164 |   await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  165 |   await expect(page.locator('#amt-coupon')).toHaveText('-3,000원');
  166 |   await page.locator('#points-all').click();
  167 |   await expect(page.locator('#points')).toHaveValue('18500');
  168 |   for (const [sel, v] of [['#amt-coupon', '-3,000원'], ['#amt-points', '-18,500원'], ['#amt-shipping', '0원'], ['#amt-total', '18,500원'], ['#amt-earn', '185P']] as const)
  169 |     await expect(page.locator(sel), sel).toHaveText(v);
  170 |   await expect(page.locator('#points-error')).toBeEmpty();
  171 |   await expect(page.locator('#order-btn')).toBeEnabled();
  172 | });
  173 | 
  174 | test('TC-PNT-029 포인트 입력 뒤 쿠폰 선택·변경 시 한도 재계산(화면)', async ({ page, ui, t }) => {
  175 |   const radio = (v: string) => page.locator(`#coupon-list input[name=coupon][value="${v}"]`);
  176 |   const pts = page.locator('#points'), err = page.locator('#points-error'), btn = page.locator('#order-btn');
  177 |   // (a) 20,000
  178 |   await t.points(NORMAL, 50000);
  179 |   await loginPage(page, 'normal');
  180 |   await ui.fill([[6, 4]]);
  181 |   await page.goto('/#/checkout');
  182 |   await pts.fill('10000');
  183 |   await expect(page.locator('#amt-points'), '(a) 1) 반영').toHaveText('-10,000원');
  184 |   await expect(err, '(a) 1)').toBeEmpty();
  185 |   await expect(btn, '(a) 1)').toBeEnabled();
  186 |   await radio('1').check();
  187 |   await expect(page.locator('#amt-coupon'), '(a) 2) 쿠폰 반영').toHaveText('-3,000원');
  188 |   await expect(pts, '(a) 2) 입력 유지').toHaveValue('10000');
  189 |   await expect(err, '(a) 2)').toContainText(E_LIMIT);
  190 |   await expect(btn, '(a) 2)').toBeDisabled();
  191 |   await radio('').check();
  192 |   await expect(err, '(a) 3)').toBeEmpty();
  193 |   await expect(btn, '(a) 3)').toBeEnabled();
  194 |   await pts.fill('8500');
  195 |   await radio('1').check();
  196 |   await expect(page.locator('#amt-total'), '(a) 4)').toHaveText('11,500원');
  197 |   await expect(err, '(a) 4)').toBeEmpty();
  198 |   await expect(btn, '(a) 4)').toBeEnabled();
  199 |   // (b) 50,000: 정액 한도 23,500 / 정률 한도 22,500
  200 |   await t.reset();
  201 |   await t.points(NORMAL, 50000);
  202 |   await ui.fill([[11, 1]]);
  203 |   await page.goto('/#/products');
  204 |   await page.goto('/#/checkout');
  205 |   await radio('1').check();
  206 |   await expect(page.locator('#amt-coupon'), '(b) 1)').toHaveText('-3,000원');
  207 |   await pts.fill('23500');
  208 |   await expect(page.locator('#amt-points'), '(b) 2) 반영').toHaveText('-23,500원');
  209 |   await expect(err, '(b) 2)').toBeEmpty();
  210 |   await radio('2').check();
  211 |   await expect(page.locator('#amt-coupon'), '(b) 3) 정률 반영').toHaveText('-5,000원');
  212 |   await expect(pts, '(b) 3) 입력 유지').toHaveValue('23500');
  213 |   await expect(err, '(b) 3)').toContainText(E_LIMIT);
  214 |   await expect(btn, '(b) 3)').toBeDisabled();
  215 |   await radio('1').check();
  216 |   await expect(page.locator('#amt-coupon'), '(b) 4) 정액 반영').toHaveText('-3,000원');
  217 |   await expect(err, '(b) 4)').toBeEmpty();
  218 |   await expect(btn, '(b) 4)').toBeEnabled();
  219 | });
  220 | 
  221 | test('TC-PNT-030 적립 예정 포인트: 쿠폰·포인트를 함께 빼고 1% 버림, 구매 확정 때 적립', async ({ as, t }) => {
  222 |   await t.price(15, 25399);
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
```