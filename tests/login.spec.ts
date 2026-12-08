import { test, expect, ACC, loginPage } from './support/shop';

const MSG_FAIL = '이메일 또는 비밀번호가 올바르지 않습니다';
const MSG_EMPTY = '이메일과 비밀번호를 입력해 주세요';

async function fillLogin(page: import('@playwright/test').Page, email: string, password: string) {
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#login-btn').click();
}

test('TC-LGN-001 직접 로그인하면 상품 목록으로 이동', async ({ page, ui }) => {
  await page.goto('/#/login');
  await fillLogin(page, ACC.normal.email, ACC.normal.password);
  await expect(page).toHaveURL(/#\/products$/);
  const s = await ui.session();
  expect(s.body.loggedIn).toBe(true);
});

test('TC-LGN-002 비로그인 상태에서 상품 목록·상세 열람', async ({ page, anon }) => {
  await page.goto('/#/products');
  await expect(page.locator('#app h1')).toHaveText('상품 목록');
  await expect(page).not.toHaveURL(/#\/login/);
  await page.goto('/#/products/1');
  await expect(page.locator('#app h1')).toHaveText('베이직 반팔 티셔츠');
  await expect(page).not.toHaveURL(/#\/login/);
  expect((await anon.products()).status).toBe(200);
  expect((await anon.product(1)).status).toBe(200);
});

test('TC-LGN-003 비로그인으로 보호 화면 진입 시 로그인 후 원래 화면으로 복귀', async ({ page, as, ui }) => {
  await (await as('normal')).fill([[1, 1]]);
  for (const path of ['cart', 'checkout', 'orders', 'me']) {
    await page.goto(`/#/${path}`);
    await expect(page, `${path}: 로그인 화면으로`).toHaveURL(/#\/login\?next=/);
    await fillLogin(page, ACC.normal.email, ACC.normal.password);
    await expect(page, `${path}: 로그인 후 복귀`).toHaveURL(new RegExp(`#/${path}$`));
    await ui.logout();
  }
});

test('TC-LGN-004 로그인 없이 보호 API 호출', async ({ anon, as }) => {
  const calls: [string, string][] = [['GET', '/api/cart'], ['POST', '/api/cart'], ['POST', '/api/checkout'], ['POST', '/api/orders'], ['GET', '/api/orders'], ['GET', '/api/me']];
  for (const [m, u] of calls) {
    const x = await anon.call(m, u, m === 'POST' ? { productId: 1, qty: 1, token: 'x' } : undefined);
    expect(x.status, `${m} ${u}`).toBe(401);
    expect(x.body.code, `${m} ${u}`).toBe('LOGIN_REQUIRED');
  }
  // 데이터 변화 없음: 일반 계정 장바구니·주문, 상품 재고
  const n = await as('normal');
  expect((await n.cart()).items).toEqual([]);
  expect(await n.orders()).toEqual([]);
  expect((await anon.product(1)).body.stock).toBe(50);
});

test('TC-LGN-005 비로그인으로 상세에서 장바구니 담기 → 로그인 후 상세로 복귀', async ({ page, ui }) => {
  await page.goto('/#/products/1');
  await page.locator('#add-btn').click();
  await expect(page).toHaveURL(/#\/login/);
  await fillLogin(page, ACC.normal.email, ACC.normal.password);
  await expect(page).toHaveURL(/#\/products\/1$/);
  const c = await ui.cart();
  expect(c.items.length, '장바구니 0종').toBe(0);
});

test('TC-LGN-006 틀린 비밀번호·없는 이메일 오류 문구(화면)', async ({ page, ui }) => {
  for (const [email, pw] of [[ACC.normal.email, 'wrong-pw'], ['nobody@minishop.test', ACC.normal.password]]) {
    await page.goto('/#/login');
    await fillLogin(page, email, pw);
    await expect(page.locator('#login-msg')).toContainText(MSG_FAIL);
    expect((await ui.session()).body.loggedIn).toBeFalsy();
  }
});

test('TC-LGN-007 오류 응답이 틀린 쪽을 구분하지 않음(API)', async ({ anon }) => {
  const a = await anon.login('nobody@minishop.test', ACC.normal.password);
  const b = await anon.login(ACC.normal.email, 'wrong-pw');
  const c = await anon.login('nobody@minishop.test', 'wrong-pw');
  expect(a.status).not.toBe(200);
  for (const x of [b, c]) {
    expect(x.status).toBe(a.status);
    expect(x.body.error).toBe(a.body.error);
    expect(x.body.code).toBe(a.body.code);
  }
});

test('TC-LGN-008 이메일·비밀번호를 입력한 그대로 비교', async ({ anon }) => {
  const cases: [string, string][] = [
    ['Normal@minishop.test', ACC.normal.password], [' normal@minishop.test', ACC.normal.password],
    [ACC.normal.email, 'normal1234 '], [ACC.normal.email, 'NORMAL1234'],
  ];
  for (const [e, p] of cases) {
    const x = await anon.login(e, p);
    expect(x.status, JSON.stringify([e, p])).not.toBe(200);
    expect(x.body.error).toBe(MSG_FAIL);
  }
});

test('TC-LGN-009 빈 값·공백만 입력하면 서버로 보내지 않음', async ({ page }) => {
  let loginPosts = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/api/login')) loginPosts++; });
  const cases: [string, string, string][] = [
    ['(a) 둘 다 빈칸', '', ''], ['(b) 이메일만 빈칸', '', ACC.normal.password], ['(c) 비밀번호만 빈칸', ACC.normal.email, ''],
    ['(d) 이메일 공백', '   ', ACC.normal.password], ['(e) 비밀번호 공백', ACC.normal.email, '   '],
  ];
  for (const [name, e, p] of cases) {
    await page.goto('/#/login');
    await fillLogin(page, e, p);
    await expect(page.locator('#login-msg'), name).toContainText(MSG_EMPTY);
  }
  await page.waitForTimeout(300);
  expect(loginPosts, 'POST /api/login 요청 수').toBe(0);
});

test('TC-LGN-010 로그아웃 후 로그인 화면 이동, 다시 로그인해도 장바구니 유지', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await ui.fill([[1, 2], [6, 1]]);
  await page.goto('/#/products');
  await page.locator('#session-area').getByText('로그아웃').click();
  await expect(page).toHaveURL(/#\/login/);
  expect((await ui.call('GET', '/api/cart')).status).toBe(401);
  await fillLogin(page, ACC.normal.email, ACC.normal.password);
  // 로그인 완료를 기다린 뒤 장바구니를 읽는다(검토 3-2 R1-10: 경쟁 상태 방지)
  await expect(page).not.toHaveURL(/#\/login/);
  await expect.poll(async () => (await ui.session()).body.loggedIn, { message: '다시 로그인됨' }).toBe(true);
  const c = await ui.cart();
  expect(c.items.map((i: any) => [i.productId, i.qty])).toEqual([[1, 2], [6, 1]]);
});

test('TC-LGN-011 로그인 실패 잠금 없음', async ({ anon }) => {
  for (let i = 0; i < 10; i++) expect((await anon.login(ACC.normal.email, 'wrong-pw')).status).not.toBe(200);
  expect((await anon.login(ACC.normal.email, ACC.normal.password)).status).toBe(200);
});

test('TC-LGN-012 로그인 상태에서 로그인 화면 열기', async ({ page, ui }) => {
  await loginPage(page, 'normal');
  await page.goto('/#/login');
  await expect(page.locator('#login-form')).toBeVisible();
  expect((await ui.session()).body.loggedIn).toBe(true);
});
