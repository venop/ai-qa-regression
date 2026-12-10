// tc/testcases.csv의 "근거" 열을 읽어 기획 항목별 TC 연결을 검사하고 tc/traceability.md를 만든다.
// 사용: node scripts/check-traceability.mjs   (누락·알 수 없는 근거 ID가 있으면 exit 1)
import { readFileSync, writeFileSync } from 'node:fs';

const CSV = 'tc/testcases.csv', OUT = 'tc/traceability.md';

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const [head, ...data] = parseCsv(readFileSync(CSV, 'utf8'));
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const tcs = data.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));

// ── 추적 대상 (v1.md, v1-run.md, v1-notes.md) ──
const SPEC = {
  'SPEC-LGN-01': '이메일·비밀번호 로그인, 비로그인 접근 제한', 'SPEC-LGN-02': '로그인 실패 문구(구분 안 함)',
  'SPEC-LGN-03': '빈 값·공백 입력 시 미전송', 'SPEC-LGN-04': '로그아웃, 장바구니 유지, 만료·잠금 없음',
  'SPEC-PRD-01': '상품 20개·카테고리 3개·기본 등록순', 'SPEC-PRD-02': '정렬 4종, 같은 가격은 등록순',
  'SPEC-PRD-03': '검색(부분 일치·대소문자 무시·공백 제거·30자·결과 없음)', 'SPEC-PRD-04': '필터·검색·정렬 함께 적용',
  'SPEC-PRD-05': '재고 0 품절·담기 불가', 'SPEC-PRD-06': '상세 표시 항목',
  'SPEC-CART-01': '수량 1~10, 재고 이하', 'SPEC-CART-02': '다시 담기 합산·상한 초과 문구',
  'SPEC-CART-03': '최대 10종류', 'SPEC-CART-04': '변경·삭제 시 재계산, 수량 0 불가',
  'SPEC-CART-05': '상품 합계, 무료 배송 안내(v2: "40,000원 이상 구매 시 무료 배송")', 'SPEC-CART-06': '재고 부족 표시·주문서 진입 불가',
  'SPEC-CPN-01': '최소 주문 금액(상품 합계 기준, 같으면 가능)', 'SPEC-CPN-02': '정률 10% 버림 후 최대 할인',
  'SPEC-CPN-03': '쿠폰 1장, 못 쓰는 쿠폰 흐리게·이유', 'SPEC-CPN-04': '만료일 23:59:59까지',
  'SPEC-CPN-05': '사용 쿠폰 사라짐, 취소 시 복원(만료 쿠폰은 기간 만료)',
  'SPEC-PNT-01': '1,000P 이상 1P 단위, 보유 이하', 'SPEC-PNT-02': '(v2) (상품 합계 − 쿠폰 할인) × 50% 한도(버림)',
  'SPEC-PNT-03': '전액 사용 = min(보유, 한도) (v2: 한도는 쿠폰 적용 후)', 'SPEC-PNT-04': '범위 밖 입력 시 주문 불가·이유',
  'SPEC-PNT-05': '적립 = (합계−쿠폰−포인트)×1%, 구매 확정 때 적립 (v2: 쿠폰·포인트가 함께 빠질 수 있음)',
  'SPEC-SHP-01': '(v2) 40,000원 이상 무료, 할인 전 상품 합계 기준', 'SPEC-SHP-02': '"N원 더 담으면 무료 배송" 안내 (v2: 기준 40,000원)',
  'SPEC-ORD-01': '주문서 금액 항목 표시·재계산', 'SPEC-ORD-02': '주문 시 재확인, 동시 주문, 장바구니 변경',
  'SPEC-ORD-03': '재고·쿠폰·포인트·장바구니 한 번에 처리', 'SPEC-ORD-04': '주문 번호 형식, 상태 3가지',
  'SPEC-ORD-05': '연타해도 주문 1건', 'SPEC-ORD-06': '168시간 후 구매 확정·적립, /test/clock',
  'SPEC-HIS-01': '주문 목록 최신순·표시 항목', 'SPEC-HIS-02': '주문 당시 금액 유지',
  'SPEC-CNL-01': '결제 완료만 전체 취소, 확정 주문 취소 불가', 'SPEC-CNL-02': '재고·쿠폰·포인트 복원 (v2: 함께 쓴 주문은 둘 다)',
  'SPEC-CNL-03': '재취소 불가, 연타 1회 처리', 'SPEC-CNL-04': '취소 전 복원 내용 확인 (v2: 둘 다 있으면 둘 다 표시)',
};
const B = {
  'B-01': 'KST 시간대', 'B-02': '주문 번호 일련번호(날짜별·공용·reset)', 'B-03': '최대 N개 = min(10, 재고)',
  'B-04': '검색어 30자 초과·공백만', 'B-05': '포인트 오류 순서·소수·음수·문자·빈칸·0', 'B-06': '(v2 삭제) 쿠폰·포인트 상호 비활성·서버 거절',
  'B-07': '이유 둘 다면 기간 만료', 'B-08': '재확인 문구·순서 (v2 보충은 V2-B-08)', 'B-09': '장바구니 변경 기준',
  'B-10': '주문서 토큰당 주문 1건', 'B-11': '로그인 후 이동', 'B-12': '대표 상품·외 N건',
  'B-13': '초기 쿠폰 만료일, 시계 해제, reset과 시계', 'B-14': '재고 부족 해소, 10종 포함', 'B-15': '이름순 방향·기준',
};
const Q = { 'Q-01': '무료 배송 기준', 'Q-02': '적립은 구매 확정 때', 'Q-03': '만료 쿠폰 취소 시 복원',
  'Q-04': '재고 1 동시 주문', 'Q-05': '세션 만료·잠금 없음', 'Q-06': '다른 탭 장바구니 변경' };
const QT = { 'QT-01': '대표 상품 = 지금 장바구니에서 가장 먼저 담긴 상품', 'QT-02': '포인트 입력 공백·앞자리 0 무시, 쉼표는 오류',
  'QT-03': '실패한 주문서 토큰으로 재주문 가능', 'QT-04': '로그인 후 자동으로 담기지 않음',
  'QT-05': '취소된 주문에 취소 버튼 없음', 'QT-06': '수량 변경 API 상한 초과 문구',
  'QT-07': '이름순은 한글 먼저(가나다 → ABC), 영문끼리 대소문자 무시 (3-2 반영 때 결정)' };
const OTHER = {
  '6장-가격 변경': 'v1.md 6장: /test/price와 가격 변경 규칙(장바구니 즉시 반영, 지난 주문 유지, reset 복원)',
  '공통-1': 'v1.md 1장 공통: 원 단위 정수, 1P=1원', '공통-2': '공통: 소수점 버림(정률 할인, 적립)',
  '공통-3': '공통: 화면 금액 = API 금액', '공통-4': '공통: 금액 계산은 서버', '공통-5': '공통: 결제 금액 공식',
  '6장-테스트 API': 'v1.md 6장: 테스트 지원 API', '6장-초기 데이터': 'v1.md 6장: 초기 데이터',
  'P-06': 'v1.md 1장 화면 P-06 주문 완료', 'P-08': 'v1.md 1장 화면 P-08 내 정보',
  'RUN-상품': 'v1-run.md 4장 초기 상품', 'RUN-서비스 API': 'v1-run.md 7장 서비스 API', 'RUN-TST': 'v1-run.md 6장 테스트 지원 API',
  'NOTE-LGN': 'v1-notes.md 로그인', 'NOTE-PRD': 'v1-notes.md 상품 목록', 'NOTE-CART': 'v1-notes.md 장바구니',
  'NOTE-CHK': 'v1-notes.md 주문서', 'NOTE-ORD': 'v1-notes.md 주문·주문 내역·취소', 'NOTE-ME': 'v1-notes.md 내 정보',
  'NOTE-TST': 'v1-notes.md 테스트 지원 API',
};
// v2 기획 변경(docs/spec/v2-changes.md)에서 새로 생긴 규칙. 각각 TC가 1개 이상 있어야 한다(6-1)
const V2 = {
  'V2-동시 사용': 'v2 2장: 쿠폰·포인트 함께 사용, 쿠폰 → 포인트 순서(4장 서두 변경, B-06 삭제)',
  'V2-쿠폰 변경': 'v2 2장: 포인트 입력 뒤 쿠폰 선택·변경 시 한도 재계산, 입력값 유지, 넘으면 "사용 한도 초과"·주문하기 막음',
  'V2-B-08': 'v2 2장 B-08: 포인트 한도는 쿠폰 적용 후 기준, 쿠폰이 실패하면 쿠폰 오류만',
  'V2-예시1': 'v2 3장 예시 1: 40,000 + 정액 + 포인트 전액', 'V2-예시2': 'v2 3장 예시 2: 39,999 + 정률 + 포인트 전액',
  'V2-예시3': 'v2 3장 예시 3: 35,000 + 포인트 1,000', 'V2-예시4': 'v2 3장 예시 4: 60,000 + 정률(최대 할인) + 포인트 전액',
  'V2-예시5': 'v2 3장 예시 5: 20,000, 포인트 10,000 입력 후 정액 선택',
  'REL2-장바구니 API': 'docs/release/v2-changes.md 3장: 장바구니를 돌려주는 API의 freeShippingNotice',
};
// v2에서 삭제된 근거. 표에는 남기되 누락으로 보지 않고, TC가 근거로 쓰면 오류
const DELETED = ['B-06'];
const known = new Set([...Object.keys(SPEC), ...Object.keys(B), ...Object.keys(Q), ...Object.keys(QT), ...Object.keys(OTHER), ...Object.keys(V2)]);
// 관련 기능 어휘 (뜻은 tc/README.md)
const FEATURES = ['로그인', '상품 목록', '검색', '정렬', '상품 상세', '상품 가격', '재고', '장바구니', '상품 합계', '쿠폰', '포인트',
  '쿠폰·포인트 동시 사용', '적립', '배송비', '결제 금액', '주문서', '주문', '주문 번호', '주문 상태', '주문 내역', '취소', '내 정보', '시간', '테스트 지원'];
// clock이 나오지만 시각을 바꾸지 않는 TC (404 확인용)
const CLOCK_EXEMPT = ['TC-TST-004'];

const refMap = new Map([...known].map(k => [k, []]));
const unknown = [];
for (const t of tcs) {
  for (const ref of t['근거'].split(';').map(s => s.trim()).filter(Boolean)) {
    if (DELETED.includes(ref)) unknown.push(`${t.ID}: ${ref}(v2에서 삭제된 근거)`);
    else if (!known.has(ref)) unknown.push(`${t.ID}: ${ref}`);
    else refMap.get(ref).push(t.ID);
  }
}
const missing = [...Object.keys(SPEC), ...Object.keys(B), ...Object.keys(Q), ...Object.keys(QT), ...Object.keys(V2)].filter(k => !DELETED.includes(k) && refMap.get(k).length === 0);

// ── 검사: ID 형식·중복, 허용 값 ──
const errors = [];
const allowed = { '우선순위': ['P1', 'P2', 'P3'], '유형': ['기능', '경계값', '예외', '동시성', '시간'], '실행 방식': ['API', 'UI', '수동'] };
const seen = new Set();
for (const t of tcs) {
  if (!/^TC-[A-Z]+-\d{3}$/.test(t.ID)) errors.push(`ID 형식: ${t.ID}`);
  if (seen.has(t.ID)) errors.push(`ID 중복: ${t.ID}`);
  seen.add(t.ID);
  for (const [k, vs] of Object.entries(allowed)) if (!vs.includes(t[k])) errors.push(`${t.ID} ${k} 값: ${t[k]}`);
  for (const k of head) if (k !== '비고' && !t[k]) errors.push(`${t.ID} 빈 칸: ${k}`);
  const feats = t['관련 기능'].split(';').map(s => s.trim());
  for (const f of feats) if (!FEATURES.includes(f)) errors.push(`${t.ID} 관련 기능 어휘 밖: ${f}`);
  const prep = t['사전조건'] + ' ' + t['절차'];
  if (/clock/.test(prep) && !CLOCK_EXEMPT.includes(t.ID) && !feats.includes('시간')) errors.push(`${t.ID} clock을 쓰는데 관련 기능에 시간 없음`);
  // clock 약식 표기(날짜+시각에 시간대 없음, 초 없음)
  for (const m of prep.matchAll(/\d{2}-\d{2} \d{2}:\d{2}|T\d{2}:\d{2}(?=[+Z])/g)) errors.push(`${t.ID} 시각 약식 표기: ${m[0]}`);
}

// ── 집계 ──
const count = key => { const m = {}; for (const t of tcs) m[t[key]] = (m[t[key]] || 0) + 1; return m; };
const byArea = count('영역'), byPri = count('우선순위'), byType = count('유형'), byMode = count('실행 방식');
const feat = {}; for (const t of tcs) for (const f of t['관련 기능'].split(';').map(s => s.trim())) feat[f] = (feat[f] || 0) + 1;
const needSpec = tcs.filter(t => t['비고'].includes('기획 확인 필요'));
const clockTcs = tcs.filter(t => t['관련 기능'].split(';').map(s => s.trim()).includes('시간'));
const v2New = tcs.filter(t => t['비고'].includes('[v2 신규]'));
const v2Changed = tcs.filter(t => t['비고'].includes('[v2 기대 결과 변경]'));

const tbl = (obj, desc) => Object.keys(obj).map(k => `| ${k} | ${desc[k]} | ${refMap.get(k).length} | ${refMap.get(k).join(', ') || (DELETED.includes(k) ? '— (v2 삭제)' : '**누락**')} |`).join('\n');
const cnt = (m, order) => (order || Object.keys(m)).map(k => `| ${k} | ${m[k] || 0} |`).join('\n');

const md = `# 추적표 (v1·v2 기획 항목 ↔ TC)

- 원본: \`tc/testcases.csv\` (TC ${tcs.length}개). 이 파일은 \`node scripts/check-traceability.mjs\`로 만든다. 손으로 고치지 않는다.
- 근거 문서: \`docs/spec/v1.md\`, \`docs/spec/v2-changes.md\`(v2 기획 변경), \`docs/release/v1-run.md\`, \`docs/release/v1-notes.md\`, \`docs/release/v2-changes.md\`(v2 변경 요약). \`../mini-shop\` 코드와 diff는 보지 않았다.
- v2(6-1): 신규 TC ${v2New.length}개(비고 \`[v2 신규]\`), 기대 결과를 v2 기준으로 바꾼 TC ${v2Changed.length}개(비고 \`[v2 기대 결과 변경]\`, 이전 값은 docs/decision-log.md). SPEC 설명의 "(v2)"는 v2에서 바뀐 규칙이다
- 검사 결과: SPEC 누락 ${Object.keys(SPEC).filter(k => !refMap.get(k).length).length} / ${Object.keys(SPEC).length}, B 누락 ${Object.keys(B).filter(k => !refMap.get(k).length).length} / ${Object.keys(B).length}, Q 누락 ${Object.keys(Q).filter(k => !refMap.get(k).length).length} / ${Object.keys(Q).length}, QT 누락 ${Object.keys(QT).filter(k => !refMap.get(k).length).length} / ${Object.keys(QT).length}, V2 누락 ${Object.keys(V2).filter(k => !refMap.get(k).length).length} / ${Object.keys(V2).length}, 알 수 없는 근거 ID ${unknown.length}건, 형식 오류 ${errors.length}건
- 형식 검사에는 관련 기능 어휘, "clock을 쓰면 관련 기능에 시간", 시각 약식 표기 금지가 들어 있다. 우선순위·어휘 기준은 \`tc/README.md\`

## 1. SPEC 항목 (v1.md 2~5장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(SPEC, SPEC)}

## 2. 빌더 질문 결정 B-01~B-15 (v1.md 8장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(B, B)}

## 3. 확인 질문 결정 Q-01~Q-06 (v1.md 7장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(Q, Q)}

## 3-1. QA 확인 질문 결정 QT-01~QT-07 (v1.md 9장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(QT, QT)}

## 3-2. v2 기획 변경 (docs/spec/v2-changes.md, docs/release/v2-changes.md)

v2에서 새로 생긴 규칙이다. 바뀐 기존 규칙(SPEC-SHP-01·02, CART-05, PNT-02·03·05, CNL-02·04)은 1장의 같은 ID에 "(v2)"로 적었다. B-06은 v2에서 삭제됐다.

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(V2, V2)}

**v2 신규 TC** (${v2New.length}개): ${v2New.map(t => t.ID).join(', ')}

**v2 기대 결과 변경 TC** (${v2Changed.length}개): ${v2Changed.map(t => t.ID).join(', ')}

## 4. 그 밖의 근거 (공통 규칙, 6장, 실행 안내, 구현 메모)

"근거" 열에 쓰는 라벨이다. NOTE-*는 v1-notes.md의 절, RUN-*은 v1-run.md의 장을 가리킨다.

| 라벨 | 가리키는 곳 | TC 수 | TC |
| --- | --- | --- | --- |
${tbl(OTHER, OTHER)}

## 5. 집계

**영역**

| 영역 | TC 수 |
| --- | --- |
${cnt(byArea)}

**우선순위**

| 우선순위 | TC 수 |
| --- | --- |
${cnt(byPri, ['P1', 'P2', 'P3'])}

**유형** (TC마다 하나. 시각 경계는 "경계값", 경계가 아닌 시간 동작은 "시간"으로 적었다)

| 유형 | TC 수 |
| --- | --- |
${cnt(byType, ['기능', '경계값', '예외', '동시성', '시간'])}

- /test/clock을 쓰는 TC(관련 기능에 "시간"): ${clockTcs.length}개

**실행 방식**

| 실행 방식 | TC 수 |
| --- | --- |
${cnt(byMode, ['API', 'UI', '수동'])}

## 6. 관련 기능 (6단계 영향 분석용)

"관련 기능" 열은 이 TC 결과에 영향을 주는 기능이다. 아래 어휘만 쓴다(스크립트가 검사). 각 어휘를 붙이는 기준은 \`tc/README.md\`.

| 관련 기능 | TC 수 |
| --- | --- |
${Object.entries(feat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}

## 7. 경계값 대응

| 숫자 규칙 | 아래 / 경계 / 위 | TC |
| --- | --- | --- |
| 수량 1~10 | -1·0 / 1 / — , 9 / 10 / 11 | TC-CART-001, TC-CART-002, TC-CART-015 |
| 수량 ≤ 재고 | 8 / 9 / 10 (재고 9), 1 / 2 (재고 1), 합산 3+2 / 3+3 (재고 5) | TC-CART-003, TC-CART-004, TC-CART-007 |
| 다시 담기 합산 | 7+3 / 7+4 | TC-CART-006 |
| 재고 0·1, 재고 = 수량 | 재고 0 / 1, 재고 = 수량 / 수량−1 | TC-PRD-018, TC-CART-018, TC-CNL-003 |
| 10종류 | 9 / 10 / 11 | TC-CART-009, TC-CART-010, TC-CART-011 |
| 정액 최소 20,000 | 19,999 / 20,000 / 20,001 (1,000원 단위: 19,000 / 20,000 / 21,000), 상품 합계 + 배송비 = 20,000 | TC-CPN-016, TC-CPN-001, TC-CPN-002 |
| 정률 최소 30,000 | 29,999 / 30,000 / 30,001 (1,000원 단위: 29,000 / 30,000 / 31,000), 상품 합계 + 배송비 = 30,000 | TC-CPN-017, TC-CPN-003, TC-CPN-002 |
| 정률 10% 버림 | 33,335 / 33,339 (소수 0.5 이상), 33,333 | TC-CPN-018 |
| 정률 최대 할인 5,000 | 49,999 / 50,000 / 50,001 (1,000원 단위: 49,000 / 50,000 / 51,000) | TC-CPN-019, TC-CPN-004 |
| 포인트 최소 1,000P | 999 / 1,000 / 1,001 | TC-PNT-001 |
| 포인트 ≤ 보유 | 2,999 / 3,000 / 3,001 (보유 3,000) | TC-PNT-002, TC-PNT-020 |
| 포인트 한도 50% | 9,999 / 10,000 / 10,001 (합계 20,000), 합계 19,999 / 20,000 / 20,001 (버림 10,000.5) | TC-PNT-003, TC-PNT-021, TC-PNT-022 |
| 한도와 최소 1,000P | 합계 1,999 / 2,000 / 2,001 | TC-PNT-023, TC-PNT-008 |
| 적립 1% 버림 | 적립 기준 99 / 100, 10,099 (100.99) | TC-PNT-024, TC-PNT-017 |
| 쿠폰과 함께 보낸 포인트 0·빈칸 / 1 / 1,000 (v2) | 0·빈칸 / 1 / 1,000 | TC-PNT-014, TC-PNT-015 |
| 쿠폰 할인 후 포인트 한도 (v2) | 18,500 / 18,501 (합계 40,000 + 정액), 합계 40,001(18,500.5 버림) **— 실행 안 됨(앞 단계 Fail): TC-PNT-025 (b)는 7·8단계 모두 (a) 실패로 실행되지 않았다(8-2)**, 정률 33,335·33,339(할인 버림 후 한도. 할인 뒤 금액이 짝수라 한도 ×50% 버림은 보지 않는다) | TC-PNT-025, TC-PNT-026, TC-COM-003, TC-COM-004 |
| 쿠폰 최소 주문 금액 + 포인트 (v2) | 19,999 / 20,000 (정액), 29,999 / 30,000 (정률) | TC-CPN-020 |
| 포인트 최소 1,000P + 쿠폰 (v2) | 999 / 1,000 / 1,001 | TC-PNT-027 |
| 쿠폰 실패 시 quote 포인트 한도(쿠폰 할인 0, QV-01) (v2) | 9,999 / 10,000 (합계 19,999 + 정액 미달) | TC-ORD-032 |
| 적립 1% 버림 + 쿠폰·포인트 (v2) | 21,399(213.99) | TC-PNT-030 |
| 무료 배송 40,000 (v2) | 39,999 / 40,000 / 40,001 (API는 TC-SHP-009. 화면 40,000 / 40,001은 **실행 안 됨(앞 단계 Fail): TC-SHP-010 (b)(c)는 7·8단계 모두 (a) 39,999 실패로 실행되지 않았다(8-2)**), 할인(쿠폰·포인트) 뒤 기준선 아래로 내려가는 경우 | TC-SHP-009, TC-SHP-010, TC-SHP-011, TC-COM-004 |
| 옛 기준 30,000이 남지 않았는지 (v2) | 29,999 / 30,000 / 30,001 (1,000원 단위: 29,000 / 30,000 / 31,000) | TC-SHP-006, TC-SHP-007, TC-SHP-008, TC-SHP-001, TC-SHP-004 |
| 검색어 30자 | 29 / 30 / 31 | TC-PRD-008, TC-PRD-009, TC-PRD-010 |
| 구매 확정 168시간 | 167:59:59 / 168:00:00 / 168:00:01 | TC-ORD-025, TC-CNL-004 |
| 쿠폰 만료 23:59:59 | 23:59:58 / 23:59:59 / 00:00:00 (KST, UTC 표기 포함) | TC-CPN-008, TC-CPN-009 |
| 주문 번호 날짜·일련번호 | 23:59:59 / 00:00:00, 9999 / 10000 | TC-ORD-015, TC-ORD-016, TC-ORD-017 |
| 외 N건 | N = 0 / 1 / 2 | TC-HIS-002 |

## 8. v1 데이터로 확인할 수 없는 부분

TC로 덮지 못한 규칙의 일부다. 데이터나 수단이 생기면(예: v2) TC를 추가한다.

| 규칙 | 이유 |
| --- | --- |
| 이름순 대소문자 무시, 같은 이름 등록순(B-15) | 초기 상품에 소문자로 시작하는 이름과 같은 이름이 없고, 상품 이름을 바꾸는 테스트 API가 없다 |
| 지난 주문 금액 유지 - 정책 변경(SPEC-HIS-02) | 정책을 바꾸는 수단이 없다. v2에서도 서버를 바꾸면 데이터가 초기화돼 v1.1 주문을 v2에서 볼 수 없다(v2-changes.md 4장 범위 밖). 가격 변경은 TC-HIS-005로 확인한다 |
| 주문서를 연 뒤 가격 변경 | v1.md 6장이 테스트 범위 밖으로 정했다. 가격은 담기·주문서 열기 전에만 바꾼다 |
| 로그인 세션 만료 없음(SPEC-LGN-04) | 짧은 실행으로 "만료되지 않음"을 보일 수 없다. 잠금 없음만 TC-LGN-011로 확인한다 |
| 화면에서 서버만 계산함(공통-4) | 코드를 보지 않으므로 직접 확인하지 않는다. 화면 = API 비교(TC-COM-002)로 대신한다 |

### 8-1. v2에서 TC로 두지 않은 부분 (6-2 결정)

| 규칙 | 이유 |
| --- | --- |
| 쿠폰·포인트를 함께 쓴 주문의 동시 취소(SPEC-CNL-02·04 v2, 복원 분리 \`restoreDiscounts\`) | 판정 스크립트(judge \`INTENT_OUTCOMES\`) 수정과 자가 검증 재실행 비용에 비해, 쿠폰만 동시 취소(TC-CNL-007)·포인트만 동시 취소(TC-CNL-008)·함께 쓴 주문의 순차 재취소(TC-CNL-015)로 일부 대신한다. **한계:** 두 복원 사이에 동시 요청이 끼어들어 한쪽만 두 번 복원되는 경우는 확인하지 않는다(docs/impact/v2-impact.md 7장, docs/decision-log.md 6-2) |

### 8-2. v2 회귀(7·8단계)에서 실행 안 됨(앞 단계 Fail)

TC 설계로는 덮지만, 7·8단계 실행에서 같은 TC의 앞 단계가 실패해 실행되지 않은 하위 단계다. TC 판정(Fail, R1·R2)은 바뀌지 않는다. 9-2 봉인 전 보완 실행(docs/runs/9-supplement.md)에서 따로 확인하며, 그 결과는 7·8단계 판정에 섞지 않는다(9 독립 검토 1-2, docs/decision-log.md 9-1).

| TC | 멈춘 곳 | 실행 안 됨(앞 단계 Fail) |
| --- | --- | --- |
| TC-PNT-025 | (a) 18,501 주문이 201 | (b) 합계 40,001 + 정액 → 한도 18,500(18,500.5 버림), 18,500 / 18,501 quote, 18,500 주문의 결제 18,501·적립 185 |
| TC-CNL-013 | (a) 취소 뒤 보유 0(기대 5,000) | (a) 취소 뒤 쿠폰 상태·id6 재고 100·같은 쿠폰과 포인트로 다시 주문, (b) 만료 쿠폰 + 포인트를 함께 쓴 주문 취소 전체(Q-03) |
| TC-CNL-014 | 4) 내 정보 보유 포인트 "0P" | 4) 내 정보의 정액 쿠폰 "사용 가능" |
| TC-CNL-015 | 2) 보유 0(기대 5,000) | 2) 정액 쿠폰(id1) 1장만 "사용 가능"(이중 복원 없음), id6 재고 100 |
| TC-SHP-010 | (a) 39,999 안내 문구 | (b)(c) 40,000·40,001 화면: 안내 문구 없음, 배송비 0원 |
| TC-SHP-004·005·007 | (a) 화면 문구 | SHP-004·007 (b)(c), SHP-005 (b) 화면 문구(API 값은 탐색 X6에서 일부 확인) |
| TC-ORD-032 | (a) 오류 순서 | (b)(c): 탐색 X5(docs/runs/7-explore.md)로 확인함 |

## 9. 기획 확인 필요 TC

${needSpec.map(t => `- ${t.ID} ${t['제목']}: ${t['비고']}`).join('\n') || '- 없음 (QT-01~07은 v1.md 9장으로 확정돼 반영함. QV-01은 2026-12-09 결정돼 TC-ORD-032에 반영함, tc/questions.md)'}
`;

writeFileSync(OUT, md, 'utf8');

console.log(`TC ${tcs.length}개`);
console.log(`SPEC 누락: ${missing.filter(k => k.startsWith('SPEC')).join(', ') || '0'}`);
console.log(`B 누락: ${missing.filter(k => k.startsWith('B-')).join(', ') || '0'}`);
console.log(`Q 누락: ${missing.filter(k => k.startsWith('Q-')).join(', ') || '0'}`);
console.log(`QT 누락: ${missing.filter(k => k.startsWith('QT-')).join(', ') || '0'}`);
console.log(`V2 누락: ${missing.filter(k => k in V2).join(', ') || '0'} / v2 신규 ${v2New.length}, v2 기대 결과 변경 ${v2Changed.length}`);
console.log(`알 수 없는 근거: ${unknown.join(' | ') || '0'}`);
console.log(`형식 오류: ${errors.join(' | ') || '0'}`);
console.log('영역', JSON.stringify(byArea));
console.log('우선순위', JSON.stringify(byPri));
console.log('유형', JSON.stringify(byType));
console.log('실행 방식', JSON.stringify(byMode));
console.log('시간(clock) TC', clockTcs.length, '/ 기획 확인 필요', needSpec.length);
if (missing.length || unknown.length || errors.length) process.exit(1);
