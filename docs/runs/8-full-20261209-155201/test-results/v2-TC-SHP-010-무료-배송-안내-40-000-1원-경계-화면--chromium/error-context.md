# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v2.spec.ts >> TC-SHP-010 무료 배송 안내 40,000 1원 경계(화면)
- Location: tests\v2.spec.ts:249:1

# Error details

```
Error: 39999

expect(locator).toContainText(expected) failed

Locator: locator('#app')
Timeout: 5000ms
Expected pattern: /(^|[^\d,])1원 더 담으면 무료 배송/
Received string:  "
    주문서
    주문 상품·····
      상품가격수량금액
      극세사 수건39,999원139,999원··········
      쿠폰
      쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
       사용 안 함보유한 쿠폰이 없습니다.·················
      포인트
      보유 0P · 사용 한도 19,999P · 1,000P 이상부터 사용················
        전액 사용························
      결제 금액·······
      상품 합계39,999원
      쿠폰 할인-0원
      포인트 사용-0원
      배송비3,000원
      결제 금액42,999원
      적립 예정 포인트399P·················
    주문하기"

Call log:
  - 39999 locator('#app') with timeout 5000ms
  - waiting for locator('#app')
    14 × locator resolved to <main id="app" aria-live="polite">…</main>
       - unexpected value "
    주문서
    주문 상품
    
      상품가격수량금액
      극세사 수건39,999원139,999원
    
    
      쿠폰
      쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
       사용 안 함보유한 쿠폰이 없습니다.
      
    
    
      포인트
      보유 0P · 사용 한도 19,999P · 1,000P 이상부터 사용
      
        
        전액 사용
      
      
    
    
      결제 금액
      
      상품 합계39,999원
      쿠폰 할인-0원
      포인트 사용-0원
      배송비3,000원
      결제 금액42,999원
      적립 예정 포인트399P
      
    
    
    주문하기"

```

```yaml
- main:
  - heading "주문서" [level=1]
  - heading "주문 상품" [level=2]
  - table:
    - rowgroup:
      - row "상품 가격 수량 금액":
        - columnheader "상품"
        - columnheader "가격"
        - columnheader "수량"
        - columnheader "금액"
    - rowgroup:
      - row "극세사 수건 39,999원 1 39,999원":
        - cell "극세사 수건"
        - cell "39,999원"
        - cell "1"
        - cell "39,999원"
  - heading "쿠폰" [level=2]
  - paragraph: 쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
  - radio "사용 안 함" [checked]
  - text: 사용 안 함
  - paragraph: 보유한 쿠폰이 없습니다.
  - heading "포인트" [level=2]
  - paragraph: 보유 0P · 사용 한도 19,999P · 1,000P 이상부터 사용
  - textbox "사용할 포인트"
  - button "전액 사용"
  - heading "결제 금액" [level=2]
  - table:
    - rowgroup:
      - row "상품 합계 39,999원":
        - cell "상품 합계"
        - cell "39,999원"
      - row "쿠폰 할인 -0원":
        - cell "쿠폰 할인"
        - cell "-0원"
      - row "포인트 사용 -0원":
        - cell "포인트 사용"
        - cell "-0원"
      - row "배송비 3,000원":
        - cell "배송비"
        - cell "3,000원"
      - row "결제 금액 42,999원":
        - cell "결제 금액"
        - cell "42,999원"
      - row "적립 예정 포인트 399P":
        - cell "적립 예정 포인트"
        - cell "399P"
  - button "주문하기"
```

# Test source

```ts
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
  253 |     await t.price(15, price);
  254 |     await ui.fill([[15, 1]]);
  255 |     await page.goto('/#/products');
  256 |     await page.goto('/#/checkout');
  257 |     await expect(page.locator('#amt-shipping'), String(price)).toHaveText(fee);
> 258 |     if (text) await expect(page.locator('#app'), String(price)).toContainText(text);
      |                                                                 ^ Error: 39999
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
```