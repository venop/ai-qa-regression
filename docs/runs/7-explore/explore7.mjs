// 7단계 탐색 테스트(선정 결과와 별개). v2 서버(포트 3000, TEST_MODE=1)에 API로만 요청한다.
const B = 'http://localhost:3000';
const ACC = { normal: ['normal@minishop.test', 'normal1234'], rich: ['rich@minishop.test', 'rich1234'], new: ['new@minishop.test', 'new1234'] };
const out = [];
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };
async function call(method, path, body, cookie) {
  const r = await fetch(B + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, body: j, setCookie: r.headers.get('set-cookie') };
}
const T = (p, b) => call('POST', p, b);
async function login(acc) { const x = await call('POST', '/api/login', { email: ACC[acc][0], password: ACC[acc][1] }); return x.setCookie.split(';')[0]; }
async function fill(c, items) { for (const [id, q] of items) await call('POST', '/api/cart', { productId: id, qty: q }, c); }
async function co(c) { return (await call('POST', '/api/checkout', undefined, c)).body; }
const quote = async (c, token, couponId, points) => (await call('POST', '/api/checkout/quote', { token, couponId, points }, c)).body;
const order = async (c, token, couponId, points) => call('POST', '/api/orders', { token, couponId, points }, c);
const pickQ = q => ({ d: q.couponDiscount, p: q.pointsUsed, fee: q.shippingFee, total: q.total, earn: q.earnPoints, limit: q.pointLimit, cErr: q.couponError ?? null, pErr: q.pointsError || null, canOrder: q.canOrder, remain: q.freeShippingRemaining });

// X1 적립 예정 포인트: 포인트 사용분이 적립 계산에 어떻게 빠지는가
log('## X1 적립 예정 포인트(earnPoints)');
for (const [label, acc, pts, items, price, coupon, list] of [
  ['많음 50,000P, id10×2(30,000), 쿠폰 없음', 'rich', 50000, [[10, 2]], null, null, ['', '1000', '1001', '1050', '1500', '1999', '2000', '2001']],
  ['일반 50,000P, id6×4(20,000), 정액 쿠폰', 'normal', 50000, [[6, 4]], null, 1, ['1000', '1001', '1500', '1999']],
]) {
  await T('/test/reset'); await T('/test/points', { email: ACC[acc][0], points: pts });
  const c = await login(acc); await fill(c, items); const k = await co(c);
  log(`- ${label}`);
  for (const p of list) { const q = await quote(c, k.token, coupon, p); log(`  - points "${p}":`, pickQ(q)); }
}

// X2 주문 API의 포인트 한도: 쿠폰 할인을 빼지 않은 한도로 검사하는가
log('## X2 주문 API 포인트 한도(쿠폰 사용)');
for (const pts of ['18501', '20000', '20001']) {
  await T('/test/reset'); await T('/test/points', { email: ACC.normal[0], points: 50000 }); await T('/test/price', { productId: 15, price: 40000 });
  const c = await login('normal'); await fill(c, [[15, 1]]); const k = await co(c);
  const q = await quote(c, k.token, 1, pts);
  const o = await order(c, k.token, 1, pts);
  log(`- 합계 40,000 + 정액, points ${pts}: quote`, { limit: q.pointLimit, pErr: q.pointsError || null, canOrder: q.canOrder }, '→ 주문', o.status, o.body?.error ?? { p: o.body?.order?.pointsUsed ?? o.body?.pointsUsed, total: o.body?.order?.total ?? o.body?.total });
}
await T('/test/reset'); await T('/test/points', { email: ACC.normal[0], points: 50000 }); await T('/test/price', { productId: 15, price: 40000 });
{ const c = await login('normal'); await fill(c, [[15, 1]]); const k = await co(c); const o = await order(c, k.token, null, '20001'); log('- 합계 40,000, 쿠폰 없음, points 20001 → 주문', o.status, o.body?.error ?? 'OK'); }

// X3 함께 쓴 주문 취소 복원
log('## X3 함께 쓴 주문 취소 → 복원');
for (const [pts, coupon] of [['5000', 1], ['1000', 1], ['5000', null]]) {
  await T('/test/reset');
  const c = await login('normal'); await fill(c, [[6, 4]]); const k = await co(c);
  const o = await order(c, k.token, coupon, pts); const no = o.body?.order?.orderNo ?? o.body?.orderNo;
  const d = (await call('GET', `/api/orders/${no}`, undefined, c)).body; const od = d.order ?? d;
  const x = await call('POST', `/api/orders/${no}/cancel`, undefined, c);
  const me = (await call('GET', '/api/me', undefined, c)).body;
  log(`- 쿠폰 ${coupon ?? '없음'}, points ${pts}: 주문 ${o.status}, cancelPreview`, od.cancelPreview ?? null, '→ 취소', x.status, '→ 보유', me.points, '쿠폰', me.coupons.map(c => `${c.id}:${c.statusLabel}`));
}

// X4 포인트 오류 순서(B-05)
log('## X4 포인트 오류 순서');
for (const [label, held, items, p] of [
  ['보유 3,000, 합계 4,000(한도 2,000), 3,500 → 보유·한도 모두 초과', 3000, [[15, 4]], '3500'],
  ['보유 3,000, 합계 30,000(한도 15,000), 3,500 → 보유만 초과', 3000, [[10, 2]], '3500'],
  ['보유 50,000, 합계 4,000(한도 2,000), 3,500 → 한도만 초과', 50000, [[15, 4]], '3500'],
  ['보유 500, 합계 20,000, 800 → 최소·보유', 500, [[6, 4]], '800'],
  ['보유 500, 합계 1,000×? id15×1, 800 → 최소·보유·한도', 500, [[15, 1]], '800'],
]) {
  await T('/test/reset'); await T('/test/points', { email: ACC.rich[0], points: held });
  const c = await login('rich'); await fill(c, items); const k = await co(c);
  const q = await quote(c, k.token, null, p);
  const o = await order(c, k.token, null, p);
  log(`- ${label}: quote`, { limit: q.pointLimit, pErr: q.pointsError || null }, '/ 주문', o.status, o.body?.error ?? 'OK');
}

// X5 QV-01 (b)(c): TC-ORD-032에서 (a) 실패로 실행되지 않은 부분
log('## X5 QV-01 (b)(c)');
await T('/test/reset'); await T('/test/price', { productId: 15, price: 19999 }); await T('/test/points', { email: ACC.normal[0], points: 20000 });
{ const c = await login('normal'); await fill(c, [[15, 1]]); const k = await co(c);
  for (const p of ['9999', '10000']) { const q = await quote(c, k.token, 1, p); log(`- 합계 19,999 + 정액(미달), 보유 20,000, points ${p}:`, pickQ(q)); }
  const o = await order(c, k.token, 1, '10000'); log('- 같은 값 10000으로 주문:', o.status, o.body?.error ?? 'OK'); }

// X6 무료 배송 남은 금액(API)
log('## X6 무료 배송 남은 금액(주문서 응답)');
for (const price of [12000, 29999, 30000, 39999, 40000]) {
  await T('/test/reset'); await T('/test/price', { productId: 15, price });
  const c = await login('new'); await fill(c, [[15, 1]]); const k = await co(c);
  const cart = (await call('GET', '/api/cart', undefined, c)).body;
  log(`- 합계 ${price}: checkout`, { fee: k.shippingFee ?? k.amounts?.shippingFee, remain: k.freeShippingRemaining ?? k.amounts?.freeShippingRemaining }, '/ 응답 키', Object.keys(k), '/ 장바구니 문구', cart.freeShippingNotice ?? null);
}
await T('/test/reset');
const fs = await import('node:fs');
fs.writeFileSync(process.argv[2], out.join('\n') + '\n');
