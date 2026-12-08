// mini-shop 테스트 지원 코드. 근거: docs/release/v1-run.md (계정, 화면 주소, /test/*, 서비스 API)
import { test as base, expect, request as pwRequest, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const BASE_URL = `http://localhost:${process.env.PORT ?? 3000}`;

export const ACC = {
  normal: { email: 'normal@minishop.test', password: 'normal1234' },
  rich: { email: 'rich@minishop.test', password: 'rich1234' },
  new: { email: 'new@minishop.test', password: 'new1234' },
} as const;
export type AccountKey = keyof typeof ACC;

/** 12345 → "12,345원" */
export const won = (n: number) => `${n.toLocaleString('en-US')}원`;

export type Res<T = any> = { status: number; body: T };

async function call(r: APIRequestContext, method: string, url: string, data?: unknown): Promise<Res> {
  const res = await r.fetch(url, { method, data, failOnStatusCode: false });
  let body: any = null;
  const text = await res.text();
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status(), body };
}

/** 테스트 지원 API (/test/*). 로그인 필요 없음 */
export class TestApi {
  constructor(readonly r: APIRequestContext) {}
  async reset() { const x = await call(this.r, 'POST', '/test/reset'); expect(x.status, '/test/reset').toBe(200); }
  async stock(productId: number, stock: number) { const x = await call(this.r, 'POST', '/test/stock', { productId, stock }); expect(x.status, '/test/stock').toBe(200); return x.body; }
  async price(productId: number, price: number) { const x = await call(this.r, 'POST', '/test/price', { productId, price }); expect(x.status, '/test/price').toBe(200); return x.body; }
  rawPrice(data: unknown) { return call(this.r, 'POST', '/test/price', data); }
  async points(email: string, points: number) { const x = await call(this.r, 'POST', '/test/points', { email, points }); expect(x.status, '/test/points').toBe(200); }
  /** 쿠폰 지급. 응답의 coupon.id를 돌려준다(검토 R5-08) */
  async coupon(email: string, type: 'fixed' | 'rate', expiresOn: string): Promise<number> {
    const x = await call(this.r, 'POST', '/test/coupons', { email, type, expiresOn });
    expect(x.status, '/test/coupons').toBe(200);
    return x.body.coupon.id;
  }
  rawCoupon(data: unknown) { return call(this.r, 'POST', '/test/coupons', data); }
  async clock(now: string | null) { const x = await call(this.r, 'POST', '/test/clock', { now }); expect(x.status, '/test/clock').toBe(200); return x.body; }
  rawClock(data: unknown) { return call(this.r, 'POST', '/test/clock', data); }
  raw(method: string, url: string, data?: unknown) { return call(this.r, method, url, data); }
}

/** 한 계정의 서비스 API 호출(요청 컨텍스트 = sid 쿠키 하나) */
export class Shop {
  constructor(readonly r: APIRequestContext, readonly email?: string) {}
  call(method: string, url: string, data?: unknown) { return call(this.r, method, url, data); }
  login(email: string, password: string) { return call(this.r, 'POST', '/api/login', { email, password }); }
  logout() { return call(this.r, 'POST', '/api/logout'); }
  session() { return call(this.r, 'GET', '/api/session'); }
  products(query = '') { return call(this.r, 'GET', `/api/products${query}`); }
  product(id: number) { return call(this.r, 'GET', `/api/products/${id}`); }
  async cart() { const x = await call(this.r, 'GET', '/api/cart'); expect(x.status, 'GET /api/cart').toBe(200); return x.body; }
  add(productId: number, qty: unknown) { return call(this.r, 'POST', '/api/cart', { productId, qty }); }
  setQty(productId: number, qty: unknown) { return call(this.r, 'PATCH', `/api/cart/${productId}`, { qty }); }
  remove(productId: number) { return call(this.r, 'DELETE', `/api/cart/${productId}`); }
  async clearCart() { const c = await this.cart(); for (const it of c.items) await this.remove(it.productId); }
  /** 장바구니를 비우고 [상품id, 수량] 순서대로 담는다. 하나라도 실패하면 테스트 실패 */
  async fill(items: [number, number][]) {
    await this.clearCart();
    for (const [pid, qty] of items) { const x = await this.add(pid, qty); expect(x.status, `담기 id${pid}×${qty}: ${JSON.stringify(x.body)}`).toBeLessThan(300); }
  }
  checkout() { return call(this.r, 'POST', '/api/checkout'); }
  async openCheckout() { const x = await this.checkout(); expect(x.status, `주문서 열기: ${JSON.stringify(x.body)}`).toBe(200); return x.body; }
  quote(token: string, couponId: number | null = null, points: string = '') { return call(this.r, 'POST', '/api/checkout/quote', { token, couponId, points }); }
  order(token: string, couponId: number | null = null, points: string = '') { return call(this.r, 'POST', '/api/orders', { token, couponId, points }); }
  /** 담기 → 주문서 → 주문. 주문 응답을 돌려준다 */
  async buy(items: [number, number][], opt: { couponId?: number | null; points?: string } = {}) {
    await this.fill(items);
    const co = await this.openCheckout();
    const o = await this.order(co.token, opt.couponId ?? null, opt.points ?? '');
    return { ...o, token: co.token as string };
  }
  /** buy 후 201을 확인하고 order 객체를 돌려준다 */
  async buyOk(items: [number, number][], opt: { couponId?: number | null; points?: string } = {}) {
    const o = await this.buy(items, opt);
    expect(o.status, `주문: ${JSON.stringify(o.body)}`).toBe(201);
    return o.body.order;
  }
  async orders() { const x = await call(this.r, 'GET', '/api/orders'); expect(x.status).toBe(200); return x.body.orders as any[]; }
  orderDetail(no: string) { return call(this.r, 'GET', `/api/orders/${no}`); }
  cancel(no: string) { return call(this.r, 'POST', `/api/orders/${no}/cancel`); }
  async me() { const x = await call(this.r, 'GET', '/api/me'); expect(x.status).toBe(200); return x.body; }
}

type Fixtures = {
  t: TestApi;
  /** 계정으로 로그인한 새 요청 컨텍스트(계정마다 별도 sid 쿠키) */
  as: (acc: AccountKey) => Promise<Shop>;
  /** 로그인하지 않은 요청 컨텍스트 */
  anon: Shop;
  /** page와 쿠키를 공유하는 Shop. loginPage 뒤에 쓴다 */
  ui: Shop;
  /** 동시성 로그 등 실행 결과 폴더 (reports/<단계>/<실행>/) */
  runDir: string;
  _resetAndRelease: void;
};

export const test = base.extend<Fixtures>({
  t: async ({}, use) => {
    const r = await pwRequest.newContext({ baseURL: BASE_URL });
    await use(new TestApi(r));
    await r.dispose();
  },
  // 모든 테스트: 시작 때 /test/reset, 끝날 때 /test/clock 해제
  _resetAndRelease: [async ({ t }, use) => {
    await t.reset();
    await use();
    await t.clock(null);
  }, { auto: true }],
  as: async ({}, use) => {
    const made: APIRequestContext[] = [];
    await use(async (acc) => {
      const r = await pwRequest.newContext({ baseURL: BASE_URL });
      made.push(r);
      const s = new Shop(r, ACC[acc].email);
      const x = await s.login(ACC[acc].email, ACC[acc].password);
      expect(x.status, `로그인 ${acc}`).toBe(200);
      return s;
    });
    for (const r of made) await r.dispose();
  },
  anon: async ({}, use) => {
    const r = await pwRequest.newContext({ baseURL: BASE_URL });
    await use(new Shop(r));
    await r.dispose();
  },
  ui: async ({ page }, use) => { await use(new Shop(page.request)); },
  runDir: async ({}, use) => {
    const d = process.env.RUN_DIR ?? join('reports', '3-2', 'adhoc');
    mkdirSync(d, { recursive: true });
    await use(d);
  },
});
export { expect };

/** 화면 쪽 로그인: page와 같은 쿠키 저장소로 로그인 */
export async function loginPage(page: Page, acc: AccountKey) {
  const x = await call(page.request, 'POST', '/api/login', { email: ACC[acc].email, password: ACC[acc].password });
  expect(x.status, `로그인 ${acc}`).toBe(200);
}

export const tcId = (info: TestInfo) => info.title.match(/^TC-[A-Z]+-\d{3}/)?.[0] ?? 'UNKNOWN';

/** 판정에서 Blocked로 볼 사유를 남긴다(R4). scripts/judge.mjs가 읽는다 */
export function markBlocked(info: TestInfo, why: string) {
  info.annotations.push({ type: 'blocked', description: why });
}

/** 회차 로그를 reports/<단계>/<실행>/concurrency/<TC>.jsonl에 남긴다 */
export function logRound(runDir: string, info: TestInfo, record: object) {
  const d = join(runDir, 'concurrency');
  mkdirSync(d, { recursive: true });
  appendFileSync(join(d, `${tcId(info)}.jsonl`), JSON.stringify(record) + '\n');
}

export type Timed<T> = T & { sentAt: number; respondedAt: number };

/**
 * 요청들을 동시에 보낸다. 겹침 = 모든 요청의 보낸 시각 < 첫 응답 받은 시각 (tc/README.md).
 * 시각은 클라이언트 기준(performance.now, ms). 서버가 순서대로 처리했는지는 알 수 없다.
 */
export async function fireTogether<T>(fns: (() => Promise<T>)[]) {
  const t0 = performance.now();
  const results = await Promise.all(fns.map(async (fn) => {
    const sentAt = performance.now() - t0;
    const r = await fn();
    return { ...(r as any), sentAt, respondedAt: performance.now() - t0 } as Timed<T>;
  }));
  const lastSent = Math.max(...results.map(r => r.sentAt));
  const firstResp = Math.min(...results.map(r => r.respondedAt));
  return { results, overlapped: lastSent < firstResp, lastSent, firstResp };
}

/**
 * 동시성 TC 공통 진행: 겹친 회차가 need(20)회가 될 때까지 최대 maxTries회 반복.
 * 겹치지 않은 회차는 판정에서 뺀다. need에 못 미치면 Blocked(R4).
 * round()는 회차 하나를 준비·실행하고 {overlapped, ...기록}을 돌려준다. check()는 겹친 회차의 판정(expect).
 */
export async function runRounds(info: TestInfo, runDir: string, opt: {
  need?: number; maxTries?: number; trial?: number;
  round: (i: number) => Promise<{ overlapped: boolean; log: object; check: () => Promise<void> | void }>;
}) {
  const need = opt.need ?? 20, maxTries = opt.maxTries ?? 40, trial = opt.trial ?? 2;
  let ok = 0, tries = 0, trialOverlap = 0;
  // 시범 회차: 겹침이 생기는지 먼저 확인(판정에도 포함)
  while (ok < need && tries < maxTries) {
    tries++;
    const r = await opt.round(tries);
    logRound(runDir, info, { tc: tcId(info), round: tries, trial: tries <= trial, overlapped: r.overlapped, ...r.log });
    if (tries <= trial && r.overlapped) trialOverlap++;
    if (tries === trial && trialOverlap === 0) {
      markBlocked(info, `시범 ${trial}회에서 겹침이 한 번도 생기지 않음`);
      return { ok, tries };
    }
    if (!r.overlapped) continue;
    await r.check();
    ok++;
  }
  info.annotations.push({ type: 'rounds', description: `겹친 회차 ${ok}/${tries} (필요 ${need})` });
  if (ok < need) markBlocked(info, `겹친 회차 ${ok}회 < ${need}회`);
  return { ok, tries };
}
