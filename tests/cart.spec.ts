import { test, expect, loginPage } from './support/shop';

const MSG_MIN = '수량은 1개 이상이어야 합니다';
const over = (n: number) => `담을 수 있는 수량을 넘었습니다 (최대 ${n}개)`;
const MSG_KINDS = '장바구니에는 최대 10종류까지 담을 수 있습니다';
const MSG_SHORT = '재고 부족 상품이 있어 주문서로 넘어갈 수 없습니다';
const qtyOf = (cart: any, pid: number) => cart.items.find((i: any) => i.productId === pid)?.qty;
const TEN = [1, 2, 3, 5, 6, 7, 9, 10, 12, 13]; // 품절 id4 제외, 재고 충분

test('TC-CART-001 수량 하한 경계 -1/0/1', async ({ as }) => {
  const n = await as('normal');
  for (const q of [-1, 0]) {
    const x = await n.add(1, q);
    expect(x.status, `qty ${q}`).toBeGreaterThanOrEqual(400);
    expect(x.body.error, `qty ${q}`).toBe(MSG_MIN);
  }
  expect((await n.add(1, 1)).status).toBeLessThan(300);
  expect(qtyOf(await n.cart(), 1)).toBe(1);
});

test('TC-CART-002 수량 상한 경계 9/10/11(재고 충분)', async ({ as }) => {
  const n = await as('normal');
  for (const q of [9, 10]) {
    await n.clearCart();
    expect((await n.add(1, q)).status, `qty ${q}`).toBeLessThan(300);
    expect(qtyOf(await n.cart(), 1)).toBe(q);
  }
  await n.clearCart();
  const x = await n.add(1, 11);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(10));
});

test('TC-CART-003 재고가 상한일 때 경계 8/9/10(재고 9)', async ({ as, t }) => {
  await t.stock(1, 9);
  const n = await as('normal');
  for (const q of [8, 9]) {
    await n.clearCart();
    expect((await n.add(1, q)).status, `qty ${q}`).toBeLessThan(300);
    expect((await n.cart()).items.map((i: any) => [i.productId, i.qty]), `qty ${q} 담김`).toEqual([[1, q]]);
  }
  await n.clearCart();
  const x = await n.add(1, 10);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(9));
});

test('TC-CART-004 재고 1 상품 1/2개', async ({ as }) => {
  const n = await as('normal');
  expect((await n.add(8, 1)).status).toBeLessThan(300);
  expect((await n.cart()).items.map((i: any) => [i.productId, i.qty]), '1개 담김').toEqual([[8, 1]]);
  await n.clearCart();
  const x = await n.add(8, 2);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(1));
});

test('TC-CART-005 정수가 아닌 수량', async ({ as }) => {
  const n = await as('normal');
  for (const q of [1.5, 'a']) {
    const x = await n.add(1, q);
    expect(x.status, String(q)).toBeGreaterThanOrEqual(400);
    expect(x.body.error, String(q)).toBe('수량을 확인해 주세요');
  }
});

test('TC-CART-006 다시 담기 합산 경계 7+3 / 7+4', async ({ as }) => {
  const n = await as('normal');
  await n.add(1, 7);
  expect((await n.add(1, 3)).status).toBeLessThan(300);
  expect(qtyOf(await n.cart(), 1)).toBe(10);
  await n.clearCart();
  await n.add(1, 7);
  const x = await n.add(1, 4);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(10));
  expect(qtyOf(await n.cart(), 1)).toBe(7);
});

test('TC-CART-007 재고 기준 합산 경계(재고 5: 3+2 / 3+3)', async ({ as, t }) => {
  await t.stock(1, 5);
  const n = await as('normal');
  await n.add(1, 3);
  expect((await n.add(1, 2)).status).toBeLessThan(300);
  expect(qtyOf(await n.cart(), 1)).toBe(5);
  await n.clearCart();
  await n.add(1, 3);
  const x = await n.add(1, 3);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(5));
  expect(qtyOf(await n.cart(), 1)).toBe(3);
});

test('TC-CART-008 상세에서 다시 담기 초과 문구(화면)', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await page.goto('/#/products/8');
  await page.locator('#add-btn').click();
  await expect(page.locator('#add-msg')).not.toBeEmpty();
  await page.locator('#add-btn').click();
  await expect(page.locator('#add-msg')).toContainText(over(1));
  expect(qtyOf(await ui.cart(), 8)).toBe(1);
});

test('TC-CART-009 종류 수 경계 9/10/11', async ({ as }) => {
  const n = await as('normal');
  for (const pid of TEN.slice(0, 9)) expect((await n.add(pid, 1)).status).toBeLessThan(300);
  expect((await n.add(TEN[9], 1)).status, '10번째').toBeLessThan(300);
  const x = await n.add(14, 1);
  expect(x.status, '11번째').toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(MSG_KINDS);
  expect((await n.cart()).items.length).toBe(10);
});

test('TC-CART-010 10종 상태에서 이미 담긴 상품 수량 추가', async ({ as }) => {
  const n = await as('normal');
  for (const pid of TEN) await n.add(pid, 1);
  const x = await n.add(1, 1);
  expect(x.status, JSON.stringify(x.body)).toBeLessThan(300);
  expect(qtyOf(await n.cart(), 1)).toBe(2);
});

test('TC-CART-011 재고 부족 상품도 10종에 포함', async ({ as, t }) => {
  const n = await as('normal');
  for (const pid of TEN) await n.add(pid, 1);
  await t.stock(13, 0);
  const x = await n.add(14, 1);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(MSG_KINDS);
});

test('TC-CART-012 수량 변경 시 상품 합계 즉시 재계산', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 1], [6, 1]]);
  await page.goto('/#/cart');
  await expect(page.locator('#subtotal')).toHaveText('17,000원');
  // "새로고침 없이": 문서가 다시 로드되면 이 표시가 사라진다(검토 3-2 R1-08)
  await page.evaluate(() => { (window as any).__noReload = 'cart-012'; });
  let loads = 0;
  page.on('load', () => { loads++; });
  await page.locator('tr[data-product-id="1"] select.qty').selectOption('3');
  await expect(page.locator('#subtotal')).toHaveText('41,000원');
  expect(await page.evaluate(() => (window as any).__noReload), '문서 다시 로드 없음').toBe('cart-012');
  expect(loads, 'load 이벤트 0회').toBe(0);
  expect((await ui.cart()).subtotal).toBe(41000);
});

test('TC-CART-013 삭제 시 상품 합계 즉시 재계산', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 1], [6, 1]]);
  await page.goto('/#/cart');
  await page.locator('tr[data-product-id="6"] button.remove').click();
  await expect(page.locator('#subtotal')).toHaveText('12,000원');
  await expect(page.locator('tr[data-product-id="6"]')).toHaveCount(0);
});

test('TC-CART-014 장바구니 수량 선택지는 1~상한(0 없음)', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 1], [11, 1]]);
  await page.goto('/#/cart');
  const opts = (pid: number) => page.locator(`tr[data-product-id="${pid}"] select.qty option`).evaluateAll(os => os.map(o => (o as HTMLOptionElement).value));
  const range = (k: number) => Array.from({ length: k }, (_, i) => String(i + 1));
  await expect(page.locator('tr[data-product-id="1"]')).toBeVisible();
  expect(await opts(1)).toEqual(range(10));
  expect(await opts(11)).toEqual(range(8));
  await expect(page.locator('tr[data-product-id="1"] button.remove')).toBeVisible();
  await expect(page.locator('tr[data-product-id="11"] button.remove')).toBeVisible();
});

test('TC-CART-015 수량 변경 API 경계 0/1/10/11', async ({ as }) => {
  const n = await as('normal');
  await n.add(1, 2);
  const z = await n.setQty(1, 0);
  expect(z.status).toBeGreaterThanOrEqual(400);
  expect(z.body.error).toBe(MSG_MIN);
  for (const q of [1, 10]) {
    expect((await n.setQty(1, q)).status, `qty ${q}`).toBeLessThan(300);
    expect(qtyOf(await n.cart(), 1)).toBe(q);
  }
  const x = await n.setQty(1, 11);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(over(10));
  expect(qtyOf(await n.cart(), 1)).toBe(10);
});

test('TC-CART-016 상품 합계 계산과 무료 배송 안내', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 2], [6, 3], [15, 1]]);
  await page.goto('/#/cart');
  await expect(page.locator('#subtotal')).toHaveText('40,000원');
  // v2 기대 결과(6-1): 안내 문구 40,000원(SPEC-CART-05 v2). 옛 문구가 남지 않았는지도 본다
  await expect(page.locator('#app')).toContainText('40,000원 이상 구매 시 무료 배송');
  await expect(page.locator('#app')).not.toContainText('30,000원 이상 구매 시 무료 배송');
});

test('TC-CART-017 재고가 수량보다 줄면 재고 부족 표시·주문서 진입 불가', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 5]]);
  await t.stock(1, 4);
  await page.goto('/#/cart');
  await expect(page.locator('tr[data-product-id="1"]')).toContainText('재고 부족');
  const btn = page.locator('#checkout-btn');
  if (await btn.isEnabled()) await btn.click();
  await expect(page.locator('#app')).toContainText(MSG_SHORT);
  await expect(page).toHaveURL(/#\/cart$/);
  const x = await ui.checkout();
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe(MSG_SHORT);
});

test('TC-CART-018 재고 부족 경계: 재고 = 수량 / 수량−1', async ({ as, t }) => {
  const n = await as('normal');
  await n.add(1, 5);
  await t.stock(1, 5);
  expect((await n.cart()).hasShortage, '재고 5').toBe(false);
  expect((await n.checkout()).status, '재고 5: 주문서').toBe(200);
  await t.stock(1, 4);
  expect((await n.cart()).hasShortage, '재고 4').toBe(true);
  const x = await n.checkout();
  expect(x.status, '재고 4: 주문서 거절').toBeGreaterThanOrEqual(400);
  expect(x.body.error, '재고 4: 거절 문구').toBe(MSG_SHORT);
});

test('TC-CART-019 수량을 재고 이하로 줄여 재고 부족 해소', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 5]]);
  await t.stock(1, 4);
  await page.goto('/#/cart');
  const sel = page.locator('tr[data-product-id="1"] select.qty');
  await expect(sel).toHaveValue('5');
  const opts = await sel.locator('option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value));
  expect([...opts].sort()).toEqual(['1', '2', '3', '4', '5']);
  await sel.selectOption('4');
  await expect(page.locator('tr[data-product-id="1"]')).not.toContainText('재고 부족');
  await page.locator('#checkout-btn').click();
  await expect(page).toHaveURL(/#\/checkout$/);
});

test('TC-CART-020 재고 0이 된 상품은 삭제만 가능', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 2], [6, 1]]);
  await t.stock(1, 0);
  await page.goto('/#/cart');
  const opts = await page.locator('tr[data-product-id="1"] select.qty option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value));
  expect(opts).toEqual(['2']);
  const x = await ui.setQty(1, 1);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe('품절된 상품입니다');
  await page.locator('tr[data-product-id="1"] button.remove').click();
  await expect(page.locator('tr[data-product-id="1"]')).toHaveCount(0);
  await page.locator('#checkout-btn').click();
  await expect(page).toHaveURL(/#\/checkout$/);
});

test('TC-CART-021 빈 장바구니는 주문서로 못 감', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await page.goto('/#/cart');
  const btn = page.locator('#checkout-btn');
  if (await btn.count() && await btn.isEnabled()) await btn.click();
  await expect(page.locator('#app')).toContainText('장바구니가 비어 있습니다');
  const x = await ui.checkout();
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe('장바구니가 비어 있습니다');
});

test('TC-CART-022 가격 변경이 장바구니 상품 합계에 바로 반영', async ({ page, ui, t }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 2]]);
  await t.price(1, 12345);
  await page.goto('/#/cart');
  await page.reload();
  await expect(page.locator('#subtotal')).toHaveText('24,690원');
  expect((await ui.cart()).subtotal).toBe(24690);
});
