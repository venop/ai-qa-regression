// 기존 TC 164개 S/X/E 분류를 tc/regression/v2-classification.csv로 쓴다(근거는 docs/impact/v2-impact.md)
// 6-1 AI 제안(S·X) 위에 6-2 최종 선정(사용자, FINAL)을 덮어쓴다. AI 제안만 다시 만들려면: node scripts/make-classification.mjs --ai
// 실행: node scripts/make-classification.mjs  (저장소 루트에서. 기존 TC = tc/testcases.csv에서 비고에 [v2 신규]가 없는 행)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const csvRows = readFileSync('tc/testcases.csv', 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).slice(1);
const ids = csvRows.filter(l => !l.includes('[v2 신규]')).map(l => l.split(',')[0]).sort(); // 기존 ID 164개(6-1 분류표와 같은 ID 오름차순)
if (ids.length !== 164) throw new Error(`기존 TC 수가 164가 아님: ${ids.length}`);
const E = new Set(['TC-CART-016', 'TC-CPN-003', 'TC-CPN-017', 'TC-CPN-018', 'TC-PNT-014', 'TC-PNT-015', 'TC-PNT-016', 'TC-PNT-017',
  'TC-SHP-001', 'TC-SHP-002', 'TC-SHP-003', 'TC-SHP-004', 'TC-SHP-005', 'TC-SHP-006', 'TC-SHP-007', 'TC-SHP-008']);
// S: [이유, 관련 변경]
const S = {
  'TC-CART-016': ['E: 장바구니 안내 문구 40,000원', 'MSG.FREE_SHIPPING_NOTICE'],
  'TC-CPN-001': ['정액 쿠폰 주문 금액(배송비 3,000 포함)이 바뀐 computeAmounts·shippingFeeFor를 거친다', 'computeAmounts, shippingFeeFor'],
  'TC-CPN-002': ['최소 주문 금액 판단에 배송비를 넣지 않는지. 배송비 계산이 새 함수로 옮겨져 섞일 위험', 'shippingFeeFor, quote'],
  'TC-CPN-003': ['E: 30,000원대 정률 주문에 배송비 3,000', 'computeAmounts, shippingFeeFor'],
  'TC-CPN-004': ['정률 최대 할인 + 무료 배송(49,000~51,000, 새 기준 40,000 위). 할인·배송비 조합', 'computeAmounts'],
  'TC-CPN-005': ['주문서 쿠폰 목록 표시. renderCheckout·paint가 바뀌었다(쿠폰 영역 문구, 비활성 처리 제거)', 'renderCheckout, paint'],
  'TC-CPN-007': ['쿠폰을 바꿀 때 재계산(화면). 쿠폰 선택 처리와 paint가 바뀌었다', 'paint, quote'],
  'TC-CPN-010': ['주문서를 연 뒤 만료 → 재확인 거절. placeOrder 재확인 순서가 바뀌었다(B-08)', 'placeOrder'],
  'TC-CPN-011': ['쿠폰 사용 처리. placeOrder가 쿠폰·포인트를 함께 기록하도록 바뀌었다', 'placeOrder'],
  'TC-CPN-012': ['취소 시 쿠폰 복원. restoreDiscounts로 분리됐다', 'restoreDiscounts, cancelOrder'],
  'TC-CPN-013': ['만료 뒤 취소 시 쿠폰 "기간 만료" 복원. restoreDiscounts 분기', 'restoreDiscounts, cancelOrder'],
  'TC-CPN-016': ['정액 1원 경계 결제·적립. computeAmounts·earnFor', 'computeAmounts, earnFor'],
  'TC-CPN-017': ['E: 30,000원대 배송비 3,000', 'computeAmounts, shippingFeeFor, earnFor'],
  'TC-CPN-018': ['E: 정률 버림 + 배송비 3,000', 'computeAmounts, shippingFeeFor, earnFor'],
  'TC-CPN-019': ['정률 최대 할인 1원 경계(무료 배송 구간)', 'computeAmounts'],
  'TC-PNT-001': ['최소 1,000P 경계. validatePoints·parsePoints 분리', 'validatePoints, parsePoints, computeAmounts'],
  'TC-PNT-002': ['보유 포인트 경계. validatePoints 인자 변경', 'validatePoints'],
  'TC-PNT-003': ['쿠폰 없는 한도 50% 경계(quote·주문). pointLimit 기본 인자, validatePoints 세 번째 인자 변경', 'pointLimit, validatePoints, placeOrder'],
  'TC-PNT-004': ['전액 사용(화면). maxUsablePoints가 pointLimit 기준으로 바뀌었다', 'pointLimit, paint'],
  'TC-PNT-005': ['전액 사용 보유 > 한도(화면)', 'pointLimit, paint'],
  'TC-PNT-007': ['전액 사용 값 < 1,000(화면). 오류 표시·주문하기 비활성(paint 변경)', 'validatePoints, paint'],
  'TC-PNT-008': ['한도 = 최소값(합계 2,000). pointLimit·validatePoints 경계', 'pointLimit, validatePoints'],
  'TC-PNT-009': ['범위 밖 입력 오류·주문하기 비활성(화면). paint 변경', 'validatePoints, paint'],
  'TC-PNT-010': ['오류 순서(B-05). validatePoints 분리로 순서가 바뀔 위험', 'validatePoints, parsePoints'],
  'TC-PNT-011': ['소수·음수·문자. parsePoints 신규 분리', 'parsePoints'],
  'TC-PNT-012': ['빈칸·0. parsePoints 신규 분리', 'parsePoints'],
  'TC-PNT-013': ['쉼표·공백·앞자리 0(QT-02). parsePoints 신규 분리', 'parsePoints'],
  'TC-PNT-014': ['E: B-06 삭제(화면 상호 비활성 없음)', 'renderCheckout, paint, pointsProvided'],
  'TC-PNT-015': ['E: B-06 삭제(서버 함께 사용 허용)', 'placeOrder, MSG.BOTH_DISCOUNTS'],
  'TC-PNT-016': ['E: 재확인 순서(함께 사용 거절 삭제)', 'placeOrder'],
  'TC-PNT-017': ['E: 30,000 주문에 배송비 3,000', 'computeAmounts, earnFor'],
  'TC-PNT-018': ['적립 = 쿠폰 할인 빼고 1%. earnFor 신규', 'earnFor, computeAmounts'],
  'TC-PNT-019': ['주문 때 적립하지 않음·적립 예정 표시. earnFor', 'earnFor, computeAmounts'],
  'TC-PNT-020': ['주문서를 연 뒤 보유 감소 → 재확인 거절. placeOrder의 validatePoints 호출 변경', 'placeOrder, validatePoints'],
  'TC-PNT-021': ['한도 50% 1원 경계·버림(쿠폰 없음). pointLimit 식 변경의 기본 경로', 'pointLimit, validatePoints'],
  'TC-PNT-022': ['전액 사용 1원 경계(화면)', 'pointLimit, paint'],
  'TC-PNT-023': ['한도와 최소 1,000P가 만나는 곳(화면·주문)', 'pointLimit, validatePoints, earnFor'],
  'TC-PNT-024': ['적립 1% 버림 경계. earnFor 신규', 'earnFor'],
  'TC-SHP-001': ['E: 무료 배송 기준 40,000', 'shippingFeeFor, SHIPPING'],
  'TC-SHP-002': ['E: 무료 배송 기준 40,000(쿠폰)', 'shippingFeeFor, computeAmounts'],
  'TC-SHP-003': ['E: 무료 배송 기준 40,000(포인트)', 'shippingFeeFor, computeAmounts'],
  'TC-SHP-004': ['E: 남은 금액 안내 기준 40,000', 'computeAmounts(freeShippingRemaining)'],
  'TC-SHP-005': ['E: 남은 금액 안내(쿠폰)', 'computeAmounts(freeShippingRemaining)'],
  'TC-SHP-006': ['E: 옛 30,000 1원 경계에 배송비 3,000', 'shippingFeeFor'],
  'TC-SHP-007': ['E: 남은 금액 안내 1원(쿠폰)', 'computeAmounts(freeShippingRemaining)'],
  'TC-SHP-008': ['E: 할인 뒤 금액과 배송비 기준', 'shippingFeeFor, computeAmounts'],
  'TC-ORD-001': ['주문서 금액 6항목 표시(화면). computeAmounts·renderCheckout', 'computeAmounts, renderCheckout'],
  'TC-ORD-002': ['쿠폰·포인트를 바꾸면 모두 재계산(화면). paint 변경', 'paint, quote'],
  'TC-ORD-003': ['포인트를 넣은 주문의 재고 부족 거절과 원자성. placeOrder 재확인 순서', 'placeOrder'],
  'TC-ORD-007': ['B-08 순서: 장바구니 변경 > 재고 부족. placeOrder 재확인 순서 변경', 'placeOrder'],
  'TC-ORD-008': ['B-08 순서: 재고 부족 > 쿠폰. placeOrder 재확인 순서 변경', 'placeOrder'],
  'TC-ORD-009': ['동시 주문(쿠폰 쓴 계정 / 포인트 쓴 계정). 실패한 쪽 쿠폰·포인트 그대로인지. placeOrder 변경', 'placeOrder'],
  'TC-ORD-012': ['주문 완료 시 재고·쿠폰·포인트·장바구니 한 번에. placeOrder 기록 변경', 'placeOrder'],
  'TC-ORD-021': ['같은 토큰 재요청에 다른 쿠폰·포인트 값. placeOrder 입력 처리 변경', 'placeOrder'],
  'TC-ORD-025': ['구매 확정 때 적립 예정 포인트 적립(168시간 경계). earnFor로 계산한 값이 적립되는지', 'earnFor'],
  'TC-ORD-028': ['취소된 주문은 확정·적립 안 됨. cancelOrder 변경', 'cancelOrder'],
  'TC-ORD-030': ['주문 완료 화면 결제 금액·적립 예정(P-06)', 'computeAmounts, earnFor'],
  'TC-HIS-005': ['주문 상세가 주문 당시 금액(쿠폰 할인·배송비·적립)을 유지. 주문 기록 방식 변경', 'placeOrder, computeAmounts'],
  'TC-CNL-001': ['취소 → 재고·쿠폰 복원. cancelOrder·restoreDiscounts', 'cancelOrder, restoreDiscounts'],
  'TC-CNL-002': ['포인트 사용 주문 취소 → 포인트 복원. restoreDiscounts', 'restoreDiscounts'],
  'TC-CNL-004': ['취소 가능 시간 경계(167:59:59 / 168:00:00). cancelOrder 변경', 'cancelOrder'],
  'TC-CNL-006': ['다시 취소 → 재고·포인트가 더 늘지 않음. restoreDiscounts 이중 실행 위험', 'cancelOrder, restoreDiscounts'],
  'TC-CNL-007': ['취소 동시 요청 → 쿠폰 1장만 복원. restoreDiscounts 분리 뒤 동시성', 'cancelOrder, restoreDiscounts'],
  'TC-CNL-008': ['취소 확인 연타(화면) → 포인트 1,000만 복원', 'cancelOrder, restoreDiscounts'],
  'TC-CNL-009': ['취소 확인창의 복원 쿠폰·포인트(cancelPreview)', 'cancelPreview, restoreDiscounts'],
  'TC-CNL-010': ['만료된 쿠폰 복원 안내(확인창)', 'cancelPreview, restoreDiscounts'],
  'TC-COM-001': ['결제 금액 공식 4조합(쿠폰·포인트 각각). computeAmounts 순서 변경', 'computeAmounts'],
  'TC-COM-002': ['화면 금액 = API 금액(장바구니·주문서·완료·목록·상세)', 'computeAmounts, renderCheckout, paint'],
};
// 6-2 최종 선정(사용자, 2026-12-09): AI 제안의 X → S. 근거는 v2-impact.md 7장
const FINAL = {
  'TC-CNL-003': ['[6-2 사용자] 2장에서 cancelOrder 위험도 상·확인할 점에 재고 복원을 적었는데 재고 복원 단독 TC를 뺀 불일치를 바로잡음(재고 1 → 0 → 1 경계)', 'cancelOrder'],
  'TC-LGN-001': ['[6-2 사용자] 스모크(로그인): 로그인 기본 흐름. P1 중 004·006은 예외 경로라 기능 TC인 001을 고름', '변경 요약 없음(스모크)'],
  'TC-PRD-001': ['[6-2 사용자] 스모크(상품): 상품 20개·카테고리·가격·재고 기본 데이터. P1 기능 API, 모든 금액 TC의 전제', '변경 요약 없음(스모크)'],
  'TC-PRD-005': ['[6-2 사용자] 스모크(상품, 이름순 정렬): B-01로 v1-notes.md 문장을 고친 뒤 동작이 그대로인지. 단일 조건이라 결합 조건인 PRD-013보다 기본', 'v1-notes.md 26행(B-01, 문서만 고침)'],
  'TC-CART-012': ['[6-2 사용자] 스모크(장바구니 수량 변경): 수량 변경 → 상품 합계 즉시 재계산. 수량 변경의 유일한 P1 기능 TC이고, v2에서 안내 문구가 바뀐 같은 화면', '변경 요약 없음(스모크)'],
  'TC-HIS-001': ['[6-2 사용자] 스모크(주문 내역 목록): 목록 최신순·표시 항목. HIS의 P1은 상세(HIS-005, 이미 S)와 다른 계정 예외(HIS-007)뿐이라 목록 기본 TC인 P2를 고름', '변경 요약 없음(스모크)'],
  'TC-ME-001': ['[6-2 사용자] 스모크(내 정보): 보유 포인트·쿠폰 목록·상태, 화면 = API. ME에 P1이 없고 ME-002는 P3·테스트 API 경로라 001을 고름', '변경 요약 없음(스모크)'],
};
if (!process.argv.includes('--ai')) Object.assign(S, FINAL);
// X: 이유
const X = {
  LGN: '로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다',
  PRD: '상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다")',
  'TC-CART-001': '장바구니 수량·종류 한도는 변경 없음(4장)', 'TC-CART-002': '수량 한도 변경 없음', 'TC-CART-003': '수량 한도 변경 없음',
  'TC-CART-004': '수량 한도 변경 없음', 'TC-CART-005': '수량 입력 검사 변경 없음', 'TC-CART-006': '다시 담기 합산 변경 없음',
  'TC-CART-007': '다시 담기 합산 변경 없음', 'TC-CART-008': '담기 문구 변경 없음', 'TC-CART-009': '종류 한도 변경 없음',
  'TC-CART-010': '종류 한도 변경 없음', 'TC-CART-011': '종류 한도 변경 없음',
  'TC-CART-012': '상품 합계 계산은 변경 없음. 장바구니 응답의 바뀐 부분(안내 문구)은 TC-CART-016·023이 본다',
  'TC-CART-013': '상품 합계 계산 변경 없음. 안내 문구는 TC-CART-016·023',
  'TC-CART-014': '수량 선택지 변경 없음', 'TC-CART-015': '수량 변경 API 한도 변경 없음',
  'TC-CART-017': '재고 부족 → 주문서 진입 차단은 금액 계산 전 단계. 변경 없음', 'TC-CART-018': '재고 부족 경계는 금액 계산 전 단계',
  'TC-CART-019': '재고 부족 해소(화면) 변경 없음', 'TC-CART-020': '재고 0 상품 삭제 변경 없음', 'TC-CART-021': '빈 장바구니 차단 변경 없음',
  'TC-CART-022': '가격 변경 → 상품 합계 반영은 변경 없음(/test/* 변경 없음)',
  'TC-CPN-006': 'B-07(이유 둘이면 기간 만료) 변경 없음. 쿠폰 목록 화면 변경은 TC-CPN-005가 본다',
  'TC-CPN-008': '쿠폰 만료 판단(시각 경계)은 변경 없음(4장). 만료 쿠폰의 재확인 경로는 TC-CPN-010·ORD-031',
  'TC-CPN-009': 'KST 시각 변환 변경 없음',
  'TC-CPN-014': '보유하지 않은 쿠폰 문구는 변경 없음. 쿠폰 실패 + 포인트 조합은 신규 TC-ORD-031(b)가 같은 문구를 본다',
  'TC-CPN-015': '사용한 쿠폰 재사용 거절. 쿠폰 사용 처리는 TC-CPN-011, 보유하지 않은 쿠폰 문구는 TC-ORD-031(b)',
  'TC-PNT-006': '보유 = 한도 전액 사용은 TC-PNT-005(보유 > 한도)·TC-PNT-022(1원 경계)와 같은 경로',
  'TC-ORD-004': '장바구니 변경 거절 단독. 재확인 순서의 장바구니 변경 분기는 TC-ORD-007·PNT-016이 본다',
  'TC-ORD-005': 'B-09(되돌리면 같은 구성) 변경 없음', 'TC-ORD-006': '다른 탭 장바구니 변경(화면) 변경 없음',
  'TC-ORD-010': '재고 2 동시 주문(할인 없음). 재고 차감 처리는 변경 요약에 없고 할인 계산과 무관',
  'TC-ORD-011': '재고 1 세 계정 동시 주문(할인 없음). 위와 같음',
  'TC-ORD-013': '주문 번호 형식 변경 없음(4장)', 'TC-ORD-014': '주문 번호 reset 변경 없음', 'TC-ORD-015': '주문 번호 날짜 경계 변경 없음',
  'TC-ORD-016': '주문 번호 KST 변경 없음', 'TC-ORD-017': '주문 번호 9999→10000 변경 없음. 실행 1~2분으로 비용이 가장 크다',
  'TC-ORD-018': '같은 토큰 재요청(B-10) 변경 없음. 토큰 재요청 + 쿠폰·포인트 값 처리는 TC-ORD-021이 본다',
  'TC-ORD-019': '같은 토큰 동시 요청(포인트만). B-10 변경 없음. 포인트 차감은 TC-ORD-012·018 경로와 같다',
  'TC-ORD-020': '주문하기 연타(화면) 버튼 비활성은 변경 요약의 paint 변경(쿠폰·포인트 비활성)과 다른 버튼',
  'TC-ORD-022': '같은 계정 두 주문서 동시 주문(포인트만). 장바구니 변경 판정 변경 없음',
  'TC-ORD-023': '토큰 검사 변경 없음', 'TC-ORD-024': '실패한 토큰 재사용(QT-03) 변경 없음',
  'TC-ORD-026': '구매 확정 상태 유지 변경 없음. 적립 값은 TC-ORD-025', 'TC-ORD-027': '조회 시점 상태 표시(화면). 적립 값은 TC-ORD-025·PNT-030',
  'TC-ORD-029': '주문별 확정 시각 변경 없음',
  'TC-HIS-001': '주문 목록 정렬·표시 변경 없음. 목록 금액은 TC-COM-002', 'TC-HIS-002': '대표 상품·외 N건 변경 없음', 'TC-HIS-003': 'QT-01 변경 없음',
  'TC-HIS-004': '같은 시각 정렬 변경 없음', 'TC-HIS-006': '주문일 형식·KST 변경 없음', 'TC-HIS-007': '다른 계정 주문 조회 차단 변경 없음',
  'TC-HIS-008': '상태 3가지 표시 변경 없음. 취소 처리는 CNL TC가 본다',
  'TC-CNL-003': '재고 복원은 변경 요약에 없음(복원 분리는 쿠폰·포인트). 재고 복원 값은 TC-CNL-001·013도 확인',
  'TC-CNL-005': '구매 확정 주문 취소 버튼 없음(화면) 변경 없음', 'TC-CNL-011': '부분 취소 없음(화면) 변경 없음',
  'TC-CNL-012': '다른 계정 주문 취소 404. 소유 확인은 변경 요약에 없음',
  'TC-ME-001': '내 정보 표시 화면 코드 변경 없음(P-08). 함께 쓴 주문 뒤 내 정보는 신규 TC-CNL-014', 'TC-ME-002': '지급 쿠폰 만료 표시 변경 없음',
  TST: '테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다")',
};
const rows = [['TC', '분류', 'E', '이유', '관련 변경(변경 요약의 이름)']];
let nS = 0, nX = 0;
for (const id of ids) {
  const area = id.split('-')[1];
  if (S[id]) { rows.push([id, 'S', E.has(id) ? 'E' : '', S[id][0], S[id][1]]); nS++; }
  else {
    const why = X[id] ?? X[area];
    if (!why) throw new Error(`분류 없음: ${id}`);
    if (E.has(id)) throw new Error(`E인데 X: ${id}`);
    rows.push([id, 'X', '', why, '']); nX++;
  }
}
for (const id of Object.keys(S)) if (!ids.includes(id)) throw new Error(`모르는 S: ${id}`);
for (const id of E) if (!S[id]) throw new Error(`E가 S에 없음: ${id}`);
const q = (s) => /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
mkdirSync('tc/regression', { recursive: true });
const out = process.argv.includes('--ai') ? (process.argv[process.argv.indexOf('--ai') + 1] ?? 'tc/regression/v2-classification-ai.csv') : 'tc/regression/v2-classification.csv';
writeFileSync(out, '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n') + '\r\n');
console.log(`${out} — 기존 ${ids.length}: S ${nS} (E ${E.size}) / X ${nX}`);
