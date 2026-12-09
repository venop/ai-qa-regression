# v2 변경 영향 분석과 회귀 범위 선정 (6-1)

- 작성: 2026-12-09, QA 세션(Claude Code)
- 입력(이것만 봄): `docs/spec/v2-changes.md`(기획 변경), `docs/release/v2-changes.md`(변경 요약), `docs/release/v1-notes.md`(B-01 수정본), `docs/spec/v1.md`, `tc/testcases.csv`, `tc/traceability.md`, `docs/metrics.md`(v1.1 기준선)
- 보지 않은 것: `../mini-shop` 소스·git 기록·diff, `../mini-shop-secret`. v2 서버로 테스트를 돌리지 않았다(결과를 보고 선정을 바꾸지 않기 위해). 자동화 코드는 `npx playwright test --list`까지만 확인했다
- 봉인: `docs/seal/v2-seal.md`(심은 버그 목록 해시, 이 분석 전 12:20 기록)
- 결과 파일: 분류표 `tc/regression/v2-classification.csv`, 선정 목록 `tc/regression/v2-selected.txt`, 예상 시간 `node scripts/estimate-v2.mjs` (재현: `node scripts/make-classification.mjs` → `node scripts/estimate-v2.mjs`, 저장소 루트에서)

## 0. 방법

1. 변경 요약의 항목(화면 5, API 6, 함수·상수 13, 화면 함수 2)마다 직접 영향받는 기획 ID, 같은 함수를 쓰는 다른 기능(간접 영향), 위험도를 적었다.
2. 공용 함수 8개는 변경 요약에 적힌 호출처만 믿지 않고, 기획서상 그 계산이 나타날 수 있는 화면·API 6곳(장바구니, 주문서, 주문 완료, 주문 내역, 취소, 내 정보)을 모두 후보로 놓고 하나씩 판단했다.
3. 기존 TC 164개를 "관련 기능" 열과 2의 후보 표로 S(선정)·X(제외)로 나누고, 기대 결과가 바뀌는 TC를 E로 표시했다. E는 모두 S다.
4. 기획 변경에서 기존 TC로 덮이지 않는 곳에 신규 TC 21개를 만들었다(모두 S).

위험도 기준: **상** = 금액·포인트·쿠폰 값이 틀리거나 데이터가 어긋날 수 있고(결제·복원), 바뀐 코드가 여러 호출처에 걸친다. **중** = 한 화면·한 경로의 표시나 순서가 틀릴 수 있다. **하** = 문구·문서 수준이거나 바뀐 코드가 그 경로에 닿지 않는다.

## 1. 변경 항목별 영향

### 1-1. 화면

| 항목 | 직접 영향 기획 ID | 간접 영향(같은 코드를 쓰는 다른 기능) | 위험도 | 이유 |
| --- | --- | --- | --- | --- |
| P-04 장바구니 안내 문구 | SPEC-CART-05 | 장바구니를 돌려주는 API 4개(POST·PATCH·DELETE·GET)의 `freeShippingNotice`. 화면 문구와 배송비 기준(`SHIPPING`)이 서로 다른 상수라 한쪽만 40,000이 될 수 있다 | 중 | 문구 자체는 단순하지만 기준 금액과 문구가 따로 있어 불일치 위험 |
| P-05 주문서 | 4장 서두, B-06 삭제, SPEC-PNT-02·03·04, V2 쿠폰 변경, SPEC-ORD-01, SPEC-SHP-02, SPEC-CPN-03 | `paint()`·`renderCheckout()`이 쿠폰 목록 표시(CPN-005·007), 포인트 오류 표시·주문하기 비활성(PNT-007·009), 전액 사용(PNT-004·005·022·023), 금액 6항목(ORD-001·002, COM-002)을 모두 그린다. `pointsProvided()` 삭제 | 상 | 서로 비활성화하던 처리를 걷어내면서 주문하기 비활성 조건(`canOrder`)·오류 표시·재계산 시점이 함께 바뀐다 |
| P-06 주문 완료 | SPEC-ORD-01(결제·적립 예정), SPEC-PNT-05 | 화면 코드 변경 없음. 값은 `computeAmounts`·`earnFor` 결과를 그대로 보여 준다 | 중 | 화면은 안 바뀌었지만 표시 값의 계산이 바뀌었다 |
| P-07 주문 내역·상세·취소 확인창 | SPEC-HIS-02, SPEC-CNL-04 | 상세 금액표 6행, `cancelPreview`(쿠폰·포인트 둘 다). 화면 코드 변경 없음 | 중 | 함께 쓴 주문이 처음 생긴다. `cancelPreview` 계산 경로 변경은 요약에 없다(3장 의심 2) |
| P-08 내 정보 | SPEC-CPN-05, SPEC-CNL-02, SPEC-ORD-06 | 보유 포인트·쿠폰은 주문(`placeOrder`)·취소(`restoreDiscounts`)·구매 확정 적립 결과다 | 중 | 화면은 그대로, 값을 만드는 쪽이 바뀌었다 |

### 1-2. API

| API | 직접 영향 기획 ID | 간접 영향 | 위험도 | 이유 |
| --- | --- | --- | --- | --- |
| 장바구니 API 4개(`freeShippingNotice`) | SPEC-CART-05 | 장바구니 화면 문구 | 하 | 문구 값만 바뀜. 단 4개 응답이 모두 바뀌었는지는 따로 본다(TC-CART-023) |
| `POST /api/checkout` | SPEC-ORD-01, SPEC-SHP-01·02, SPEC-PNT-05 | 주문서 첫 화면의 배송비·결제·적립 예정·남은 금액, 첫 `pointLimit`·`maxUsablePoints` | 상 | 무료 배송 기준이 바뀐 `computeAmounts`를 그대로 쓴다. 첫 응답의 포인트 한도 계산은 요약에 적혀 있지 않다 |
| `POST /api/checkout/quote` | 4장 서두, B-06 삭제, SPEC-PNT-02·03·04, V2 쿠폰 변경, B-08 | 주문서 화면 모든 재계산, 전액 사용 값, 주문하기 활성(`canOrder`) | 상 | 쿠폰 → 포인트 순서, 쿠폰 할인 후 한도, `error` 필드 삭제, `canOrder` 조건 변경이 한 함수에 몰려 있다 |
| `POST /api/orders` | B-06 삭제, B-08(v2), SPEC-ORD-02·03, SPEC-PNT-02 | 재확인 순서(장바구니 변경 → 재고 → 쿠폰 → 포인트), 주문 기록(쿠폰·포인트 함께), 동시 주문(ORD-009), 같은 토큰 재요청(ORD-021) | 상 | 거절 검사 삭제 + 한도 인자 변경 + 기록 형식 변경. quote와 다른 한도를 쓰면 화면은 막는데 API는 통과하는 차이가 생긴다 |
| `GET /api/orders`, `GET /api/orders/{번호}` | SPEC-HIS-01·02, SPEC-CNL-04 | 주문 목록 결제 금액, 상세 금액표, `cancelPreview` | 중 | 형식은 같다고 했지만 처음으로 쿠폰·포인트 값이 함께 채워진다 |
| `POST /api/orders/{번호}/cancel` | SPEC-CNL-01·02·03 | 재고 복원, 재취소·동시 취소(CNL-006·007·008), 만료 쿠폰 복원(Q-03), 내 정보 | 상 | 복원 처리를 다른 함수로 옮겼다. 쿠폰만·포인트만·둘 다·만료 쿠폰 네 경우와 이중 실행을 모두 다시 봐야 한다 |

### 1-3. 상수·함수 (`src/shop.js`, `public/app.js`)

| 이름 | 직접 영향 기획 ID | 간접 영향 | 위험도 | 이유 |
| --- | --- | --- | --- | --- |
| `MSG.FREE_SHIPPING_NOTICE` | SPEC-CART-05 | 장바구니 API 4개, 장바구니 화면 | 하 | 문구 |
| `MSG.BOTH_DISCOUNTS` 삭제 | B-06 | 이 문구를 쓰던 서버 거절 경로(PNT-015·016) | 중 | 삭제한 검사 자리에 무엇이 먼저 나오는지(재확인 순서)가 바뀐다 |
| `SHIPPING`(신규) | SPEC-SHP-01·02 | 배송비, 남은 금액 안내, (가능하면) 장바구니 문구 | 상 | 기준 40,000과 비교 방식(이상/초과)이 모든 금액에 들어간다 |
| `pointLimit`, `parsePoints`, `validatePoints`, `shippingFeeFor`, `earnFor`, `computeAmounts`, `restoreDiscounts`, `cancelOrder` | 2장 참고 | 2장 참고 | 2장 참고 | 공용 함수는 2장에서 따로 짚는다 |
| `quote` | 4장 서두, B-06, SPEC-PNT-02·03·04, V2 쿠폰 변경 | 주문서 전체 | 상 | 1-2 quote와 같음 |
| `placeOrder` | B-06, B-08, SPEC-ORD-02·03, SPEC-PNT-02 | 주문 전체, 동시 주문, 토큰 재요청 | 상 | 1-2 orders와 같음 |
| `renderCheckout()`, `paint()` | B-06 삭제, V2 쿠폰 변경, SPEC-PNT-04, SPEC-CPN-03 | 쿠폰 목록 흐림 표시, 포인트 오류·주문하기 비활성, 전액 사용 | 상 | 비활성 처리와 `q.error` 표시 삭제. 주문하기를 막는 조건이 `canOrder`로만 남는지 화면에서 확인 필요 |
| `pointsProvided()` 삭제 | B-06 | 위 비활성 처리 | 하 | 쓰는 곳이 비활성 처리뿐이라고 요약에 적힘. `paint()`와 함께 확인 |
| 개발자 테스트·`scripts/ui-smoke.mjs` | — | 없음(제품 동작 아님) | 하 | 빌더 쪽 점검 수단. QA 판정 근거가 아니다 |
| `docs/release/v1-notes.md`(B-01) | QT-07, B-15 | 이름순 정렬 TC-PRD-005·013 | 하 | 문서만 고침. 수정 내용(26행 "한글이 영문보다 앞(QT-07)")을 확인했다. 동작은 바뀌지 않는다고 적혀 있어 PRD TC는 X |

## 2. 공용 함수

후보 화면·API: 장=장바구니(P-04, 장바구니 API), 서=주문서(P-05, checkout·quote), 완=주문 완료(P-06, POST /api/orders 응답), 역=주문 내역·상세(P-07, GET /api/orders), 취=취소(확인창·cancel), 내=내 정보(P-08, GET /api/me). ● 쓸 수 있음(확인 대상) / ○ 기획상 쓰지 않음 / △ 간접(저장된 값을 보여 줌).

| 함수 | 요약에 적힌 호출처 | 장 | 서 | 완 | 역 | 취 | 내 | 위험도 | 판단과 확인 TC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `pointLimit(subtotal, couponDiscount = 0)` | quote(`pointLimit`·`maxUsablePoints`), placeOrder | ○ | ● | ● | △ | ○ | △ | **상** | 기본 인자가 0이라 쿠폰 할인을 넘기지 않은 호출처가 남아도 오류 없이 v1.1 식으로 계산된다. quote·placeOrder·checkout 첫 응답(요약에 없음) 셋이 같은 한도를 쓰는지 봐야 한다. 쿠폰 없을 때(v1.1과 같아야 함): PNT-003·008·021·022·023. 쿠폰 있을 때: PNT-025·026·028·029, COM-003·004·006·007 |
| `parsePoints(raw)`(신규) | validatePoints에서 분리 | ○ | ● | ● | ○ | ○ | ○ | 중 | quote와 placeOrder가 같은 해석을 써야 한다. 분리 때 공백·앞자리 0(QT-02), 쉼표·소수·음수·문자(B-05), 빈칸·0 처리가 바뀔 위험. PNT-011·012·013, PNT-015(c)(d) |
| `validatePoints(raw, held, limit)` | quote, placeOrder | ○ | ● | ● | ○ | ○ | ○ | **상** | 세 번째 인자 뜻이 "상품 합계" → "한도"로 바뀌었다. 옛 방식대로 상품 합계를 넘기는 곳이 남으면 한도가 두 배가 되고, 한도를 넘긴 뒤 안에서 다시 50%를 하면 절반이 된다. 오류 순서(B-05)도 함께. PNT-001·002·003·010·020·021, PNT-027, COM-007 |
| `shippingFeeFor(subtotal)`(신규) | computeAmounts | △ | ● | ● | ● | ○ | ○ | **상** | 40,000 이상/초과 비교, 할인 전 합계 기준(Q-01). 장바구니 문구는 다른 상수(`MSG`)라 따로 본다. 남은 금액(`freeShippingRemaining`)이 이 함수·`SHIPPING`을 쓰는지는 요약에 없다(3장 의심 1). SHP-001~011, CPN-001~004·016~019, CART-016·023 |
| `earnFor(amount)`(신규) | computeAmounts | ○ | ● | ● | ● | ○ | ● | 중 | 1% 버림, 배송비 제외, 쿠폰·포인트 함께 차감. 구매 확정 때 적립(SPEC-ORD-06)이 저장된 값을 쓰는지 다시 계산하는지는 요약에 없다(3장 의심 3). PNT-017·018·019·024·030, ORD-025, CPN-016·017 |
| `computeAmounts(subtotal, couponDiscount, pointsUsed)` | checkout, quote, placeOrder | ○ | ● | ● | ● | ○ | △ | **상** | 결제 금액 = 합계 − 쿠폰 − 포인트 + 배송비, 적립 = (합계 − 쿠폰 − 포인트) × 1%. 쿠폰 → 포인트 순서로 바꿨다. 범위 밖 포인트를 0으로 계산하는 규칙(v1-notes.md 주문서)이 쿠폰 할인과 함께 유지되는지. COM-001~007, ORD-001·002·030, HIS-005, PNT-027(999) |
| `restoreDiscounts(o, user)`(신규) | cancelOrder | ○ | ○ | ○ | △ | ● | ● | **상** | 쿠폰만·포인트만·둘 다·만료 쿠폰 네 경우, 재취소·동시 취소에서 이중 복원, 다른 사용자(`user` 인자). CNL-001·002·006·007·008·013·015, CPN-012·013 |
| `cancelOrder(userId, orderNo)` | cancel API | ○ | ○ | ○ | ● | ● | ● | **상** | 상태 검사(결제 완료만, 168시간), 재고 복원, 복원 호출 순서와 원자성. `cancelPreview`(확인창)는 요약상 이 함수가 아니라 주문 조회에서 채운다. CNL-001~010·013~015, ORD-028, CPN-012·013 |

## 3. 변경 요약에 없지만 영향이 의심되는 곳

| # | 의심되는 곳 | 근거 | 확인 TC |
| --- | --- | --- | --- |
| 1 | 무료 배송까지 남은 금액(`freeShippingRemaining`, SPEC-SHP-02)이 새 `SHIPPING` 기준을 쓰는지 | 요약은 `computeAmounts`가 "배송비를 `shippingFeeFor`로" 계산한다고만 적었다. 남은 금액 계산이 옛 30,000 숫자를 따로 쓰면 배송비는 맞고 안내만 틀린다 | SHP-004·005·007(E), SHP-010 |
| 2 | 함께 쓴 주문의 `cancelPreview`(취소 확인창) | 조회 API는 "응답 형식은 같다"고만 했다. 복원은 `restoreDiscounts`로 옮겼는데 확인창 값은 다른 곳에서 만든다. 둘 중 하나만 채우거나 복원과 다른 값을 보여 줄 수 있다 | CNL-014, CNL-009·010 |
| 3 | 구매 확정 때 적립(SPEC-ORD-06) | `earnFor`는 `computeAmounts`에서만 쓴다고 적혔다. 확정 처리 쪽이 적립을 다시 계산하면 옛 식(쿠폰 또는 포인트 하나만 차감)일 수 있다 | PNT-030, ORD-025 |
| 4 | 주문서 첫 응답(`POST /api/checkout`)의 `pointLimit`·`maxUsablePoints` | 요약의 checkout 항목은 금액 4개만 적었다. 첫 화면의 전액 사용 값이 quote와 다른 식이면 쿠폰을 고르기 전·후가 어긋난다 | PNT-004·005·022, PNT-028·029, COM-003 |
| 5 | 쿠폰 최소 주문 금액 판단 기준 | 쿠폰을 먼저 평가하도록 순서를 바꾸면서 "할인 전 상품 합계"가 아니라 포인트를 뺀 금액으로 볼 위험(v2 4장: 기준은 그대로) | CPN-020, CPN-001·002·016·017 |
| 6 | quote에서 쿠폰이 실패했을 때 포인트 한도·오류 | B-08(v2)은 주문 재확인의 순서다. quote의 동작은 기획에 없다 | ORD-032(기획 확인 필요, QV-01) |
| 7 | 주문하기 버튼 비활성 조건 | 화면에서 `q.error` 표시와 서로 비활성 처리를 없앴다. 범위 밖 포인트일 때 버튼을 막는 조건이 함께 빠졌을 수 있다 | PNT-007·009·023, PNT-029 |
| 8 | 함께 쓴 주문의 동시 취소·동시 주문 | 복원을 함수로 분리하면 두 복원 사이에서 동시 요청이 끼어들 수 있다. 기존 동시성 TC는 쿠폰만(CNL-007)·포인트만(CNL-008, ORD-019·022) 쓴다 | CNL-007·008(S), CNL-015(순차 재취소). 함께 쓴 주문의 동시 취소 TC는 judge `INTENT_OUTCOMES`를 고쳐야 해서 만들지 않았다(사용자 판단 요청) |
| 9 | 내 정보(P-08) | 화면 코드는 그대로지만 보유 포인트·쿠폰은 주문·취소·확정 결과다 | CNL-013·014, PNT-030 |

## 4. 기존 TC 164개 분류

- 결과: **S 68 / X 96**, 그중 **E 16**(모두 S). 분류표 전체는 `tc/regression/v2-classification.csv`(TC, 분류, E, 이유, 관련 변경)
- E 16개는 `tc/testcases.csv` 기대 결과를 v2 기준으로 고쳤고(비고 `[v2 기대 결과 변경]`), 고치기 전 값과 근거는 `docs/decision-log.md` "v2 기대 결과 변경(6-1)"에 있다. 테스트 코드도 같은 값으로 고쳤다
  - 무료 배송 40,000(13개): CART-016(문구), CPN-003·017·018, PNT-017, SHP-001~008
  - B-06 삭제·재확인 순서(3개): PNT-014·015·016
  - 한도 식 변경으로 기대 결과가 바뀐 기존 TC는 없다. v1.1 TC 중 쿠폰과 포인트를 함께 쓴 TC가 B-06 TC뿐이라서다(쿠폰이 없으면 v2 한도 = v1.1 한도)
- 영역별

| 영역 | 전체 | S | E | X | X의 주된 이유 |
| --- | --- | --- | --- | --- | --- |
| 로그인 | 12 | 0 | 0 | 12 | 변경 없음(v2 4장) |
| 상품 | 20 | 0 | 0 | 20 | 변경 없음. B-01은 문서만 |
| 장바구니 | 22 | 1 | 1 | 21 | 수량·종류·재고 부족 규칙 변경 없음. 문구는 CART-016·023 |
| 쿠폰 | 19 | 14 | 3 | 5 | 만료 시각·KST·같은 문구 변형은 변경 없음 |
| 포인트 | 24 | 23 | 4 | 1 | 거의 모든 경로가 바뀐 함수를 지난다. PNT-006만 같은 경로 중복 |
| 배송비 | 8 | 8 | 8 | 0 | 모두 E |
| 주문 | 30 | 11 | 0 | 19 | 주문 번호·구매 확정 상태·토큰·할인 없는 동시 주문은 변경 없음 |
| 주문 내역 | 8 | 1 | 0 | 7 | 목록·정렬·표시 변경 없음. 금액 유지는 HIS-005 |
| 취소 | 12 | 8 | 0 | 4 | 화면 버튼·부분 취소·다른 계정·재고 복원 단독은 변경 없음 |
| 내 정보 | 2 | 0 | 0 | 2 | 화면 코드 변경 없음. 함께 쓴 주문 뒤 내 정보는 신규 CNL-014 |
| 공통 | 2 | 2 | 0 | 0 | 결제 공식·화면=API |
| 테스트 지원 | 5 | 0 | 0 | 5 | `/test/*` 변경 없음 |
| 합계 | 164 | 68 | 16 | 96 | |

<!-- 분류표 시작: scripts로 만든 표. 원본은 tc/regression/v2-classification.csv -->

<details><summary>기존 TC 164개 분류표 (펼치기)</summary>

| TC | 영역 | 분류 | E | 이유 | 관련 변경 |
| --- | --- | --- | --- | --- | --- |
| TC-CART-001 | 장바구니 | X |  | 장바구니 수량·종류 한도는 변경 없음(4장) |  |
| TC-CART-002 | 장바구니 | X |  | 수량 한도 변경 없음 |  |
| TC-CART-003 | 장바구니 | X |  | 수량 한도 변경 없음 |  |
| TC-CART-004 | 장바구니 | X |  | 수량 한도 변경 없음 |  |
| TC-CART-005 | 장바구니 | X |  | 수량 입력 검사 변경 없음 |  |
| TC-CART-006 | 장바구니 | X |  | 다시 담기 합산 변경 없음 |  |
| TC-CART-007 | 장바구니 | X |  | 다시 담기 합산 변경 없음 |  |
| TC-CART-008 | 장바구니 | X |  | 담기 문구 변경 없음 |  |
| TC-CART-009 | 장바구니 | X |  | 종류 한도 변경 없음 |  |
| TC-CART-010 | 장바구니 | X |  | 종류 한도 변경 없음 |  |
| TC-CART-011 | 장바구니 | X |  | 종류 한도 변경 없음 |  |
| TC-CART-012 | 장바구니 | X |  | 상품 합계 계산은 변경 없음. 장바구니 응답의 바뀐 부분(안내 문구)은 TC-CART-016·023이 본다 |  |
| TC-CART-013 | 장바구니 | X |  | 상품 합계 계산 변경 없음. 안내 문구는 TC-CART-016·023 |  |
| TC-CART-014 | 장바구니 | X |  | 수량 선택지 변경 없음 |  |
| TC-CART-015 | 장바구니 | X |  | 수량 변경 API 한도 변경 없음 |  |
| TC-CART-016 | 장바구니 | S | E | E: 장바구니 안내 문구 40,000원 | MSG.FREE_SHIPPING_NOTICE |
| TC-CART-017 | 장바구니 | X |  | 재고 부족 → 주문서 진입 차단은 금액 계산 전 단계. 변경 없음 |  |
| TC-CART-018 | 장바구니 | X |  | 재고 부족 경계는 금액 계산 전 단계 |  |
| TC-CART-019 | 장바구니 | X |  | 재고 부족 해소(화면) 변경 없음 |  |
| TC-CART-020 | 장바구니 | X |  | 재고 0 상품 삭제 변경 없음 |  |
| TC-CART-021 | 장바구니 | X |  | 빈 장바구니 차단 변경 없음 |  |
| TC-CART-022 | 장바구니 | X |  | 가격 변경 → 상품 합계 반영은 변경 없음(/test/* 변경 없음) |  |
| TC-CNL-001 | 취소 | S |  | 취소 → 재고·쿠폰 복원. cancelOrder·restoreDiscounts | cancelOrder, restoreDiscounts |
| TC-CNL-002 | 취소 | S |  | 포인트 사용 주문 취소 → 포인트 복원. restoreDiscounts | restoreDiscounts |
| TC-CNL-003 | 취소 | X |  | 재고 복원은 변경 요약에 없음(복원 분리는 쿠폰·포인트). 재고 복원 값은 TC-CNL-001·013도 확인 |  |
| TC-CNL-004 | 취소 | S |  | 취소 가능 시간 경계(167:59:59 / 168:00:00). cancelOrder 변경 | cancelOrder |
| TC-CNL-005 | 취소 | X |  | 구매 확정 주문 취소 버튼 없음(화면) 변경 없음 |  |
| TC-CNL-006 | 취소 | S |  | 다시 취소 → 재고·포인트가 더 늘지 않음. restoreDiscounts 이중 실행 위험 | cancelOrder, restoreDiscounts |
| TC-CNL-007 | 취소 | S |  | 취소 동시 요청 → 쿠폰 1장만 복원. restoreDiscounts 분리 뒤 동시성 | cancelOrder, restoreDiscounts |
| TC-CNL-008 | 취소 | S |  | 취소 확인 연타(화면) → 포인트 1,000만 복원 | cancelOrder, restoreDiscounts |
| TC-CNL-009 | 취소 | S |  | 취소 확인창의 복원 쿠폰·포인트(cancelPreview) | cancelPreview, restoreDiscounts |
| TC-CNL-010 | 취소 | S |  | 만료된 쿠폰 복원 안내(확인창) | cancelPreview, restoreDiscounts |
| TC-CNL-011 | 취소 | X |  | 부분 취소 없음(화면) 변경 없음 |  |
| TC-CNL-012 | 취소 | X |  | 다른 계정 주문 취소 404. 소유 확인은 변경 요약에 없음 |  |
| TC-COM-001 | 공통 | S |  | 결제 금액 공식 4조합(쿠폰·포인트 각각). computeAmounts 순서 변경 | computeAmounts |
| TC-COM-002 | 공통 | S |  | 화면 금액 = API 금액(장바구니·주문서·완료·목록·상세) | computeAmounts, renderCheckout, paint |
| TC-CPN-001 | 쿠폰 | S |  | 정액 쿠폰 주문 금액(배송비 3,000 포함)이 바뀐 computeAmounts·shippingFeeFor를 거친다 | computeAmounts, shippingFeeFor |
| TC-CPN-002 | 쿠폰 | S |  | 최소 주문 금액 판단에 배송비를 넣지 않는지. 배송비 계산이 새 함수로 옮겨져 섞일 위험 | shippingFeeFor, quote |
| TC-CPN-003 | 쿠폰 | S | E | E: 30,000원대 정률 주문에 배송비 3,000 | computeAmounts, shippingFeeFor |
| TC-CPN-004 | 쿠폰 | S |  | 정률 최대 할인 + 무료 배송(49,000~51,000, 새 기준 40,000 위). 할인·배송비 조합 | computeAmounts |
| TC-CPN-005 | 쿠폰 | S |  | 주문서 쿠폰 목록 표시. renderCheckout·paint가 바뀌었다(쿠폰 영역 문구, 비활성 처리 제거) | renderCheckout, paint |
| TC-CPN-006 | 쿠폰 | X |  | B-07(이유 둘이면 기간 만료) 변경 없음. 쿠폰 목록 화면 변경은 TC-CPN-005가 본다 |  |
| TC-CPN-007 | 쿠폰 | S |  | 쿠폰을 바꿀 때 재계산(화면). 쿠폰 선택 처리와 paint가 바뀌었다 | paint, quote |
| TC-CPN-008 | 쿠폰 | X |  | 쿠폰 만료 판단(시각 경계)은 변경 없음(4장). 만료 쿠폰의 재확인 경로는 TC-CPN-010·ORD-031 |  |
| TC-CPN-009 | 쿠폰 | X |  | KST 시각 변환 변경 없음 |  |
| TC-CPN-010 | 쿠폰 | S |  | 주문서를 연 뒤 만료 → 재확인 거절. placeOrder 재확인 순서가 바뀌었다(B-08) | placeOrder |
| TC-CPN-011 | 쿠폰 | S |  | 쿠폰 사용 처리. placeOrder가 쿠폰·포인트를 함께 기록하도록 바뀌었다 | placeOrder |
| TC-CPN-012 | 쿠폰 | S |  | 취소 시 쿠폰 복원. restoreDiscounts로 분리됐다 | restoreDiscounts, cancelOrder |
| TC-CPN-013 | 쿠폰 | S |  | 만료 뒤 취소 시 쿠폰 "기간 만료" 복원. restoreDiscounts 분기 | restoreDiscounts, cancelOrder |
| TC-CPN-014 | 쿠폰 | X |  | 보유하지 않은 쿠폰 문구는 변경 없음. 쿠폰 실패 + 포인트 조합은 신규 TC-ORD-031(b)가 같은 문구를 본다 |  |
| TC-CPN-015 | 쿠폰 | X |  | 사용한 쿠폰 재사용 거절. 쿠폰 사용 처리는 TC-CPN-011, 보유하지 않은 쿠폰 문구는 TC-ORD-031(b) |  |
| TC-CPN-016 | 쿠폰 | S |  | 정액 1원 경계 결제·적립. computeAmounts·earnFor | computeAmounts, earnFor |
| TC-CPN-017 | 쿠폰 | S | E | E: 30,000원대 배송비 3,000 | computeAmounts, shippingFeeFor, earnFor |
| TC-CPN-018 | 쿠폰 | S | E | E: 정률 버림 + 배송비 3,000 | computeAmounts, shippingFeeFor, earnFor |
| TC-CPN-019 | 쿠폰 | S |  | 정률 최대 할인 1원 경계(무료 배송 구간) | computeAmounts |
| TC-HIS-001 | 주문 내역 | X |  | 주문 목록 정렬·표시 변경 없음. 목록 금액은 TC-COM-002 |  |
| TC-HIS-002 | 주문 내역 | X |  | 대표 상품·외 N건 변경 없음 |  |
| TC-HIS-003 | 주문 내역 | X |  | QT-01 변경 없음 |  |
| TC-HIS-004 | 주문 내역 | X |  | 같은 시각 정렬 변경 없음 |  |
| TC-HIS-005 | 주문 내역 | S |  | 주문 상세가 주문 당시 금액(쿠폰 할인·배송비·적립)을 유지. 주문 기록 방식 변경 | placeOrder, computeAmounts |
| TC-HIS-006 | 주문 내역 | X |  | 주문일 형식·KST 변경 없음 |  |
| TC-HIS-007 | 주문 내역 | X |  | 다른 계정 주문 조회 차단 변경 없음 |  |
| TC-HIS-008 | 주문 내역 | X |  | 상태 3가지 표시 변경 없음. 취소 처리는 CNL TC가 본다 |  |
| TC-LGN-001 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-002 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-003 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-004 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-005 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-006 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-007 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-008 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-009 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-010 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-011 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-LGN-012 | 로그인 | X |  | 로그인은 v2 변경 없음(v2-changes.md 4장 "바뀌지 않는 것"). 바뀐 함수를 쓰지 않는다 |  |
| TC-ME-001 | 내 정보 | X |  | 내 정보 표시 화면 코드 변경 없음(P-08). 함께 쓴 주문 뒤 내 정보는 신규 TC-CNL-014 |  |
| TC-ME-002 | 내 정보 | X |  | 지급 쿠폰 만료 표시 변경 없음 |  |
| TC-ORD-001 | 주문 | S |  | 주문서 금액 6항목 표시(화면). computeAmounts·renderCheckout | computeAmounts, renderCheckout |
| TC-ORD-002 | 주문 | S |  | 쿠폰·포인트를 바꾸면 모두 재계산(화면). paint 변경 | paint, quote |
| TC-ORD-003 | 주문 | S |  | 포인트를 넣은 주문의 재고 부족 거절과 원자성. placeOrder 재확인 순서 | placeOrder |
| TC-ORD-004 | 주문 | X |  | 장바구니 변경 거절 단독. 재확인 순서의 장바구니 변경 분기는 TC-ORD-007·PNT-016이 본다 |  |
| TC-ORD-005 | 주문 | X |  | B-09(되돌리면 같은 구성) 변경 없음 |  |
| TC-ORD-006 | 주문 | X |  | 다른 탭 장바구니 변경(화면) 변경 없음 |  |
| TC-ORD-007 | 주문 | S |  | B-08 순서: 장바구니 변경 > 재고 부족. placeOrder 재확인 순서 변경 | placeOrder |
| TC-ORD-008 | 주문 | S |  | B-08 순서: 재고 부족 > 쿠폰. placeOrder 재확인 순서 변경 | placeOrder |
| TC-ORD-009 | 주문 | S |  | 동시 주문(쿠폰 쓴 계정 / 포인트 쓴 계정). 실패한 쪽 쿠폰·포인트 그대로인지. placeOrder 변경 | placeOrder |
| TC-ORD-010 | 주문 | X |  | 재고 2 동시 주문(할인 없음). 재고 차감 처리는 변경 요약에 없고 할인 계산과 무관 |  |
| TC-ORD-011 | 주문 | X |  | 재고 1 세 계정 동시 주문(할인 없음). 위와 같음 |  |
| TC-ORD-012 | 주문 | S |  | 주문 완료 시 재고·쿠폰·포인트·장바구니 한 번에. placeOrder 기록 변경 | placeOrder |
| TC-ORD-013 | 주문 | X |  | 주문 번호 형식 변경 없음(4장) |  |
| TC-ORD-014 | 주문 | X |  | 주문 번호 reset 변경 없음 |  |
| TC-ORD-015 | 주문 | X |  | 주문 번호 날짜 경계 변경 없음 |  |
| TC-ORD-016 | 주문 | X |  | 주문 번호 KST 변경 없음 |  |
| TC-ORD-017 | 주문 | X |  | 주문 번호 9999→10000 변경 없음. 실행 1~2분으로 비용이 가장 크다 |  |
| TC-ORD-018 | 주문 | X |  | 같은 토큰 재요청(B-10) 변경 없음. 토큰 재요청 + 쿠폰·포인트 값 처리는 TC-ORD-021이 본다 |  |
| TC-ORD-019 | 주문 | X |  | 같은 토큰 동시 요청(포인트만). B-10 변경 없음. 포인트 차감은 TC-ORD-012·018 경로와 같다 |  |
| TC-ORD-020 | 주문 | X |  | 주문하기 연타(화면) 버튼 비활성은 변경 요약의 paint 변경(쿠폰·포인트 비활성)과 다른 버튼 |  |
| TC-ORD-021 | 주문 | S |  | 같은 토큰 재요청에 다른 쿠폰·포인트 값. placeOrder 입력 처리 변경 | placeOrder |
| TC-ORD-022 | 주문 | X |  | 같은 계정 두 주문서 동시 주문(포인트만). 장바구니 변경 판정 변경 없음 |  |
| TC-ORD-023 | 주문 | X |  | 토큰 검사 변경 없음 |  |
| TC-ORD-024 | 주문 | X |  | 실패한 토큰 재사용(QT-03) 변경 없음 |  |
| TC-ORD-025 | 주문 | S |  | 구매 확정 때 적립 예정 포인트 적립(168시간 경계). earnFor로 계산한 값이 적립되는지 | earnFor |
| TC-ORD-026 | 주문 | X |  | 구매 확정 상태 유지 변경 없음. 적립 값은 TC-ORD-025 |  |
| TC-ORD-027 | 주문 | X |  | 조회 시점 상태 표시(화면). 적립 값은 TC-ORD-025·PNT-030 |  |
| TC-ORD-028 | 주문 | S |  | 취소된 주문은 확정·적립 안 됨. cancelOrder 변경 | cancelOrder |
| TC-ORD-029 | 주문 | X |  | 주문별 확정 시각 변경 없음 |  |
| TC-ORD-030 | 주문 | S |  | 주문 완료 화면 결제 금액·적립 예정(P-06) | computeAmounts, earnFor |
| TC-PNT-001 | 포인트 | S |  | 최소 1,000P 경계. validatePoints·parsePoints 분리 | validatePoints, parsePoints, computeAmounts |
| TC-PNT-002 | 포인트 | S |  | 보유 포인트 경계. validatePoints 인자 변경 | validatePoints |
| TC-PNT-003 | 포인트 | S |  | 쿠폰 없는 한도 50% 경계(quote·주문). pointLimit 기본 인자, validatePoints 세 번째 인자 변경 | pointLimit, validatePoints, placeOrder |
| TC-PNT-004 | 포인트 | S |  | 전액 사용(화면). maxUsablePoints가 pointLimit 기준으로 바뀌었다 | pointLimit, paint |
| TC-PNT-005 | 포인트 | S |  | 전액 사용 보유 > 한도(화면) | pointLimit, paint |
| TC-PNT-006 | 포인트 | X |  | 보유 = 한도 전액 사용은 TC-PNT-005(보유 > 한도)·TC-PNT-022(1원 경계)와 같은 경로 |  |
| TC-PNT-007 | 포인트 | S |  | 전액 사용 값 < 1,000(화면). 오류 표시·주문하기 비활성(paint 변경) | validatePoints, paint |
| TC-PNT-008 | 포인트 | S |  | 한도 = 최소값(합계 2,000). pointLimit·validatePoints 경계 | pointLimit, validatePoints |
| TC-PNT-009 | 포인트 | S |  | 범위 밖 입력 오류·주문하기 비활성(화면). paint 변경 | validatePoints, paint |
| TC-PNT-010 | 포인트 | S |  | 오류 순서(B-05). validatePoints 분리로 순서가 바뀔 위험 | validatePoints, parsePoints |
| TC-PNT-011 | 포인트 | S |  | 소수·음수·문자. parsePoints 신규 분리 | parsePoints |
| TC-PNT-012 | 포인트 | S |  | 빈칸·0. parsePoints 신규 분리 | parsePoints |
| TC-PNT-013 | 포인트 | S |  | 쉼표·공백·앞자리 0(QT-02). parsePoints 신규 분리 | parsePoints |
| TC-PNT-014 | 포인트 | S | E | E: B-06 삭제(화면 상호 비활성 없음) | renderCheckout, paint, pointsProvided |
| TC-PNT-015 | 포인트 | S | E | E: B-06 삭제(서버 함께 사용 허용) | placeOrder, MSG.BOTH_DISCOUNTS |
| TC-PNT-016 | 포인트 | S | E | E: 재확인 순서(함께 사용 거절 삭제) | placeOrder |
| TC-PNT-017 | 포인트 | S | E | E: 30,000 주문에 배송비 3,000 | computeAmounts, earnFor |
| TC-PNT-018 | 포인트 | S |  | 적립 = 쿠폰 할인 빼고 1%. earnFor 신규 | earnFor, computeAmounts |
| TC-PNT-019 | 포인트 | S |  | 주문 때 적립하지 않음·적립 예정 표시. earnFor | earnFor, computeAmounts |
| TC-PNT-020 | 포인트 | S |  | 주문서를 연 뒤 보유 감소 → 재확인 거절. placeOrder의 validatePoints 호출 변경 | placeOrder, validatePoints |
| TC-PNT-021 | 포인트 | S |  | 한도 50% 1원 경계·버림(쿠폰 없음). pointLimit 식 변경의 기본 경로 | pointLimit, validatePoints |
| TC-PNT-022 | 포인트 | S |  | 전액 사용 1원 경계(화면) | pointLimit, paint |
| TC-PNT-023 | 포인트 | S |  | 한도와 최소 1,000P가 만나는 곳(화면·주문) | pointLimit, validatePoints, earnFor |
| TC-PNT-024 | 포인트 | S |  | 적립 1% 버림 경계. earnFor 신규 | earnFor |
| TC-PRD-001 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-002 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-003 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-004 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-005 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-006 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-007 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-008 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-009 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-010 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-011 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-012 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-013 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-014 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-015 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-016 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-017 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-018 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-019 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-PRD-020 | 상품 | X |  | 상품 목록·검색·정렬·상세는 변경 없음(4장). B-01은 문서만 고침("동작은 바뀌지 않는다") |  |
| TC-SHP-001 | 배송비 | S | E | E: 무료 배송 기준 40,000 | shippingFeeFor, SHIPPING |
| TC-SHP-002 | 배송비 | S | E | E: 무료 배송 기준 40,000(쿠폰) | shippingFeeFor, computeAmounts |
| TC-SHP-003 | 배송비 | S | E | E: 무료 배송 기준 40,000(포인트) | shippingFeeFor, computeAmounts |
| TC-SHP-004 | 배송비 | S | E | E: 남은 금액 안내 기준 40,000 | computeAmounts(freeShippingRemaining) |
| TC-SHP-005 | 배송비 | S | E | E: 남은 금액 안내(쿠폰) | computeAmounts(freeShippingRemaining) |
| TC-SHP-006 | 배송비 | S | E | E: 옛 30,000 1원 경계에 배송비 3,000 | shippingFeeFor |
| TC-SHP-007 | 배송비 | S | E | E: 남은 금액 안내 1원(쿠폰) | computeAmounts(freeShippingRemaining) |
| TC-SHP-008 | 배송비 | S | E | E: 할인 뒤 금액과 배송비 기준 | shippingFeeFor, computeAmounts |
| TC-TST-001 | 테스트 지원 | X |  | 테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다") |  |
| TC-TST-002 | 테스트 지원 | X |  | 테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다") |  |
| TC-TST-003 | 테스트 지원 | X |  | 테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다") |  |
| TC-TST-004 | 테스트 지원 | X |  | 테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다") |  |
| TC-TST-005 | 테스트 지원 | X |  | 테스트 지원 API 변경 없음(4장, v2-changes.md 3장 "`/test/*` 바뀌지 않았다") |  |

</details>

<!-- 분류표 끝 -->

## 5. v2 신규 TC (21개, 모두 S)

`tc/testcases.csv`에 영역별 다음 번호로 추가했다(비고 `[v2 신규]`). 자동화는 `tests/v2.spec.ts`. 추적은 `tc/traceability.md` 3-2절(V2 근거 라벨 9개 누락 0).

| 요구 | TC |
| --- | --- |
| 무료 배송 39,999 / 40,000 / 40,001 | TC-SHP-009(API, 배송비·결제·적립), TC-SHP-010(화면 안내·배송비) |
| 쿠폰 할인 후 포인트 한도 경계: 한도 정확히·+1·버림(홀수 금액) | TC-PNT-025(40,000 + 정액 → 18,500 / 18,501, 40,001 → 18,500.5 버림) |
| 정률 쿠폰 할인 버림과 동시 사용 | TC-PNT-026(33,335 → 할인 3,333.5 버림 → 한도 15,001 / 15,002, 33,339) |
| 쿠폰 최소 주문 금액 경계와 동시 사용 | TC-CPN-020(정액 19,999 / 20,000, 정률 29,999 / 30,000 + 포인트 1,000) |
| 포인트 1,000P 최소값과 동시 사용 | TC-PNT-027(정액 + 999 / 1,000 / 1,001) |
| 3장 계산 예시 1~5 | TC-COM-003~007(API). 예시 1은 화면 TC-PNT-028, 예시 5는 화면 TC-PNT-029에도 |
| 포인트 입력 뒤 쿠폰 선택·변경 때 한도 재계산과 "사용 한도 초과" | TC-PNT-029(화면, 선택·해제·정액↔정률), TC-COM-007(API) |
| B-08 쿠폰 실패 시 쿠폰 오류만 | TC-ORD-031(최소 금액 미달·보유하지 않은 쿠폰·연 뒤 만료 + 포인트 오류 동시) |
| 함께 쓴 주문의 취소, 둘 다 복원·표시(CNL-02·04) | TC-CNL-013(API, 만료 쿠폰 포함), TC-CNL-014(화면: 완료·상세·확인창·내 정보), TC-CNL-015(재취소 이중 복원 없음) |
| 적립 예정 포인트(PNT-05) | TC-PNT-030(쿠폰·포인트 함께, 213.99 버림, 구매 확정 때 적립) |
| 그 밖(3장 의심) | TC-SHP-011(함께 써서 할인 뒤 40,000 아래여도 무료 배송), TC-CART-023(장바구니 API 4개 문구), TC-ORD-032(quote 오류 겹침, **기획 확인 필요 → Not Run**) |

- 유형: 경계값 8개, 기능 10개, 예외 3개. 실행 방식: API 17개, UI 4개. 경계값은 유형이 "기능"인 TC 안에도 들어 있다(예: 예시 2의 39,999)
- TC-ORD-032는 `test.skip`으로 두어 judge가 Not Run(R1)으로 기록한다. 질문은 `tc/questions.md` QV-01

## 6. AI 제안

### 6-1. 선정 수와 비율

| 구분 | 선정 | 전체 | 비율 |
| --- | --- | --- | --- |
| 기존 TC | 68 (E 16 포함) | 164 | 41.5% |
| v2 신규 TC | 21 (Not Run 예정 1 포함) | 21 | 100% |
| 합계 | 89 | 185 | 48.1% |

- 계획(docs/plan.md)의 목표 30~40%보다 기존 TC 기준으로 1.5%p 높다. 포인트 영역(24개 중 23개)과 배송비(8개 모두 E)가 바뀐 함수를 거의 다 지나기 때문이다. 목표에 맞추려고 상 위험 경로를 빼지는 않았다
- TC-ORD-017(주문 1만 건)은 X다(주문 번호 변경 없음)

### 6-2. 예상 실행 시간 (v1.1 기준선, ORD-017 제외)

`node scripts/estimate-v2.mjs`로 계산했다. 기준선 2회(`docs/runs/3-3-baseline1-20261208-160904.csv`, `docs/runs/3-3-baseline2-20261208-161111.csv`)의 TC별 `소요(초)`를 그대로 더하고, 고정 시간(서버 기동·브라우저 준비 = 벽시계 − TC 소요 합: 9.5초 / 8.5초)을 더했다. 신규 TC는 절차가 가장 비슷한 기존 TC의 소요 × 회차 비율로 잡았다(스크립트 `ANALOG`).

| | 기준선 1회 기준 | 기준선 2회 기준 |
| --- | --- | --- |
| 선정 89개(자동 88개) | **18.0초** (고정 9.5 + 테스트 8.5) | **17.0초** (고정 8.5 + 테스트 8.5) |
| 참고: v2 전체 184개 자동, ORD-017 제외 | 29.7초 | 28.7초 |
| 참고: ORD-017 포함 시 더할 시간 | +99.2초 | +121.3초 |

- 선정과 전체의 차이는 ORD-017을 빼면 약 11.7초다. 고정 시간(약 9초)이 커서 비율(48%)만큼 줄지 않는다. 실제 비교는 7·8단계에서 실측한다(plan.md)
- 신규 TC 21개의 예상 테스트 소요 합은 약 2초다(v2 서버에서 한 번도 실행하지 않은 추정치)

### 6-3. 가장 위험하다고 본 곳 상위 5개

| 순위 | 곳 | 왜 | 주로 잡는 TC |
| --- | --- | --- | --- |
| 1 | 포인트 한도 계산 경로 불일치 (`pointLimit` 기본 인자 0 + `validatePoints` 세 번째 인자 뜻 변경, quote·placeOrder·checkout) | 한 호출처라도 쿠폰 할인을 빼지 않거나 상품 합계를 넘기면 오류 없이 다른 한도가 나온다. 화면은 막는데 API는 통과하는 식의 차이가 결제 금액으로 이어진다 | PNT-025·026·029, COM-003·004·006·007, PNT-003·021 |
| 2 | 무료 배송 40,000 적용 누락·경계 (`SHIPPING`, `shippingFeeFor`, 남은 금액, 장바구니 문구 상수) | 기준이 세 곳(배송비·남은 금액·문구)에 나뉘어 있고, 이상/초과 비교와 할인 전 합계 기준이 모든 금액에 들어간다 | SHP-009·010·011, SHP-001~008, CART-016·023, COM-004·005 |
| 3 | 쿠폰·포인트 복원 분리 (`restoreDiscounts`, `cancelOrder`) | 함께 쓴 주문이 처음 생긴다. 하나만 복원, 이중 복원(재취소·동시), 만료 쿠폰 처리가 깨지면 포인트·쿠폰이 늘거나 사라진다 | CNL-013·014·015, CNL-001·002·006·007·008, CPN-012·013 |
| 4 | 재확인 순서와 함께 사용 허용 (`placeOrder`·`quote`, B-06 삭제, B-08 v2) | 거절 검사를 걷어낸 자리에서 순서가 바뀌고, 쿠폰을 먼저 평가하면서 쿠폰 실패 때 포인트 오류가 나오거나 최소 주문 금액 기준이 달라질 수 있다 | ORD-031, PNT-015·016, CPN-020, ORD-007·008, CPN-010 |
| 5 | 계산 순서·적립 (`computeAmounts`, `earnFor`) | 적립 기준(쿠폰·포인트 동시 차감, 배송비 제외, 버림)과 구매 확정 때 실제 적립이 바뀐 식을 따르는지 | PNT-030·018·024, ORD-025, COM-001~007, PNT-027 |

- 6위 이하: 주문서 화면 비활성·버튼 조건(`paint`, PNT-007·009·014·029), 포인트 입력 해석 분리(`parsePoints`, PNT-011·012·013)

### 6-4. 기획 확인 질문

- QV-01 (TC-ORD-032): 주문서 계산(quote)에서 쿠폰이 실패하고 포인트도 범위 밖일 때 무엇을 보여 주는가? B-08(v2)의 "쿠폰이 실패하면 포인트는 확인하지 않고 쿠폰 오류만"은 주문 재확인 규칙이다. 변경 요약은 quote의 `canOrder`가 `couponError`와 `pointsError`가 "모두 없을 때" true라고만 적었다. QA 추천: quote도 B-08과 같이 쿠폰 오류만 보여 주고, 그때 포인트 한도는 쿠폰 할인 0으로 계산한다(`tc/questions.md`)

## 7. 최종 선정(사용자)

(사용자가 고친 내용과 이유를 여기에 적는다. 추가·제외한 TC, 바꾼 이유, 최종 선정 수·비율)
