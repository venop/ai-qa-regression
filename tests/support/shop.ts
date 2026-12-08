// mini-shop 테스트 지원 코드. 근거: docs/release/v1-run.md (계정, 화면 주소, /test/*, 서비스 API)
import { test as base, expect, request as pwRequest, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { appendFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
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
  /** 이 컨텍스트의 쿠키(sid)를 Cookie 헤더 문자열로. fireRaw가 쓴다 */
  async cookieHeader() { return (await this.r.storageState()).cookies.map(c => `${c.name}=${c.value}`).join('; '); }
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

/**
 * 페이지에 전달된 click 이벤트 수를 센다(검토 3-2 R1-11). document에 capture 리스너를 달아
 * selector에 맞는 요소(또는 그 안)로 간 click을 기록한다. 브라우저가 비활성 버튼에 보낸 합성 click을
 * 전달하지 않으면 여기에 남지 않는다. clicksDelivered(page)로 읽는다.
 */
export async function installClickCounter(page: Page, selectors: string[]) {
  await page.evaluate((sels) => {
    const w = window as any;
    w.__clicks = [];
    document.addEventListener('click', (e) => {
      const el = e.target as Element | null;
      const hit = sels.find(s => el?.closest?.(s));
      if (hit) w.__clicks.push({ target: hit, trusted: e.isTrusted, disabled: !!(el?.closest(hit) as any)?.disabled });
    }, true);
  }, selectors);
}
export const clicksDelivered = (page: Page) => page.evaluate(() => (window as any).__clicks ?? []) as Promise<{ target: string; trusted: boolean; disabled: boolean }[]>;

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

/** 동시 요청 하나. label은 로그·결과 종류에 쓰는 이름(예: 일반, 많음, A) */
export type RawReq = { label: string; shop: Shop; method: string; path: string; data?: unknown };
export type RawRes = {
  label: string; slot: number; status: number; body: any;
  /** 모두 performance.now() 기준 ms, 같은 회차의 t0부터 */
  startAt: number; sentAt: number; respondedAt: number; endAt: number;
};

/**
 * 요청들을 배열 순서대로 소켓에 써서 동시에 보낸다(검토 3-2 R3-01).
 * - Playwright 요청 컨텍스트를 거치지 않고 node:http로 직접 보낸다. 계정 쿠키는 각 Shop에서 가져온다.
 * - 요청마다 미리 연결해 둔 keep-alive 소켓을 쓴다(연결 수립 시간이 송신 시각에 섞이지 않게).
 * - sentAt = 요청 바이트를 OS에 다 넘긴 시각('finish'), respondedAt = 응답 헤더를 받은 시각('response').
 * - 겹침 = 요청 구간 [sentAt, respondedAt]이 모두 서로 겹침 = 가장 늦은 sentAt < 가장 이른 respondedAt.
 *   즉 모든 요청을 다 보낸 뒤에야 첫 응답이 왔다. 서버가 안에서 순서대로 처리했는지는 알 수 없다.
 */
export async function fireRaw(reqs: RawReq[]) {
  const url = new URL(BASE_URL);
  const cookies = await Promise.all(reqs.map(q => q.shop.cookieHeader()));
  const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity, scheduling: 'fifo' });
  try {
    // 소켓 미리 연결: 요청 수만큼 동시에 GET /api/session (부작용 없음)
    await Promise.all(reqs.map((_, i) => new Promise<void>((res, rej) => {
      const w = http.request({ host: url.hostname, port: url.port, path: '/api/session', method: 'GET', agent, headers: { cookie: cookies[i] } }, r => { r.resume(); r.on('end', () => res()); });
      w.on('error', rej); w.end();
    })));
    const t0 = performance.now();
    const now = () => performance.now() - t0;
    const ps = reqs.map((q, i) => new Promise<RawRes>((resolve, reject) => {
      const payload = q.data === undefined ? undefined : JSON.stringify(q.data);
      const rec: any = { label: q.label, slot: i, startAt: now() };
      const req = http.request({
        host: url.hostname, port: url.port, path: q.path, method: q.method, agent,
        headers: { cookie: cookies[i], ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : { 'content-length': 0 }) },
      }, res => {
        rec.respondedAt = now(); rec.status = res.statusCode;
        let buf = ''; res.setEncoding('utf8');
        res.on('data', d => { buf += d; });
        res.on('end', () => { rec.endAt = now(); try { rec.body = buf ? JSON.parse(buf) : null; } catch { rec.body = buf; } resolve(rec); });
      });
      req.on('finish', () => { rec.sentAt = now(); });
      req.on('error', reject);
      req.end(payload);
    }));
    const results = await Promise.all(ps);
    const lastSent = Math.max(...results.map(r => r.sentAt));
    const firstResp = Math.min(...results.map(r => r.respondedAt));
    return { results, overlapped: lastSent < firstResp, lastSent, firstResp };
  } finally {
    agent.destroy();
  }
}

/** 로그용 요약 */
export const briefRaw = (rs: RawRes[]) => rs.map(r => ({
  label: r.label, slot: r.slot, startAt: +r.startAt.toFixed(3), sentAt: +r.sentAt.toFixed(3), respondedAt: +r.respondedAt.toFixed(3), endAt: +r.endAt.toFixed(3),
  status: r.status, orderNo: r.body?.order?.orderNo, error: r.body?.error,
}));

/** i번째 회차의 송신 순서: 배열을 i만큼 돌린다(계정마다 먼저 보내는 회차가 돌아가며 생김) */
export const rotate = <T,>(xs: T[], i: number) => xs.map((_, k) => xs[(k + i) % xs.length]);

/**
 * 동시성 TC 공통 진행(검토 3-2 R3-02~R3-05, tc/README.md).
 * - 시범 trial(2)회: 겹침이 생기는지만 본다. 판정에 넣지 않는다. 한 번도 겹치지 않으면 Blocked(R4).
 * - 본 회차: 겹친 회차가 need(20)회가 되고, outcomes의 결과 종류가 모두 1회 이상 나올 때까지 최대 maxTries(40)회.
 * - 겹치지 않은 회차는 판정에서 뺀다. 겹친 회차 < need이거나 나오지 않은 결과 종류가 있으면 Blocked(R4).
 * round(i, phase)는 회차 하나를 준비·실행하고 {overlapped, outcome, log, check}를 돌려준다.
 * check()는 겹친 본 회차의 판정(expect). outcome은 그 회차 결과의 종류(예: "일반 성공").
 */
export async function runRounds(info: TestInfo, runDir: string, opt: {
  need?: number; maxTries?: number; trial?: number; outcomes: string[];
  round: (i: number, phase: 'trial' | 'main') => Promise<{ overlapped: boolean; outcome: string; log: object; check: () => Promise<void> | void }>;
}) {
  const need = opt.need ?? 20, maxTries = opt.maxTries ?? 40, trial = opt.trial ?? 2;
  const tc = tcId(info);
  let trialOverlap = 0;
  for (let i = 1; i <= trial; i++) {
    const r = await opt.round(i - 1, 'trial');
    logRound(runDir, info, { tc, phase: 'trial', round: i, overlapped: r.overlapped, outcome: r.outcome, ...r.log });
    if (r.overlapped) trialOverlap++;
  }
  if (trialOverlap === 0) { markBlocked(info, `시범 ${trial}회에서 겹침이 한 번도 생기지 않음`); return { ok: 0, tries: 0 }; }
  const count: Record<string, number> = Object.fromEntries(opt.outcomes.map(o => [o, 0]));
  let ok = 0, tries = 0;
  const done = () => ok >= need && opt.outcomes.every(o => count[o] > 0);
  while (!done() && tries < maxTries) {
    tries++;
    const r = await opt.round(tries - 1, 'main');
    logRound(runDir, info, { tc, phase: 'main', round: tries, overlapped: r.overlapped, outcome: r.outcome, ...r.log });
    if (!r.overlapped) continue;
    await r.check();
    ok++;
    count[r.outcome] = (count[r.outcome] ?? 0) + 1;
  }
  info.annotations.push({ type: 'rounds', description: `겹친 회차 ${ok}/${tries} (필요 ${need})` });
  info.annotations.push({ type: 'outcomes', description: JSON.stringify(count) });
  if (ok < need) markBlocked(info, `겹친 회차 ${ok}회 < ${need}회`);
  const missing = opt.outcomes.filter(o => !count[o]);
  if (missing.length) markBlocked(info, `나오지 않은 결과: ${missing.join(', ')}`);
  return { ok, tries, count };
}
