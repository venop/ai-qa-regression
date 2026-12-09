# 추적표 (v1·v2 기획 항목 ↔ TC)

- 원본: `tc/testcases.csv` (TC 185개). 이 파일은 `node scripts/check-traceability.mjs`로 만든다. 손으로 고치지 않는다.
- 근거 문서: `docs/spec/v1.md`, `docs/spec/v2-changes.md`(v2 기획 변경), `docs/release/v1-run.md`, `docs/release/v1-notes.md`, `docs/release/v2-changes.md`(v2 변경 요약). `../mini-shop` 코드와 diff는 보지 않았다.
- v2(6-1): 신규 TC 21개(비고 `[v2 신규]`), 기대 결과를 v2 기준으로 바꾼 TC 16개(비고 `[v2 기대 결과 변경]`, 이전 값은 docs/decision-log.md). SPEC 설명의 "(v2)"는 v2에서 바뀐 규칙이다
- 검사 결과: SPEC 누락 0 / 40, B 누락 1 / 15, Q 누락 0 / 6, QT 누락 0 / 7, V2 누락 0 / 9, 알 수 없는 근거 ID 0건, 형식 오류 0건
- 형식 검사에는 관련 기능 어휘, "clock을 쓰면 관련 기능에 시간", 시각 약식 표기 금지가 들어 있다. 우선순위·어휘 기준은 `tc/README.md`

## 1. SPEC 항목 (v1.md 2~5장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
| SPEC-LGN-01 | 이메일·비밀번호 로그인, 비로그인 접근 제한 | 5 | TC-LGN-001, TC-LGN-002, TC-LGN-003, TC-LGN-004, TC-LGN-005 |
| SPEC-LGN-02 | 로그인 실패 문구(구분 안 함) | 3 | TC-LGN-006, TC-LGN-007, TC-LGN-008 |
| SPEC-LGN-03 | 빈 값·공백 입력 시 미전송 | 1 | TC-LGN-009 |
| SPEC-LGN-04 | 로그아웃, 장바구니 유지, 만료·잠금 없음 | 2 | TC-LGN-010, TC-LGN-011 |
| SPEC-PRD-01 | 상품 20개·카테고리 3개·기본 등록순 | 2 | TC-PRD-001, TC-PRD-002 |
| SPEC-PRD-02 | 정렬 4종, 같은 가격은 등록순 | 3 | TC-PRD-003, TC-PRD-004, TC-PRD-005 |
| SPEC-PRD-03 | 검색(부분 일치·대소문자 무시·공백 제거·30자·결과 없음) | 4 | TC-PRD-006, TC-PRD-007, TC-PRD-008, TC-PRD-011 |
| SPEC-PRD-04 | 필터·검색·정렬 함께 적용 | 2 | TC-PRD-013, TC-PRD-014 |
| SPEC-PRD-05 | 재고 0 품절·담기 불가 | 3 | TC-PRD-016, TC-PRD-017, TC-PRD-018 |
| SPEC-PRD-06 | 상세 표시 항목 | 2 | TC-PRD-019, TC-PRD-020 |
| SPEC-CART-01 | 수량 1~10, 재고 이하 | 6 | TC-PRD-020, TC-CART-001, TC-CART-002, TC-CART-003, TC-CART-004, TC-CART-015 |
| SPEC-CART-02 | 다시 담기 합산·상한 초과 문구 | 4 | TC-CART-006, TC-CART-007, TC-CART-008, TC-CART-010 |
| SPEC-CART-03 | 최대 10종류 | 3 | TC-CART-009, TC-CART-010, TC-CART-011 |
| SPEC-CART-04 | 변경·삭제 시 재계산, 수량 0 불가 | 4 | TC-CART-012, TC-CART-013, TC-CART-014, TC-CART-015 |
| SPEC-CART-05 | 상품 합계, 무료 배송 안내(v2: "40,000원 이상 구매 시 무료 배송") | 3 | TC-CART-016, TC-CART-022, TC-CART-023 |
| SPEC-CART-06 | 재고 부족 표시·주문서 진입 불가 | 2 | TC-CART-017, TC-CART-018 |
| SPEC-CPN-01 | 최소 주문 금액(상품 합계 기준, 같으면 가능) | 6 | TC-CPN-001, TC-CPN-002, TC-CPN-003, TC-CPN-016, TC-CPN-017, TC-CPN-020 |
| SPEC-CPN-02 | 정률 10% 버림 후 최대 할인 | 8 | TC-CPN-003, TC-CPN-004, TC-CPN-017, TC-CPN-018, TC-CPN-019, TC-PNT-026, TC-COM-004, TC-COM-006 |
| SPEC-CPN-03 | 쿠폰 1장, 못 쓰는 쿠폰 흐리게·이유 | 2 | TC-CPN-005, TC-CPN-007 |
| SPEC-CPN-04 | 만료일 23:59:59까지 | 2 | TC-CPN-008, TC-CPN-010 |
| SPEC-CPN-05 | 사용 쿠폰 사라짐, 취소 시 복원(만료 쿠폰은 기간 만료) | 6 | TC-CPN-011, TC-CPN-012, TC-CPN-013, TC-CPN-015, TC-ME-001, TC-CNL-013 |
| SPEC-PNT-01 | 1,000P 이상 1P 단위, 보유 이하 | 5 | TC-PNT-001, TC-PNT-002, TC-PNT-008, TC-PNT-023, TC-PNT-027 |
| SPEC-PNT-02 | (v2) (상품 합계 − 쿠폰 할인) × 50% 한도(버림) | 8 | TC-PNT-003, TC-PNT-008, TC-PNT-021, TC-PNT-023, TC-CPN-020, TC-PNT-025, TC-PNT-026, TC-COM-005 |
| SPEC-PNT-03 | 전액 사용 = min(보유, 한도) (v2: 한도는 쿠폰 적용 후) | 10 | TC-PNT-004, TC-PNT-005, TC-PNT-006, TC-PNT-007, TC-PNT-008, TC-PNT-022, TC-PNT-023, TC-PNT-028, TC-COM-003, TC-COM-006 |
| SPEC-PNT-04 | 범위 밖 입력 시 주문 불가·이유 | 8 | TC-PNT-001, TC-PNT-009, TC-PNT-014, TC-PNT-021, TC-PNT-025, TC-PNT-027, TC-PNT-029, TC-COM-007 |
| SPEC-PNT-05 | 적립 = (합계−쿠폰−포인트)×1%, 구매 확정 때 적립 (v2: 쿠폰·포인트가 함께 빠질 수 있음) | 11 | TC-CPN-016, TC-PNT-017, TC-PNT-018, TC-PNT-019, TC-PNT-024, TC-SHP-006, TC-SHP-008, TC-PNT-030, TC-SHP-009, TC-SHP-011, TC-COM-003 |
| SPEC-SHP-01 | (v2) 40,000원 이상 무료, 할인 전 상품 합계 기준 | 10 | TC-CPN-002, TC-SHP-001, TC-SHP-002, TC-SHP-003, TC-SHP-006, TC-SHP-008, TC-SHP-009, TC-SHP-011, TC-COM-003, TC-COM-005 |
| SPEC-SHP-02 | "N원 더 담으면 무료 배송" 안내 (v2: 기준 40,000원) | 4 | TC-SHP-004, TC-SHP-005, TC-SHP-007, TC-SHP-010 |
| SPEC-ORD-01 | 주문서 금액 항목 표시·재계산 | 4 | TC-ORD-001, TC-ORD-002, TC-PNT-028, TC-ORD-032 |
| SPEC-ORD-02 | 주문 시 재확인, 동시 주문, 장바구니 변경 | 10 | TC-CPN-010, TC-PNT-020, TC-ORD-003, TC-ORD-004, TC-ORD-006, TC-ORD-009, TC-ORD-010, TC-ORD-011, TC-ORD-022, TC-ORD-031 |
| SPEC-ORD-03 | 재고·쿠폰·포인트·장바구니 한 번에 처리 | 3 | TC-ORD-003, TC-ORD-012, TC-ORD-022 |
| SPEC-ORD-04 | 주문 번호 형식, 상태 3가지 | 3 | TC-ORD-013, TC-ORD-030, TC-HIS-008 |
| SPEC-ORD-05 | 연타해도 주문 1건 | 3 | TC-ORD-018, TC-ORD-019, TC-ORD-020 |
| SPEC-ORD-06 | 168시간 후 구매 확정·적립, /test/clock | 7 | TC-PNT-019, TC-ORD-025, TC-ORD-027, TC-ORD-028, TC-ORD-029, TC-CNL-004, TC-PNT-030 |
| SPEC-HIS-01 | 주문 목록 최신순·표시 항목 | 2 | TC-HIS-001, TC-HIS-008 |
| SPEC-HIS-02 | 주문 당시 금액 유지 | 2 | TC-HIS-005, TC-CNL-014 |
| SPEC-CNL-01 | 결제 완료만 전체 취소, 확정 주문 취소 불가 | 5 | TC-ORD-028, TC-CNL-001, TC-CNL-004, TC-CNL-005, TC-CNL-011 |
| SPEC-CNL-02 | 재고·쿠폰·포인트 복원 (v2: 함께 쓴 주문은 둘 다) | 6 | TC-CPN-012, TC-CNL-001, TC-CNL-002, TC-CNL-003, TC-CNL-013, TC-CNL-015 |
| SPEC-CNL-03 | 재취소 불가, 연타 1회 처리 | 4 | TC-CNL-006, TC-CNL-007, TC-CNL-008, TC-CNL-015 |
| SPEC-CNL-04 | 취소 전 복원 내용 확인 (v2: 둘 다 있으면 둘 다 표시) | 4 | TC-CNL-008, TC-CNL-009, TC-CNL-010, TC-CNL-014 |

## 2. 빌더 질문 결정 B-01~B-15 (v1.md 8장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
| B-01 | KST 시간대 | 6 | TC-CPN-008, TC-CPN-009, TC-ORD-013, TC-ORD-015, TC-ORD-016, TC-HIS-006 |
| B-02 | 주문 번호 일련번호(날짜별·공용·reset) | 3 | TC-ORD-013, TC-ORD-014, TC-ORD-015 |
| B-03 | 최대 N개 = min(10, 재고) | 7 | TC-PRD-020, TC-CART-002, TC-CART-003, TC-CART-004, TC-CART-006, TC-CART-007, TC-CART-014 |
| B-04 | 검색어 30자 초과·공백만 | 4 | TC-PRD-008, TC-PRD-009, TC-PRD-010, TC-PRD-012 |
| B-05 | 포인트 오류 순서·소수·음수·문자·빈칸·0 | 10 | TC-PNT-001, TC-PNT-002, TC-PNT-003, TC-PNT-010, TC-PNT-011, TC-PNT-012, TC-PNT-013, TC-PNT-015, TC-PNT-023, TC-PNT-027 |
| B-06 | (v2 삭제) 쿠폰·포인트 상호 비활성·서버 거절 | 0 | — (v2 삭제) |
| B-07 | 이유 둘 다면 기간 만료 | 2 | TC-CPN-005, TC-CPN-006 |
| B-08 | 재확인 문구·순서 (v2 보충은 V2-B-08) | 14 | TC-CPN-001, TC-CPN-010, TC-CPN-014, TC-CPN-015, TC-CPN-016, TC-PNT-001, TC-PNT-015, TC-PNT-016, TC-PNT-020, TC-ORD-007, TC-ORD-008, TC-CPN-020, TC-ORD-031, TC-COM-007 |
| B-09 | 장바구니 변경 기준 | 4 | TC-ORD-004, TC-ORD-005, TC-ORD-006, TC-ORD-022 |
| B-10 | 주문서 토큰당 주문 1건 | 4 | TC-ORD-018, TC-ORD-019, TC-ORD-021, TC-ORD-024 |
| B-11 | 로그인 후 이동 | 3 | TC-LGN-001, TC-LGN-003, TC-LGN-005 |
| B-12 | 대표 상품·외 N건 | 2 | TC-HIS-002, TC-HIS-003 |
| B-13 | 초기 쿠폰 만료일, 시계 해제, reset과 시계 | 3 | TC-CPN-008, TC-TST-001, TC-TST-002 |
| B-14 | 재고 부족 해소, 10종 포함 | 3 | TC-CART-011, TC-CART-019, TC-CART-020 |
| B-15 | 이름순 방향·기준 | 1 | TC-PRD-005 |

## 3. 확인 질문 결정 Q-01~Q-06 (v1.md 7장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
| Q-01 | 무료 배송 기준 | 6 | TC-SHP-002, TC-SHP-003, TC-SHP-005, TC-SHP-007, TC-SHP-008, TC-SHP-011 |
| Q-02 | 적립은 구매 확정 때 | 2 | TC-PNT-019, TC-ORD-025 |
| Q-03 | 만료 쿠폰 취소 시 복원 | 3 | TC-CPN-013, TC-CNL-010, TC-CNL-013 |
| Q-04 | 재고 1 동시 주문 | 1 | TC-ORD-009 |
| Q-05 | 세션 만료·잠금 없음 | 1 | TC-LGN-011 |
| Q-06 | 다른 탭 장바구니 변경 | 1 | TC-ORD-006 |

## 3-1. QA 확인 질문 결정 QT-01~QT-07 (v1.md 9장)

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
| QT-01 | 대표 상품 = 지금 장바구니에서 가장 먼저 담긴 상품 | 1 | TC-HIS-003 |
| QT-02 | 포인트 입력 공백·앞자리 0 무시, 쉼표는 오류 | 1 | TC-PNT-013 |
| QT-03 | 실패한 주문서 토큰으로 재주문 가능 | 1 | TC-ORD-024 |
| QT-04 | 로그인 후 자동으로 담기지 않음 | 1 | TC-LGN-005 |
| QT-05 | 취소된 주문에 취소 버튼 없음 | 1 | TC-CNL-006 |
| QT-06 | 수량 변경 API 상한 초과 문구 | 1 | TC-CART-015 |
| QT-07 | 이름순은 한글 먼저(가나다 → ABC), 영문끼리 대소문자 무시 (3-2 반영 때 결정) | 2 | TC-PRD-005, TC-PRD-013 |

## 3-2. v2 기획 변경 (docs/spec/v2-changes.md, docs/release/v2-changes.md)

v2에서 새로 생긴 규칙이다. 바뀐 기존 규칙(SPEC-SHP-01·02, CART-05, PNT-02·03·05, CNL-02·04)은 1장의 같은 ID에 "(v2)"로 적었다. B-06은 v2에서 삭제됐다.

| 항목 | 내용 | TC 수 | TC |
| --- | --- | --- | --- |
| V2-동시 사용 | v2 2장: 쿠폰·포인트 함께 사용, 쿠폰 → 포인트 순서(4장 서두 변경, B-06 삭제) | 13 | TC-PNT-014, TC-PNT-015, TC-CPN-020, TC-PNT-025, TC-PNT-026, TC-PNT-027, TC-PNT-028, TC-PNT-030, TC-SHP-011, TC-ORD-031, TC-CNL-013, TC-CNL-014, TC-CNL-015 |
| V2-쿠폰 변경 | v2 2장: 포인트 입력 뒤 쿠폰 선택·변경 시 한도 재계산, 입력값 유지, 넘으면 "사용 한도 초과"·주문하기 막음 | 2 | TC-PNT-029, TC-COM-007 |
| V2-B-08 | v2 2장 B-08: 포인트 한도는 쿠폰 적용 후 기준, 쿠폰이 실패하면 쿠폰 오류만 | 3 | TC-PNT-016, TC-ORD-031, TC-ORD-032 |
| V2-예시1 | v2 3장 예시 1: 40,000 + 정액 + 포인트 전액 | 2 | TC-PNT-028, TC-COM-003 |
| V2-예시2 | v2 3장 예시 2: 39,999 + 정률 + 포인트 전액 | 1 | TC-COM-004 |
| V2-예시3 | v2 3장 예시 3: 35,000 + 포인트 1,000 | 1 | TC-COM-005 |
| V2-예시4 | v2 3장 예시 4: 60,000 + 정률(최대 할인) + 포인트 전액 | 1 | TC-COM-006 |
| V2-예시5 | v2 3장 예시 5: 20,000, 포인트 10,000 입력 후 정액 선택 | 2 | TC-PNT-029, TC-COM-007 |
| REL2-장바구니 API | docs/release/v2-changes.md 3장: 장바구니를 돌려주는 API의 freeShippingNotice | 1 | TC-CART-023 |

**v2 신규 TC** (21개): TC-CART-023, TC-CPN-020, TC-PNT-025, TC-PNT-026, TC-PNT-027, TC-PNT-028, TC-PNT-029, TC-PNT-030, TC-SHP-009, TC-SHP-010, TC-SHP-011, TC-ORD-031, TC-ORD-032, TC-CNL-013, TC-CNL-014, TC-CNL-015, TC-COM-003, TC-COM-004, TC-COM-005, TC-COM-006, TC-COM-007

**v2 기대 결과 변경 TC** (16개): TC-CART-016, TC-CPN-003, TC-CPN-017, TC-CPN-018, TC-PNT-014, TC-PNT-015, TC-PNT-016, TC-PNT-017, TC-SHP-001, TC-SHP-002, TC-SHP-003, TC-SHP-004, TC-SHP-005, TC-SHP-006, TC-SHP-007, TC-SHP-008

## 4. 그 밖의 근거 (공통 규칙, 6장, 실행 안내, 구현 메모)

"근거" 열에 쓰는 라벨이다. NOTE-*는 v1-notes.md의 절, RUN-*은 v1-run.md의 장을 가리킨다.

| 라벨 | 가리키는 곳 | TC 수 | TC |
| --- | --- | --- | --- |
| 6장-가격 변경 | v1.md 6장: /test/price와 가격 변경 규칙(장바구니 즉시 반영, 지난 주문 유지, reset 복원) | 25 | TC-CART-022, TC-CPN-016, TC-CPN-017, TC-CPN-018, TC-CPN-019, TC-PNT-021, TC-PNT-022, TC-PNT-023, TC-PNT-024, TC-SHP-006, TC-SHP-007, TC-SHP-008, TC-HIS-005, TC-TST-001, TC-TST-005, TC-CPN-020, TC-PNT-025, TC-PNT-026, TC-PNT-030, TC-SHP-009, TC-SHP-010, TC-SHP-011, TC-ORD-031, TC-ORD-032, TC-COM-004 |
| 공통-1 | v1.md 1장 공통: 원 단위 정수, 1P=1원 | 1 | TC-COM-001 |
| 공통-2 | 공통: 소수점 버림(정률 할인, 적립) | 10 | TC-CPN-017, TC-CPN-018, TC-CPN-019, TC-PNT-017, TC-PNT-021, TC-PNT-024, TC-PNT-025, TC-PNT-026, TC-PNT-030, TC-COM-004 |
| 공통-3 | 공통: 화면 금액 = API 금액 | 2 | TC-PRD-002, TC-COM-002 |
| 공통-4 | 공통: 금액 계산은 서버 | 1 | TC-COM-002 |
| 공통-5 | 공통: 결제 금액 공식 | 5 | TC-COM-001, TC-COM-003, TC-COM-004, TC-COM-005, TC-COM-006 |
| 6장-테스트 API | v1.md 6장: 테스트 지원 API | 2 | TC-TST-001, TC-TST-004 |
| 6장-초기 데이터 | v1.md 6장: 초기 데이터 | 1 | TC-PRD-001 |
| P-06 | v1.md 1장 화면 P-06 주문 완료 | 2 | TC-ORD-030, TC-CNL-014 |
| P-08 | v1.md 1장 화면 P-08 내 정보 | 2 | TC-ME-001, TC-CNL-014 |
| RUN-상품 | v1-run.md 4장 초기 상품 | 1 | TC-PRD-001 |
| RUN-서비스 API | v1-run.md 7장 서비스 API | 1 | TC-LGN-004 |
| RUN-TST | v1-run.md 6장 테스트 지원 API | 5 | TC-TST-001, TC-TST-002, TC-TST-003, TC-TST-004, TC-TST-005 |
| NOTE-LGN | v1-notes.md 로그인 | 3 | TC-LGN-005, TC-LGN-008, TC-LGN-012 |
| NOTE-PRD | v1-notes.md 상품 목록 | 2 | TC-PRD-008, TC-PRD-015 |
| NOTE-CART | v1-notes.md 장바구니 | 8 | TC-PRD-017, TC-CART-001, TC-CART-005, TC-CART-014, TC-CART-015, TC-CART-017, TC-CART-019, TC-CART-021 |
| NOTE-CHK | v1-notes.md 주문서 | 4 | TC-PNT-007, TC-ORD-023, TC-PNT-027, TC-COM-007 |
| NOTE-ORD | v1-notes.md 주문·주문 내역·취소 | 13 | TC-ORD-017, TC-ORD-025, TC-ORD-026, TC-ORD-027, TC-ORD-028, TC-HIS-004, TC-HIS-006, TC-HIS-007, TC-CNL-004, TC-CNL-006, TC-CNL-009, TC-CNL-010, TC-CNL-012 |
| NOTE-ME | v1-notes.md 내 정보 | 2 | TC-ME-001, TC-ME-002 |
| NOTE-TST | v1-notes.md 테스트 지원 API | 1 | TC-ME-002 |

## 5. 집계

**영역**

| 영역 | TC 수 |
| --- | --- |
| 로그인 | 12 |
| 상품 | 20 |
| 장바구니 | 23 |
| 쿠폰 | 20 |
| 포인트 | 30 |
| 배송비 | 11 |
| 주문 | 32 |
| 주문 내역 | 8 |
| 취소 | 15 |
| 내 정보 | 2 |
| 공통 | 7 |
| 테스트 지원 | 5 |

**우선순위**

| 우선순위 | TC 수 |
| --- | --- |
| P1 | 88 |
| P2 | 87 |
| P3 | 10 |

**유형** (TC마다 하나. 시각 경계는 "경계값", 경계가 아닌 시간 동작은 "시간"으로 적었다)

| 유형 | TC 수 |
| --- | --- |
| 기능 | 66 |
| 경계값 | 66 |
| 예외 | 35 |
| 동시성 | 8 |
| 시간 | 10 |

- /test/clock을 쓰는 TC(관련 기능에 "시간"): 33개

**실행 방식**

| 실행 방식 | TC 수 |
| --- | --- |
| API | 121 |
| UI | 63 |
| 수동 | 1 |

## 6. 관련 기능 (6단계 영향 분석용)

"관련 기능" 열은 이 TC 결과에 영향을 주는 기능이다. 아래 어휘만 쓴다(스크립트가 검사). 각 어휘를 붙이는 기준은 `tc/README.md`.

| 관련 기능 | TC 수 |
| --- | --- |
| 쿠폰 | 58 |
| 상품 합계 | 56 |
| 포인트 | 54 |
| 배송비 | 51 |
| 결제 금액 | 45 |
| 재고 | 40 |
| 장바구니 | 38 |
| 적립 | 35 |
| 시간 | 33 |
| 상품 가격 | 32 |
| 주문 | 25 |
| 주문서 | 22 |
| 쿠폰·포인트 동시 사용 | 20 |
| 취소 | 18 |
| 로그인 | 12 |
| 주문 내역 | 11 |
| 주문 상태 | 10 |
| 상품 목록 | 9 |
| 검색 | 9 |
| 정렬 | 6 |
| 주문 번호 | 6 |
| 상품 상세 | 5 |
| 내 정보 | 5 |
| 테스트 지원 | 5 |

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
| 쿠폰 할인 후 포인트 한도 (v2) | 18,500 / 18,501 (합계 40,000 + 정액), 합계 40,001(18,500.5 버림), 정률 33,335·33,339(할인 버림 후 한도) | TC-PNT-025, TC-PNT-026, TC-COM-003, TC-COM-004 |
| 쿠폰 최소 주문 금액 + 포인트 (v2) | 19,999 / 20,000 (정액), 29,999 / 30,000 (정률) | TC-CPN-020 |
| 포인트 최소 1,000P + 쿠폰 (v2) | 999 / 1,000 / 1,001 | TC-PNT-027 |
| 쿠폰 실패 시 quote 포인트 한도(쿠폰 할인 0, QV-01) (v2) | 9,999 / 10,000 (합계 19,999 + 정액 미달) | TC-ORD-032 |
| 적립 1% 버림 + 쿠폰·포인트 (v2) | 21,399(213.99) | TC-PNT-030 |
| 무료 배송 40,000 (v2) | 39,999 / 40,000 / 40,001, 할인(쿠폰·포인트) 뒤 기준선 아래로 내려가는 경우 | TC-SHP-009, TC-SHP-010, TC-SHP-011, TC-COM-004 |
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
| 쿠폰·포인트를 함께 쓴 주문의 동시 취소(SPEC-CNL-02·04 v2, 복원 분리 `restoreDiscounts`) | 판정 스크립트(judge `INTENT_OUTCOMES`) 수정과 자가 검증 재실행 비용에 비해, 쿠폰만 동시 취소(TC-CNL-007)·포인트만 동시 취소(TC-CNL-008)·함께 쓴 주문의 순차 재취소(TC-CNL-015)로 일부 대신한다. **한계:** 두 복원 사이에 동시 요청이 끼어들어 한쪽만 두 번 복원되는 경우는 확인하지 않는다(docs/impact/v2-impact.md 7장, docs/decision-log.md 6-2) |

## 9. 기획 확인 필요 TC

- 없음 (QT-01~07은 v1.md 9장으로 확정돼 반영함. QV-01은 2026-12-09 결정돼 TC-ORD-032에 반영함, tc/questions.md)
