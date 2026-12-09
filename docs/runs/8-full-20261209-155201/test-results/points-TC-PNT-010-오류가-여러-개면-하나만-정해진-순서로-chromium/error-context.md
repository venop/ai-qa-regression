# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: points.spec.ts >> TC-PNT-010 오류가 여러 개면 하나만, 정해진 순서로
- Location: tests\points.spec.ts:164:1

# Error details

```
Error: (b)

expect(received).toBe(expected) // Object.is equality

Expected: "보유 포인트 초과"
Received: "사용 한도 초과"
```

# Test source

```ts
  71  |   expect(x.body.pointLimit).toBe(10000);
  72  |   expect(x.body.pointsError).toContain(E_LIMIT);
  73  |   const o = await n.order(x.co.token, null, '10001');
  74  |   expect(o.status).toBeGreaterThanOrEqual(400);
  75  |   expect(o.body.error).toContain(E_LIMIT);
  76  | });
  77  | 
  78  | /** 화면: 장바구니를 채우고 주문서에서 전액 사용 */
  79  | async function useAll(page: import('@playwright/test').Page) {
  80  |   // 같은 해시로 goto하면 화면이 다시 그려지지 않으므로 다른 화면을 거친다
  81  |   await page.goto('/#/products');
  82  |   await page.goto('/#/checkout');
  83  |   await expect(page.locator('#points-all')).toBeVisible();
  84  |   await page.locator('#points-all').click();
  85  | }
  86  | 
  87  | test('TC-PNT-004 전액 사용: 보유 < 한도', async ({ page, ui }) => {
  88  |   await loginPage(page, 'normal');
  89  |   await ui.fill([[6, 4]]);
  90  |   await useAll(page);
  91  |   await expect(page.locator('#points')).toHaveValue('5000');
  92  |   await expect(page.locator('#amt-total')).toHaveText('18,000원');
  93  | });
  94  | 
  95  | test('TC-PNT-005 전액 사용: 보유 > 한도', async ({ page, ui }) => {
  96  |   await loginPage(page, 'rich');
  97  |   await ui.fill([[6, 4]]);
  98  |   await useAll(page);
  99  |   await expect(page.locator('#points')).toHaveValue('10000');
  100 |   await expect(page.locator('#amt-total')).toHaveText('13,000원');
  101 | });
  102 | 
  103 | test('TC-PNT-006 전액 사용: 보유 = 한도', async ({ page, ui, t }) => {
  104 |   await t.points(RICH, 10000);
  105 |   await loginPage(page, 'rich');
  106 |   await ui.fill([[6, 4]]);
  107 |   await useAll(page);
  108 |   await expect(page.locator('#points')).toHaveValue('10000');
  109 |   await expect(page.locator('#amt-total')).toHaveText('13,000원');
  110 |   await expect(page.locator('#points-error')).toBeEmpty();
  111 | });
  112 | 
  113 | test('TC-PNT-007 전액 사용 값이 1,000 미만', async ({ page, ui, t }) => {
  114 |   await loginPage(page, 'rich');
  115 |   await t.points(RICH, 999);
  116 |   await ui.fill([[6, 4]]);
  117 |   await useAll(page);
  118 |   await expect(page.locator('#points'), '(a)').toHaveValue('999');
  119 |   await expect(page.locator('#points-error'), '(a)').toContainText(E_MIN);
  120 |   await expect(page.locator('#order-btn'), '(a)').toBeDisabled();
  121 |   await t.points(RICH, 50000);
  122 |   await ui.fill([[15, 1]]);
  123 |   await useAll(page);
  124 |   await expect(page.locator('#points'), '(b)').toHaveValue('500');
  125 |   await expect(page.locator('#points-error'), '(b)').toContainText(E_MIN);
  126 |   await expect(page.locator('#order-btn'), '(b)').toBeDisabled();
  127 | });
  128 | 
  129 | test('TC-PNT-008 한도가 최소값과 같을 때(상품 합계 2,000)', async ({ page, ui }) => {
  130 |   await loginPage(page, 'rich');
  131 |   await ui.fill([[15, 2]]);
  132 |   await useAll(page);
  133 |   await expect(page.locator('#points')).toHaveValue('1000');
  134 |   await expect(page.locator('#points-error')).toBeEmpty();
  135 |   await expect(page.locator('#amt-total')).toHaveText('4,000원');
  136 |   await expect(page.locator('#order-btn')).toBeEnabled();
  137 |   await page.locator('#order-btn').click();
  138 |   await expect(page).toHaveURL(/#\/complete\//);
  139 |   await expect(page.locator('#order-total')).toContainText('4,000원');
  140 | });
  141 | 
  142 | test('TC-PNT-009 범위 밖 입력 시 주문하기 비활성·이유 표시(화면)', async ({ page, ui, t }) => {
  143 |   await t.points(RICH, 3000);
  144 |   await loginPage(page, 'rich');
  145 |   await ui.fill([[6, 4]]);
  146 |   await page.goto('/#/checkout');
  147 |   const pts = page.locator('#points'), err = page.locator('#points-error'), btn = page.locator('#order-btn');
  148 |   for (const [v, e] of [['999', E_MIN], ['3001', E_HELD]] as const) {
  149 |     await pts.fill(v);
  150 |     await expect(err, v).toContainText(e);
  151 |     await expect(btn, v).toBeDisabled();
  152 |   }
  153 |   await t.points(RICH, 50000);
  154 |   await page.goto('/#/products');
  155 |   await page.goto('/#/checkout');
  156 |   await pts.fill('10001');
  157 |   await expect(err, '10001').toContainText(E_LIMIT);
  158 |   await expect(btn, '10001').toBeDisabled();
  159 |   await pts.fill('1000');
  160 |   await expect(err, '1000').toBeEmpty();
  161 |   await expect(btn, '1000').toBeEnabled();
  162 | });
  163 | 
  164 | test('TC-PNT-010 오류가 여러 개면 하나만, 정해진 순서로', async ({ as, t }) => {
  165 |   const n = await as('rich');
  166 |   await t.points(RICH, 500);
  167 |   await n.fill([[6, 4]]);
  168 |   expect((await q(n, '800')).body.pointsError, '(a)').toBe(E_MIN);
  169 |   await t.points(RICH, 3000);
  170 |   await n.fill([[15, 4]]);
> 171 |   expect((await q(n, '3500')).body.pointsError, '(b)').toBe(E_HELD);
      |                                                        ^ Error: (b)
  172 | });
  173 | 
  174 | test('TC-PNT-011 소수·음수·문자 입력', async ({ as }) => {
  175 |   const n = await as('rich');
  176 |   await n.fill([[6, 4]]);
  177 |   for (const p of ['1000.5', '-1000', 'abc']) {
  178 |     const { body } = await q(n, p);
  179 |     expect(body.pointsError, p).toBe(E_MIN);
  180 |     expect(body.pointsUsed, p).toBe(0);
  181 |   }
  182 | });
  183 | 
  184 | test('TC-PNT-012 빈칸·0은 사용 안 함', async ({ as, t }) => {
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
```