// 9-2 봉인 전 보완 실행(7·8단계 결과와 별개). v2 서버(포트 3000, TEST_MODE=1)에 API로만 요청한다.
// 사용: node supp9.mjs --selfcheck <출력>   (판정 함수 자가 검증, 서버 불필요)
//       node supp9.mjs <출력 txt> <출력 json>  (본 실행 1회)
import fs from 'node:fs';

// ── 판정 ──────────────────────────────────────────────
// 기대 객체의 키마다 실제 값과 비교한다. 값이 없으면(undefined) 판정 불가 → Blocked(R4).
// {$oneOf:[...]}는 나열한 값 중 하나면 맞음. 요청 실패·타임아웃은 Blocked(R3).
const same = (e, a) => JSON.stringify(e) === JSON.stringify(a);
export function cmp(expected, actual) {
  const diffs = []; let blocked = false;
  for (const [k, e] of Object.entries(expected)) {
    const a = actual == null ? undefined : actual[k];
    if (a === undefined) { blocked = true; diffs.push(`${k}: 값 없음(기대 ${JSON.stringify(e)})`); continue; }
    const ok = e && typeof e === 'object' && '$oneOf' in e ? e.$oneOf.some(x => same(x, a)) : same(e, a);
    if (!ok) diffs.push(`${k}: 기대 ${JSON.stringify(e)} / 실제 ${JSON.stringify(a)}`);
  }
  const fail = diffs.some(d => !d.includes('값 없음'));
  return { result: fail ? 'Fail' : blocked ? 'Blocked' : 'Pass', diffs };
}
// R2: Fail > Blocked > Pass. 실행된 확인이 하나도 없으면 Blocked(R4, 의도한 확인이 실행되지 않음)
export function combine(rs) {
  if (!rs.length) return 'Blocked';
  if (rs.includes('Fail')) return 'Fail';
  if (rs.includes('Blocked')) return 'Blocked';
  return 'Pass';
}

if (process.argv[2] === '--selfcheck') {
  const cases = [
    ['같은 값', { a: 1 }, { a: 1 }, 'Pass'],
    ['다른 값', { a: 1 }, { a: 2 }, 'Fail'],
    ['0 = 0', { a: 0 }, { a: 0 }, 'Pass'],
    ['0 vs null', { a: 0 }, { a: null }, 'Fail'],
    ['값 없음', { a: 0 }, {}, 'Blocked'],
    ['응답 없음(null)', { a: 1 }, null, 'Blocked'],
    ['음수', { a: 1 }, { a: -1 }, 'Fail'],
    ['소수', { a: 1 }, { a: 1.5 }, 'Fail'],
    ['빈 문자열 = 빈 문자열', { a: '' }, { a: '' }, 'Pass'],
    ['빈 문자열 vs null', { a: '' }, { a: null }, 'Fail'],
    ['숫자 vs 문자열', { a: 1000 }, { a: '1000' }, 'Fail'],
    ['쉼표 문자열 같음', { a: '1,000' }, { a: '1,000' }, 'Pass'],
    ['큰 수', { a: 1e15 }, { a: 1e15 }, 'Pass'],
    ['큰 수 1 차이', { a: 1e15 }, { a: 1e15 + 1 }, 'Fail'],
    ['배열 같음', { a: ['1:사용 가능'] }, { a: ['1:사용 가능'] }, 'Pass'],
    ['배열 순서 다름', { a: [1, 2] }, { a: [2, 1] }, 'Fail'],
    ['oneOf 0', { a: { $oneOf: [0, null] } }, { a: 0 }, 'Pass'],
    ['oneOf null', { a: { $oneOf: [0, null] } }, { a: null }, 'Pass'],
    ['oneOf 밖', { a: { $oneOf: [0, null] } }, { a: 1 }, 'Fail'],
    ['Fail과 값 없음 함께', { a: 1, b: 2 }, { a: 9 }, 'Fail'],
    ['Pass와 값 없음 함께', { a: 1, b: 2 }, { a: 1 }, 'Blocked'],
  ];
  const comb = [[['Pass', 'Pass'], 'Pass'], [['Pass', 'Fail', 'Blocked'], 'Fail'], [['Pass', 'Blocked'], 'Blocked'], [[], 'Blocked']];
  const lines = ['| 입력 | 기대 판정 | 실제 판정 | 일치 |', '|---|---|---|---|']; let bad = 0;
  for (const [n, e, a, want] of cases) { const got = cmp(e, a).result; if (got !== want) bad++; lines.push(`| cmp: ${n} | ${want} | ${got} | ${got === want ? 'O' : 'X'} |`); }
  for (const [rs, want] of comb) { const got = combine(rs); if (got !== want) bad++; lines.push(`| combine: [${rs.join(', ')}] | ${want} | ${got} | ${got === want ? 'O' : 'X'} |`); }
  // 요청 실패·타임아웃 → Blocked (아래 group()의 try/catch와 같은 처리를 가짜 요청으로 확인)
  for (const [n, fn] of [['요청 예외', async () => { throw new Error('ECONNREFUSED'); }], ['타임아웃', async () => { await fetch('http://10.255.255.1:9', { signal: AbortSignal.timeout(300) }); }]]) {
    const r = await guarded(fn); if (r !== 'Blocked') bad++; lines.push(`| run: ${n} | Blocked | ${r} | ${r === 'Blocked' ? 'O' : 'X'} |`);
  }
  lines.push('', `불일치 ${bad} / ${cases.length + comb.length + 2}`);
  fs.writeFileSync(process.argv[3], lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exit(bad ? 1 : 0);
}
async function guarded(fn) { try { await fn(); return 'ran'; } catch { return 'Blocked'; } }

// ── API ──────────────────────────────────────────────
const B = 'http://localhost:3000';
const ACC = { normal: ['normal@minishop.test', 'normal1234'], rich: ['rich@minishop.test', 'rich1234'], new: ['new@minishop.test', 'new1234'] };
const out = []; const checks = [];
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };
async function call(method, path, body, cookie) {
  const r = await fetch(B + path, { method, signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, body: j, setCookie: r.headers.get('set-cookie') };
}
const T = async (p, b) => { const x = await call('POST', p, b); if (x.status !== 200) throw new Error(`${p} ${x.status} ${JSON.stringify(x.body)}`); return x.body; };
async function login(acc) { const x = await call('POST', '/api/login', { email: ACC[acc][0], password: ACC[acc][1] }); return x.setCookie.split(';')[0]; }
async function fill(c, items) { for (const [id, q] of items) { const x = await call('POST', '/api/cart', { productId: id, qty: q }, c); if (x.status !== 200 && x.status !== 201) throw new Error(`cart ${id}×${q} ${x.status}`); } }
const co = async c => (await call('POST', '/api/checkout', undefined, c)).body;
const quote = async (c, token, couponId, points) => (await call('POST', '/api/checkout/quote', { token, couponId, points }, c)).body;
const order = async (c, token, couponId, points) => call('POST', '/api/orders', { token, couponId, points }, c);
const me = async c => (await call('GET', '/api/me', undefined, c)).body;
const stock = async id => { const p = (await call('GET', `/api/products/${id}`)).body; const x = p?.product ?? p; return { stock: x?.stock, soldOut: x?.soldOut }; };
const detail = async (c, no) => { const d = (await call('GET', `/api/orders/${no}`, undefined, c)).body; return d?.order ?? d; };
const cancel = async (c, no) => call('POST', `/api/orders/${no}/cancel`, undefined, c);
const Q = q => ({ d: q?.couponDiscount, p: q?.pointsUsed, fee: q?.shippingFee, total: q?.total, earn: q?.earnPoints, limit: q?.pointLimit, cErr: q?.couponError ?? null, pErr: q?.pointsError || null, canOrder: q?.canOrder });
const O = o => { const b = o.body?.order ?? o.body; return { status: o.status, err: o.body?.error ?? null, d: b?.couponDiscount, p: b?.pointsUsed, fee: b?.shippingFee, total: b?.total, earn: b?.earnPoints, orderNo: b?.orderNo }; };
const cpn = m => (m?.coupons ?? []).map(x => `${x.id}:${x.statusLabel}`);
const cnt = (m, id) => (m?.coupons ?? []).filter(x => x.id === id).length;
const E_PT = r => `포인트를 사용할 수 없습니다 (${r})`;

// 확인 하나 = 기대 객체 하나. 예외가 나면 그 확인과 같은 묶음의 남은 확인은 Blocked
function check(item, id, name, expected, actual) {
  const r = cmp(expected, actual); checks.push({ item, id, name, expected, actual, ...r });
  log(`  [${r.result}] ${id} ${name}`, r.diffs.length ? `— ${r.diffs.join('; ')}` : '');
}
async function group(item, id, planned, fn) {
  log(`### ${id}`);
  try { await fn(); } catch (e) {
    log(`  [예외] ${e.message}`);
    for (const n of planned) if (!checks.some(c => c.id === id && c.name === n)) checks.push({ item, id, name: n, result: 'Blocked', diffs: [`실행 안 됨(예외: ${e.message})`] });
  }
  for (const n of planned) if (!checks.some(c => c.id === id && c.name === n)) checks.push({ item, id, name: n, result: 'Blocked', diffs: ['실행 안 됨'] });
}
const setup = async ({ acc = 'normal', pts, price, items, clock } = {}) => {
  await T('/test/reset');
  if (clock) await T('/test/clock', { now: clock });
  if (pts !== undefined) await T('/test/points', { email: ACC[acc][0], points: pts });
  if (price !== undefined) await T('/test/price', { productId: 15, price });
  const c = await login(acc); if (items) await fill(c, items); return c;
};

const startedAt = new Date().toISOString();
log(`# 9-2 봉인 전 보완 실행 출력 (시작 ${startedAt})`);

// ── 확인 1 ──
log('## 확인 1. 실행되지 않은 하위 단계');
await group(1, '1-1 TC-PNT-025 (b)', ['quote 18500', 'quote 18501', '주문 18500'], async () => {
  const c = await setup({ pts: 50000, price: 40001, items: [[15, 1]] }); const k = await co(c);
  const a = await quote(c, k.token, 1, '18500'); log('  quote 18500', Q(a));
  check(1, '1-1 TC-PNT-025 (b)', 'quote 18500', { d: 3000, limit: 18500, pErr: null, canOrder: true }, Q(a));
  const b = await quote(c, k.token, 1, '18501'); log('  quote 18501', Q(b));
  check(1, '1-1 TC-PNT-025 (b)', 'quote 18501', { limit: 18500, pErr: '사용 한도 초과', canOrder: false }, Q(b));
  const o = await order(c, k.token, 1, '18500'); log('  주문 18500', O(o));
  check(1, '1-1 TC-PNT-025 (b)', '주문 18500', { status: 201, d: 3000, p: 18500, fee: 0, total: 18501, earn: 185 }, O(o));
});

async function cnl13a(id, extra) {
  const c = await setup({ items: [[6, 4]] }); const k = await co(c);
  const o = await order(c, k.token, 1, '5000'); const oo = O(o); log('  주문', oo);
  const m0 = await me(c); const s0 = await stock(6); log('  주문 뒤 보유', m0?.points, '쿠폰', cpn(m0), 'id6', s0);
  const x = await cancel(c, oo.orderNo); const dt = await detail(c, oo.orderNo);
  const m1 = await me(c); const s1 = await stock(6); log('  취소', x.status, '상태', dt?.statusLabel, '→ 보유', m1?.points, '쿠폰', cpn(m1), 'id6', s1);
  return { c, oo, m0, s0, x, dt, m1, s1 };
}
await group(1, '1-2 TC-CNL-013 (a)', ['주문', '주문 뒤', '취소 뒤 상태', '취소 뒤 보유 포인트', '취소 뒤 쿠폰', '취소 뒤 재고', '다시 주문'], async () => {
  const id = '1-2 TC-CNL-013 (a)'; const r = await cnl13a();
  check(1, id, '주문', { status: 201, total: 15000, earn: 120 }, r.oo);
  check(1, id, '주문 뒤', { points: 0, hasCoupon1: false, stock: 96 }, { points: r.m0?.points, hasCoupon1: cnt(r.m0, 1) > 0, stock: r.s0.stock });
  check(1, id, '취소 뒤 상태', { status: 200, label: '취소됨' }, { status: r.x.status, label: r.dt?.statusLabel });
  check(1, id, '취소 뒤 보유 포인트', { points: 5000 }, { points: r.m1?.points });
  check(1, id, '취소 뒤 쿠폰', { coupon1: '사용 가능' }, { coupon1: r.m1?.coupons?.find(x => x.id === 1)?.statusLabel ?? null });
  check(1, id, '취소 뒤 재고', { stock: 100 }, { stock: r.s1.stock });
  await fill(r.c, [[6, 4]]); const k2 = await co(r.c);
  const q2 = await quote(r.c, k2.token, 1, '5000'); log('  다시 quote(쿠폰 1, 5000)', Q(q2));
  const o2 = await order(r.c, k2.token, 1, '5000'); log('  다시 주문', O(o2));
  check(1, id, '다시 주문', { status: 201 }, O(o2));
});

await group(1, '1-3 TC-CNL-013 (b)', ['주문', '취소', '보유 포인트', '쿠폰 기간 만료', '재고'], async () => {
  const id = '1-3 TC-CNL-013 (b)';
  await T('/test/reset');
  const g = await T('/test/coupons', { email: ACC.new[0], type: 'fixed', expiresOn: '2026-12-31' }); const cid = g.coupon.id; log('  지급 쿠폰', g.coupon);
  await T('/test/points', { email: ACC.new[0], points: 5000 }); await T('/test/clock', { now: '2026-12-31T10:00:00+09:00' });
  const c = await login('new'); await fill(c, [[6, 4]]); const k = await co(c);
  const o = await order(c, k.token, cid, '5000'); const oo = O(o); log('  주문', oo);
  check(1, id, '주문', { status: 201, total: 15000 }, oo);
  await T('/test/clock', { now: '2027-01-01T00:00:00+09:00' });
  const x = await cancel(c, oo.orderNo); const m = await me(c); const s = await stock(6);
  log('  취소', x.status, x.body?.error ?? '', '→ 보유', m?.points, '쿠폰', cpn(m), 'id6', s);
  check(1, id, '취소', { status: 200 }, { status: x.status });
  check(1, id, '보유 포인트', { points: 5000 }, { points: m?.points });
  check(1, id, '쿠폰 기간 만료', { label: '기간 만료', count: 1 }, { label: m?.coupons?.find(z => z.id === cid)?.statusLabel ?? null, count: cnt(m, cid) });
  check(1, id, '재고', { stock: 100 }, { stock: s.stock });
});

await group(1, '1-4 TC-CNL-015', ['취소', '재취소', '보유 포인트', '쿠폰 1장', '재고'], async () => {
  const id = '1-4 TC-CNL-015'; const r = await cnl13a();
  check(1, id, '취소', { status: 200 }, { status: r.x.status });
  const y = await cancel(r.c, r.oo.orderNo); const m = await me(r.c); const s = await stock(6);
  log('  재취소', y.status, y.body?.error ?? '', '→ 보유', m?.points, '쿠폰', cpn(m), 'id6', s);
  check(1, id, '재취소', { status: 400, err: '이미 취소된 주문입니다' }, { status: y.status, err: y.body?.error ?? null });
  check(1, id, '보유 포인트', { points: 5000 }, { points: m?.points });
  check(1, id, '쿠폰 1장', { count: 1, label: '사용 가능' }, { count: cnt(m, 1), label: m?.coupons?.find(z => z.id === 1)?.statusLabel ?? null });
  check(1, id, '재고', { stock: 100 }, { stock: s.stock });
});

await group(1, '1-5 TC-SHP-010 (b)(c) API', ['(b) 40000', '(c) 40001'], async () => {
  for (const [n, price] of [['(b) 40000', 40000], ['(c) 40001', 40001]]) {
    const c = await setup({ acc: 'new', price, items: [[15, 1]] }); const k = await co(c);
    const v = { fee: k?.shippingFee, remain: k?.freeShippingRemaining, subtotal: k?.subtotal }; log(`  ${n} 주문서`, v);
    check(1, '1-5 TC-SHP-010 (b)(c) API', n, { subtotal: price, fee: 0, remain: { $oneOf: [0, null] } }, v);
  }
});

// ── 확인 2 ──
log('## 확인 2. 쿠폰 할인 뒤 홀수 금액의 한도 버림, 정률 최대 할인 50,000 근처');
for (const [id, price, cp, d, L, fee, total, earn] of [
  ['2-1 20,001·정액', 20001, 1, 3000, 8500, 3000, 11501, 85],
  ['2-2 33,336·정률', 33336, 2, 3333, 15001, 3000, 18002, 150],
  ['2-3 49,999·정률', 49999, 2, 4999, 22500, 0, 22500, 225],
  ['2-4 50,000·정률', 50000, 2, 5000, 22500, 0, 22500, 225],
  ['2-5 50,001·정률', 50001, 2, 5000, 22500, 0, 22501, 225],
]) {
  await group(2, id, ['quote L', 'quote L+1', '주문 L', '주문 L+1'], async () => {
    let c = await setup({ pts: 50000, price, items: [[15, 1]] }); let k = await co(c);
    const a = await quote(c, k.token, cp, String(L)); log(`  quote ${L}`, Q(a));
    check(2, id, 'quote L', { d, limit: L, pErr: null, canOrder: true, fee, total, earn }, Q(a));
    const b = await quote(c, k.token, cp, String(L + 1)); log(`  quote ${L + 1}`, Q(b));
    check(2, id, 'quote L+1', { d, limit: L, pErr: '사용 한도 초과', canOrder: false }, Q(b));
    const o = await order(c, k.token, cp, String(L)); log(`  주문 ${L}`, O(o));
    check(2, id, '주문 L', { status: 201, d, p: L, fee, total, earn }, O(o));
    c = await setup({ pts: 50000, price, items: [[15, 1]] }); k = await co(c);
    const o2 = await order(c, k.token, cp, String(L + 1)); log(`  주문 ${L + 1}`, O(o2));
    check(2, id, '주문 L+1', { status: 400, err: E_PT('사용 한도 초과') }, O(o2));
  });
}

// ── 확인 3 ──
log('## 확인 3. 함께 쓴 주문 취소: 재고·만료 쿠폰·재취소');
async function c3order(id) {
  const c = await setup({ clock: '2027-12-31T10:00:00+09:00', items: [[8, 1], [15, 5]] }); const k = await co(c);
  const q = await quote(c, k.token, 2, '1234'); log('  quote', Q(q));
  const o = await order(c, k.token, 2, '1234'); const oo = O(o); log('  주문', oo);
  const m = await me(c); const s8 = await stock(8), s15 = await stock(15); log('  주문 뒤 보유', m?.points, '쿠폰', cpn(m), 'id8', s8, 'id15', s15);
  check(3, id, '주문', { status: 201, d: 3000, limit: 13500, p: 1234, fee: 3000, total: 28766 }, { ...oo, limit: q?.pointLimit });
  check(3, id, '주문 뒤', { points: 3766, has2: false, s8: 0, sold8: true, s15: 195 }, { points: m?.points, has2: cnt(m, 2) > 0, s8: s8.stock, sold8: s8.soldOut, s15: s15.stock });
  return { c, oo };
}
async function c3after(id, tag, c, no, label) {
  const m = await me(c); const s8 = await stock(8), s15 = await stock(15);
  log(`  ${tag} → 보유`, m?.points, '쿠폰', cpn(m), 'id8', s8, 'id15', s15);
  check(3, id, `${tag} 보유 포인트`, { points: 5000 }, { points: m?.points });
  check(3, id, `${tag} 쿠폰`, { label2: label, count2: 1, total: 2 }, { label2: m?.coupons?.find(z => z.id === 2)?.statusLabel ?? null, count2: cnt(m, 2), total: m?.coupons?.length });
  check(3, id, `${tag} 재고`, { s8: 1, sold8: false, s15: 200 }, { s8: s8.stock, sold8: s8.soldOut, s15: s15.stock });
}
for (const [id, when, label] of [['3-A 23:59:59 취소', '2027-12-31T23:59:59+09:00', '사용 가능'], ['3-B 00:00:00 취소', '2028-01-01T00:00:00+09:00', '기간 만료']]) {
  const planned = ['주문', '주문 뒤', '취소', '취소 뒤 보유 포인트', '취소 뒤 쿠폰', '취소 뒤 재고', '재취소', '재취소 뒤 보유 포인트', '재취소 뒤 쿠폰', '재취소 뒤 재고'];
  if (id.startsWith('3-B')) planned.push('만료 쿠폰 사용 불가');
  await group(3, id, planned, async () => {
    const { c, oo } = await c3order(id);
    await T('/test/clock', { now: when });
    const x = await cancel(c, oo.orderNo); const dt = await detail(c, oo.orderNo);
    log('  취소', x.status, x.body?.error ?? '', '상태', dt?.statusLabel, 'cancel 응답', x.body);
    check(3, id, '취소', { status: 200, label: '취소됨' }, { status: x.status, label: dt?.statusLabel });
    await c3after(id, '취소 뒤', c, oo.orderNo, label);
    const y = await cancel(c, oo.orderNo); log('  재취소', y.status, y.body?.error ?? '');
    check(3, id, '재취소', { status: 400, err: '이미 취소된 주문입니다' }, { status: y.status, err: y.body?.error ?? null });
    await c3after(id, '재취소 뒤', c, oo.orderNo, label);
    if (id.startsWith('3-B')) {
      await fill(c, [[6, 6]]); const k = await co(c); const q = await quote(c, k.token, 2, ''); log('  만료 쿠폰 quote', Q(q));
      check(3, id, '만료 쿠폰 사용 불가', { cErr: '쿠폰을 사용할 수 없습니다 (기간 만료)', d: 0, canOrder: false }, Q(q));
    }
  });
}

// ── 확인 4 ──
log('## 확인 4. 주문 API 포인트 입력(쿠폰과 함께) vs quote');
const ok = (p, total, earn) => ({ q: { d: 3000, p, total, earn, pErr: null, canOrder: true }, o: { status: 201, err: null, d: 3000, p, total, earn }, held: 50000 - p });
const bad = { q: { d: 3000, p: 0, total: 20000, pErr: '최소 1,000P', canOrder: false }, o: { status: 400, err: E_PT('최소 1,000P') }, held: 50000 };
for (const [id, raw, want] of [
  ['4-1 " 1000 "', ' 1000 ', ok(1000, 19000, 160)],
  ['4-2 "01000"', '01000', ok(1000, 19000, 160)],
  ['4-3 "1,000"', '1,000', bad],
  ['4-4 "999"', '999', bad],
  ['4-5 "1000"', '1000', ok(1000, 19000, 160)],
  ['4-6 " 8500 "', ' 8500 ', ok(8500, 11500, 85)],
]) {
  await group(4, id, ['quote', '주문', '주문 = quote', '주문 뒤 보유'], async () => {
    const c = await setup({ pts: 50000, price: 20000, items: [[15, 1]] }); const k = await co(c);
    const q = Q(await quote(c, k.token, 1, raw)); log('  quote', q);
    check(4, id, 'quote', want.q, q);
    const o = O(await order(c, k.token, 1, raw)); log('  주문', o);
    check(4, id, '주문', want.o, o);
    const qOk = !q.pErr && !q.cErr, oOk = o.status === 201;
    const eq = qOk ? { ok: oOk, p: o.p, total: o.total, earn: o.earn } : { ok: oOk, reason: String(o.err ?? '').includes(q.pErr ?? '?') };
    check(4, id, '주문 = quote', qOk ? { ok: true, p: q.p, total: q.total, earn: q.earn } : { ok: false, reason: true }, eq);
    const m = await me(c); log('  주문 뒤 보유', m?.points, '쿠폰', cpn(m));
    check(4, id, '주문 뒤 보유', { points: want.held, has1: want.o.status !== 201 }, { points: m?.points, has1: cnt(m, 1) > 0 });
  });
}

await T('/test/reset');
// ── 요약 ──
const items = [1, 2, 3, 4].map(i => ({ item: i, result: combine(checks.filter(c => c.item === i).map(c => c.result)), n: checks.filter(c => c.item === i).length }));
const groups = [...new Set(checks.map(c => c.id))].map(id => ({ id, result: combine(checks.filter(c => c.id === id).map(c => c.result)) }));
log('## 요약');
for (const g of groups) log(`- ${g.id}: ${g.result}`);
for (const i of items) log(`- 확인 ${i.item}: ${i.result} (세부 ${i.n}개: Pass ${checks.filter(c => c.item === i.item && c.result === 'Pass').length}, Fail ${checks.filter(c => c.item === i.item && c.result === 'Fail').length}, Blocked ${checks.filter(c => c.item === i.item && c.result === 'Blocked').length})`);
log(`- 끝 ${new Date().toISOString()}`);
fs.writeFileSync(process.argv[2], out.join('\n') + '\n');
fs.writeFileSync(process.argv[3], JSON.stringify({ startedAt, endedAt: new Date().toISOString(), items, groups, checks }, null, 2) + '\n');
