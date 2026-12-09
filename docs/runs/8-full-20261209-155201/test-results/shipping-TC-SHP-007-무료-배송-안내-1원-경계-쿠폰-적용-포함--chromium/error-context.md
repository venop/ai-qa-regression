# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: shipping.spec.ts >> TC-SHP-007 무료 배송 안내 1원 경계(쿠폰 적용 포함)
- Location: tests\shipping.spec.ts:80:1

# Error details

```
Error: (a)

expect(locator).toContainText(expected) failed

Locator: locator('#app')
Timeout: 5000ms
Expected pattern: /(^|[^\d,])10,001원 더 담으면 무료 배송/
Received string:  "
    주문서
    주문 상품·····
      상품가격수량금액
      극세사 수건29,999원129,999원··········
      쿠폰
      쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
       사용 안 함················
        정액 쿠폰 · 3,000원 할인 · 최소 주문 20,000원 · 2027-12-31까지································
        정률 쿠폰 · 10% 할인 (최대 5,000원) · 최소 주문 30,000원 · 2027-12-31까지
        (최소 주문 금액 미달)························
      포인트
      보유 5,000P · 사용 한도 14,999P · 1,000P 이상부터 사용················
        전액 사용························
      결제 금액·······
      상품 합계29,999원
      쿠폰 할인-0원
      포인트 사용-0원
      배송비3,000원
      결제 금액32,999원
      적립 예정 포인트299P
      1원 더 담으면 무료 배송··········
    주문하기"

Call log:
  - (a) locator('#app') with timeout 5000ms
  - waiting for locator('#app')
    14 × locator resolved to <main id="app" aria-live="polite">…</main>
       - unexpected value "
    주문서
    주문 상품
    
      상품가격수량금액
      극세사 수건29,999원129,999원
    
    
      쿠폰
      쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
       사용 안 함
      
        
        정액 쿠폰 · 3,000원 할인 · 최소 주문 20,000원 · 2027-12-31까지
        
      
      
        
        정률 쿠폰 · 10% 할인 (최대 5,000원) · 최소 주문 30,000원 · 2027-12-31까지
        (최소 주문 금액 미달)
      
      
    
    
      포인트
      보유 5,000P · 사용 한도 14,999P · 1,000P 이상부터 사용
      
        
        전액 사용
      
      
    
    
      결제 금액
      
      상품 합계29,999원
      쿠폰 할인-0원
      포인트 사용-0원
      배송비3,000원
      결제 금액32,999원
      적립 예정 포인트299P
      1원 더 담으면 무료 배송
    
    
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
      - row "극세사 수건 29,999원 1 29,999원":
        - cell "극세사 수건"
        - cell "29,999원"
        - cell "1"
        - cell "29,999원"
  - heading "쿠폰" [level=2]
  - paragraph: 쿠폰과 포인트를 함께 쓸 수 있습니다. 쿠폰이 먼저 적용되고, 남은 금액에 포인트를 쓸 수 있습니다.
  - radio "사용 안 함" [checked]
  - text: 사용 안 함
  - radio "정액 쿠폰 · 3,000원 할인 · 최소 주문 20,000원 · 2027-12-31까지"
  - text: 정액 쿠폰 · 3,000원 할인 · 최소 주문 20,000원 · 2027-12-31까지
  - radio "정률 쿠폰 · 10% 할인 (최대 5,000원) · 최소 주문 30,000원 · 2027-12-31까지 (최소 주문 금액 미달)" [disabled]
  - text: 정률 쿠폰 · 10% 할인 (최대 5,000원) · 최소 주문 30,000원 · 2027-12-31까지 (최소 주문 금액 미달)
  - heading "포인트" [level=2]
  - paragraph: 보유 5,000P · 사용 한도 14,999P · 1,000P 이상부터 사용
  - textbox "사용할 포인트"
  - button "전액 사용"
  - heading "결제 금액" [level=2]
  - table:
    - rowgroup:
      - row "상품 합계 29,999원":
        - cell "상품 합계"
        - cell "29,999원"
      - row "쿠폰 할인 -0원":
        - cell "쿠폰 할인"
        - cell "-0원"
      - row "포인트 사용 -0원":
        - cell "포인트 사용"
        - cell "-0원"
      - row "배송비 3,000원":
        - cell "배송비"
        - cell "3,000원"
      - row "결제 금액 32,999원":
        - cell "결제 금액"
        - cell "32,999원"
      - row "적립 예정 포인트 299P":
        - cell "적립 예정 포인트"
        - cell "299P"
  - status: 1원 더 담으면 무료 배송
  - button "주문하기"
```

# Test source

```ts
  1   | import { test, expect, loginPage } from './support/shop';
  2   | 
  3   | // 앞에 숫자·쉼표가 붙은 다른 금액(예: "1원"에 "10,001원")이 부분 일치로 통과하지 않게 경계를 둔다(6-1)
  4   | const notice = (n: string) => new RegExp(`(^|[^\\d,])${n}원 더 담으면 무료 배송`);
  5   | // v2 기대 결과(6-1): SHP-001~008은 모두 무료 배송 기준 40,000원(SPEC-SHP-01·02 v2)으로 기대 결과를 바꿨다.
  6   | // 이전 값은 docs/decision-log.md "v2 기대 결과 변경". 40,000 경계 자체는 tests/v2.spec.ts의 TC-SHP-009~011
  7   | 
  8   | test('TC-SHP-001 무료 배송 경계 29,000/30,000/31,000', async ({ as }) => {
  9   |   const n = await as('new');
  10  |   for (const [name, items, fee, total] of [['(a)', [[3, 1]], 3000, 32000], ['(b)', [[10, 2]], 3000, 33000], ['(c)', [[20, 1]], 3000, 34000]] as const) {
  11  |     await n.fill(items as any);
  12  |     const co = await n.openCheckout();
  13  |     expect({ fee: co.shippingFee, total: co.total }, name).toEqual({ fee, total });
  14  |   }
  15  | });
  16  | 
  17  | test('TC-SHP-002 기준은 할인 전 상품 합계(쿠폰)', async ({ as }) => {
  18  |   const n = await as('normal');
  19  |   await n.fill([[10, 2]]);
  20  |   const co = await n.openCheckout();
  21  |   const q = (await n.quote(co.token, 2)).body;
  22  |   expect({ d: q.couponDiscount, fee: q.shippingFee, total: q.total }, 'quote').toEqual({ d: 3000, fee: 3000, total: 30000 });
  23  |   const o = await n.order(co.token, 2);
  24  |   expect(o.status).toBe(201);
  25  |   expect({ d: o.body.order.couponDiscount, fee: o.body.order.shippingFee, total: o.body.order.total }, '주문').toEqual({ d: 3000, fee: 3000, total: 30000 });
  26  | });
  27  | 
  28  | test('TC-SHP-003 기준은 할인 전 상품 합계(포인트)', async ({ as }) => {
  29  |   const n = await as('rich');
  30  |   await n.fill([[10, 2]]);
  31  |   const co = await n.openCheckout();
  32  |   const q = (await n.quote(co.token, null, '1000')).body;
  33  |   expect({ fee: q.shippingFee, total: q.total }, 'quote').toEqual({ fee: 3000, total: 32000 });
  34  |   const o = await n.order(co.token, null, '1000');
  35  |   expect(o.status).toBe(201);
  36  |   expect({ fee: o.body.order.shippingFee, total: o.body.order.total }, '주문').toEqual({ fee: 3000, total: 32000 });
  37  | });
  38  | 
  39  | test('TC-SHP-004 무료 배송까지 남은 금액 안내 경계', async ({ page, ui }) => {
  40  |   await loginPage(page, 'new');
  41  |   for (const [name, items, text] of [['(a)', [[1, 1]], notice('28,000')], ['(b)', [[3, 1]], notice('11,000')], ['(c)', [[10, 2]], notice('10,000')]] as const) {
  42  |     await ui.fill(items as any);
  43  |     await page.goto('/#/products');
  44  |     await page.goto('/#/checkout');
  45  |     await expect(page.locator('#amt-total'), name).toBeVisible();
  46  |     await expect(page.locator('#app'), name).toContainText(text);
  47  |   }
  48  | });
  49  | 
  50  | test('TC-SHP-005 쿠폰을 써도 안내는 상품 합계 기준', async ({ page, ui, t }) => {
  51  |   await loginPage(page, 'normal');
  52  |   await ui.fill([[10, 2]]);
  53  |   await page.goto('/#/checkout');
  54  |   await page.locator('#coupon-list input[name=coupon][value="2"]').check();
  55  |   await expect(page.locator('#amt-coupon'), '(a)').toHaveText('-3,000원');
  56  |   await expect(page.locator('#app'), '(a)').toContainText(notice('10,000'));
  57  |   await t.reset();
  58  |   await ui.fill([[6, 4], [15, 1]]);
  59  |   await page.goto('/#/products');
  60  |   await page.goto('/#/checkout');
  61  |   await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  62  |   await expect(page.locator('#amt-coupon'), '(b)').toHaveText('-3,000원');
  63  |   await expect(page.locator('#app'), '(b)').toContainText(notice('19,000'));
  64  | });
  65  | 
  66  | test('TC-SHP-006 무료 배송 1원 경계 29,999/30,000/30,001', async ({ as, t }) => {
  67  |   const n = await as('new');
  68  |   for (const [price, fee, total, earn] of [[29999, 3000, 32999, 299], [30000, 3000, 33000, 300], [30001, 3000, 33001, 300]] as const) {
  69  |     await t.reset();
  70  |     await t.price(15, price);
  71  |     await n.fill([[15, 1]]);
  72  |     const co = await n.openCheckout();
  73  |     expect({ fee: co.shippingFee, total: co.total, earn: co.earnPoints }, `${price} 주문서`).toEqual({ fee, total, earn });
  74  |     const o = await n.order(co.token);
  75  |     expect(o.status).toBe(201);
  76  |     expect({ fee: o.body.order.shippingFee, total: o.body.order.total, earn: o.body.order.earnPoints }, `${price} 주문`).toEqual({ fee, total, earn });
  77  |   }
  78  | });
  79  | 
  80  | test('TC-SHP-007 무료 배송 안내 1원 경계(쿠폰 적용 포함)', async ({ page, ui, t }) => {
  81  |   await loginPage(page, 'normal');
  82  |   await t.price(15, 29999);
  83  |   await ui.fill([[15, 1]]);
  84  |   await page.goto('/#/checkout');
> 85  |   await expect(page.locator('#app'), '(a)').toContainText(notice('10,001'));
      |                                             ^ Error: (a)
  86  |   await page.locator('#coupon-list input[name=coupon][value="1"]').check();
  87  |   await expect(page.locator('#amt-coupon'), '(a) 정액').toHaveText('-3,000원');
  88  |   await expect(page.locator('#app'), '(a) 정액').toContainText(notice('10,001'));
  89  |   await expect(page.locator('#amt-shipping'), '(a) 정액').toHaveText('3,000원');
  90  |   for (const [price, rest] of [[30000, '10,000'], [30001, '9,999']] as const) {
  91  |     await t.reset();
  92  |     await t.price(15, price);
  93  |     await ui.fill([[15, 1]]);
  94  |     await page.goto('/#/products');
  95  |     await page.goto('/#/checkout');
  96  |     await expect(page.locator('#amt-total'), String(price)).toBeVisible();
  97  |     await expect(page.locator('#app'), String(price)).toContainText(notice(rest));
  98  |   }
  99  | });
  100 | 
  101 | test('TC-SHP-008 할인 뒤 금액이 기준선을 넘나들어도 배송비는 할인 전 상품 합계 기준', async ({ as, t }) => {
  102 |   const cases: [string, 'normal' | 'rich', number, number | null, string, Record<string, number>][] = [
  103 |     ['(a)', 'normal', 30000, 1, '', { d: 3000, fee: 3000, total: 30000 }],
  104 |     ['(b)', 'normal', 29999, 1, '', { d: 3000, fee: 3000, total: 29999 }],
  105 |     ['(c)', 'rich', 30000, null, '15000', { fee: 3000, total: 18000, earn: 150 }],
  106 |     ['(d)', 'rich', 29999, null, '1000', { fee: 3000, total: 31999, earn: 289 }],
  107 |   ];
  108 |   for (const [name, acc, price, cid, pts, want] of cases) {
  109 |     await t.reset();
  110 |     await t.price(15, price);
  111 |     const n = await as(acc);
  112 |     await n.fill([[15, 1]]);
  113 |     const co = await n.openCheckout();
  114 |     const pick = (x: any) => Object.fromEntries(Object.keys(want).map(k => [k, ({ d: x.couponDiscount, fee: x.shippingFee, total: x.total, earn: x.earnPoints } as any)[k]]));
  115 |     const qb = (await n.quote(co.token, cid, pts)).body;
  116 |     expect(pick(qb), `${name} quote`).toEqual(want);
  117 |     const o = await n.order(co.token, cid, pts);
  118 |     expect(o.status, `${name} ${JSON.stringify(o.body)}`).toBe(201);
  119 |     expect(pick(o.body.order), `${name} 주문`).toEqual(want);
  120 |   }
  121 | });
  122 | 
```