import { test, expect, won } from './support/shop';
import { PRODUCTS, ids } from './support/seed';

const MSG_LEN = '검색어는 최대 30자입니다';

test('TC-PRD-001 상품 20개·카테고리 3개·기본 등록순', async ({ anon }) => {
  const x = await anon.products();
  expect(x.status).toBe(200);
  const items = x.body.items;
  expect(items.length).toBe(20);
  expect(ids(items)).toEqual(PRODUCTS.map(p => p.id));
  for (const [cat, list] of [['의류', [1, 2, 3, 4, 5, 6]], ['잡화', [7, 8, 9, 10, 11, 12]], ['생활', [13, 14, 15, 16, 17, 18, 19, 20]]] as const)
    expect(ids(items.filter((i: any) => i.category === cat)), cat).toEqual(list);
  expect(items.map((i: any) => ({ id: i.id, name: i.name, category: i.category, price: i.price, stock: i.stock }))).toEqual(PRODUCTS);
});

test('TC-PRD-002 상품 목록 화면 기본 표시', async ({ page, anon }) => {
  const api = (await anon.products()).body.items;
  await page.goto('/#/products');
  const cards = page.locator('.grid .product');
  await expect(cards).toHaveCount(20);
  const shown = await cards.evaluateAll(els => els.map(e => ({
    id: Number(e.getAttribute('data-product-id')),
    name: (e.querySelector('.name')?.childNodes[0]?.textContent ?? '').trim(),
    price: (e.querySelector('.price')?.textContent ?? '').trim(),
  })));
  expect(shown).toEqual(api.map((i: any) => ({ id: i.id, name: i.name, price: won(i.price) })));
});

test('TC-PRD-003 가격 낮은 순, 같은 가격은 등록순', async ({ anon }) => {
  expect(ids((await anon.products('?sort=price_asc')).body.items)).toEqual([15, 6, 13, 12, 18, 1, 10, 14, 7, 16, 9, 8, 19, 3, 20, 4, 17, 5, 2, 11]);
});

test('TC-PRD-004 가격 높은 순, 같은 가격은 등록순', async ({ anon }) => {
  expect(ids((await anon.products('?sort=price_desc')).body.items)).toEqual([11, 2, 5, 17, 4, 20, 3, 19, 8, 9, 16, 7, 10, 14, 1, 18, 12, 13, 6, 15]);
});

// 기대 순서는 QT-07(2026-12-08 기획 결정: 한글 먼저 가나다 → 영문 ABC)
test('TC-PRD-005 이름순(오름차순, 한글 먼저 가나다 → 영문 ABC)', async ({ anon }) => {
  expect(ids((await anon.products('?sort=name')).body.items)).toEqual([8, 15, 3, 13, 20, 1, 10, 4, 19, 12, 7, 18, 16, 5, 2, 17, 9, 14, 11, 6]);
});

test('TC-PRD-006 검색: 부분 일치·대소문자 무시', async ({ anon }) => {
  const q = async (s: string) => ids((await anon.products(`?q=${encodeURIComponent(s)}`)).body.items);
  expect(await q('셔츠')).toEqual([1, 3]);
  for (const s of ['denim', 'DENIM', 'DeNiM']) expect(await q(s), s).toEqual([2]);
});

test('TC-PRD-007 검색: 앞뒤 공백 제거', async ({ anon }) => {
  const q = async (s: string) => ids((await anon.products(`?q=${encodeURIComponent(s)}`)).body.items);
  expect(await q('  셔츠  ')).toEqual(await q('셔츠'));
  expect(await q(' denim')).toEqual(await q('denim'));
  expect(await q('셔츠')).toEqual([1, 3]);
});

test('TC-PRD-008 검색어 길이 경계 29/30/31자', async ({ anon }) => {
  const q = (s: string) => anon.products(`?q=${encodeURIComponent(s)}`);
  for (const n of [29, 30]) {
    const x = await q('가'.repeat(n));
    expect(x.status, `${n}자`).toBe(200);
    expect(x.body.items.length, `${n}자`).toBe(0);
  }
  for (const s of ['가'.repeat(31), 'a'.repeat(31)]) {
    const x = await q(s);
    expect(x.status, `31자 ${s[0]}`).toBe(400);
    expect(x.body.error).toBe(MSG_LEN);
  }
});

test('TC-PRD-009 앞뒤 공백을 지운 뒤 길이를 셈', async ({ anon }) => {
  const q = (s: string) => anon.products(`?q=${encodeURIComponent(s)}`);
  expect((await q(' ' + '가'.repeat(30) + ' ')).status).toBe(200);
  const x = await q(' ' + '가'.repeat(31) + ' ');
  expect(x.status).toBe(400);
  expect(x.body.error).toBe(MSG_LEN);
});

test('TC-PRD-010 검색 입력창은 30자까지만 입력', async ({ page }) => {
  await page.goto('/#/products');
  const input = page.locator('#filter-form input[name=q]');
  const s31 = 'a'.repeat(31);
  await input.click();
  await input.pressSequentially(s31);
  expect((await input.inputValue()).length, '입력(타이핑)').toBe(30);
  await input.fill('');
  await input.click();
  await page.keyboard.insertText(s31); // 붙여넣기와 같은 한 번에 넣기
  expect((await input.inputValue()).length, '붙여넣기').toBe(30);
  await page.locator('#filter-form button[type=submit]').click();
  await page.waitForTimeout(300);
  await expect(page.locator('#app')).not.toContainText(MSG_LEN);
  await expect(page.locator('#app')).toContainText('검색 결과가 없습니다');
});

test('TC-PRD-011 검색 결과 없음 문구', async ({ page }) => {
  await page.goto('/#/products');
  await page.locator('#filter-form input[name=q]').fill('없는상품');
  await page.locator('#filter-form button[type=submit]').click();
  await expect(page.locator('#app')).toContainText('검색 결과가 없습니다');
});

test('TC-PRD-012 공백만 검색하면 전체 목록', async ({ anon }) => {
  const x = await anon.products(`?q=${encodeURIComponent('   ')}`);
  expect(x.status).toBe(200);
  expect(x.body.items.length).toBe(20);
});

test('TC-PRD-013 카테고리·검색·정렬 함께 적용', async ({ anon }) => {
  const g = async (qs: string) => ids((await anon.products(qs)).body.items);
  expect(await g(`?category=${encodeURIComponent('의류')}&q=${encodeURIComponent('셔츠')}&sort=price_desc`)).toEqual([3, 1]);
  expect(await g(`?category=${encodeURIComponent('잡화')}&sort=price_desc`)).toEqual([11, 8, 9, 7, 10, 12]);
  expect(await g(`?category=${encodeURIComponent('생활')}&sort=name`), '(c) QT-07').toEqual([15, 13, 20, 19, 18, 16, 17, 14]);
});

test('TC-PRD-014 주소 쿼리의 결합 조건이 화면에 적용', async ({ page }) => {
  await page.goto('/#/products?category=의류&q=셔츠&sort=price_asc');
  const cards = page.locator('.grid .product');
  await expect(cards).toHaveCount(2);
  expect(await cards.evaluateAll(els => els.map(e => Number(e.getAttribute('data-product-id'))))).toEqual([1, 3]);
  await expect(page.locator('#filter-form select[name=category]')).toHaveValue('의류');
  await expect(page.locator('#filter-form input[name=q]')).toHaveValue('셔츠');
  await expect(page.locator('#filter-form select[name=sort]')).toHaveValue('price_asc');
});

test('TC-PRD-015 잘못된 정렬·카테고리 값(API)', async ({ anon }) => {
  expect((await anon.products('?sort=foo')).status).toBe(400);
  expect((await anon.products(`?category=${encodeURIComponent('가전')}`)).status).toBe(400);
});

test('TC-PRD-016 재고 0 상품 품절 표시·담기 불가(화면)', async ({ page }) => {
  await page.goto('/#/products');
  await expect(page.locator('.product[data-product-id="4"]')).toContainText('품절');
  await page.goto('/#/products/4');
  await expect(page.locator('#app')).toContainText('품절');
  await expect(page.locator('#qty')).toBeDisabled();
  await expect(page.locator('#add-btn')).toBeDisabled();
});

test('TC-PRD-017 품절 상품 담기 거절(API)', async ({ as }) => {
  const n = await as('normal');
  const x = await n.add(4, 1);
  expect(x.status).toBeGreaterThanOrEqual(400);
  expect(x.body.error).toBe('품절된 상품입니다');
  expect((await n.cart()).items).toEqual([]);
});

test('TC-PRD-018 재고 경계 0/1 전환', async ({ as, t }) => {
  const n = await as('normal');
  await t.stock(8, 0);
  const p0 = (await n.product(8)).body;
  expect(p0.soldOut, '재고 0: 품절').toBe(true);
  const x0 = await n.add(8, 1);
  expect(x0.status, '재고 0: 담기 거절').toBeGreaterThanOrEqual(400);
  expect(x0.body.error, '재고 0: 거절 문구').toBe('품절된 상품입니다');
  await t.stock(8, 1);
  const p1 = (await n.product(8)).body;
  expect(p1.soldOut, '재고 1: 품절 아님').toBe(false);
  expect((await n.add(8, 1)).status, '재고 1: 담기 성공').toBeLessThan(300);
});

test('TC-PRD-019 상세 표시 항목', async ({ page }) => {
  await page.goto('/#/products/1');
  await expect(page.locator('#app h1')).toHaveText('베이직 반팔 티셔츠');
  await expect(page.locator('#price')).toHaveText('12,000원');
  await expect(page.locator('#stock')).toContainText('50');
  await expect(page.locator('#qty')).toHaveValue('1');
});

test('TC-PRD-020 상세 수량 선택 상한 = min(10, 재고)', async ({ page }) => {
  const range = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
  for (const [id, n] of [[1, 10], [11, 8], [8, 1]] as const) {
    await page.goto(`/#/products/${id}`);
    await expect(page.locator('#app h1')).toBeVisible();
    const opts = await page.locator('#qty option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value));
    expect(opts, `id${id}`).toEqual(range(n));
  }
});
