# 진행 상태 (인수인계)

새 세션은 이 파일만 읽고 이어서 시작한다. 단계가 끝날 때마다 Claude Code가 갱신한다.

- 마지막 갱신: 2026-12-11 11:05
- 현재 단계: 10-2 공개 전 점검 완료, 커밋·푸시 승인 대기
- 마지막 커밋: 채점: 봉인 해제, 심은 버그 6/6 (c7199bc, 태그 qa-v2-scored). 이 파일을 담은 커밋은 "10-1: 지표·회고·README 정리"(git log로 확인)

## 끝난 것
- 0단계 준비 (2026-12-07 15:31~15:41, 커밋 c439e76)
  - CLAUDE.md.template → CLAUDE.md 작성 (대상 mini-shop, 도구 Playwright, 접근 금지 규칙 3개 추가)
  - .claude/settings.json을 이 실습에 맞게 수정 (mini-shop 소스·mini-shop-secret 읽기 차단, Maestro·adb 규칙 제거, npm·npx playwright 허용, 한국어 hook 유지)
  - git init -b main, .gitignore, .gitattributes(ai-qa-mobile과 동일) 작성
  - 시작 키트 설명 README.md → docs/kit-README.md 이동, 루트 README.md는 templates/README.template.md 복사 후 제목만 채움
  - docs/time-log.csv 예시 행 삭제, 0단계 시작·종료 시각 기록
- 1단계 v1 기획 (2026-12-07 15:44~16:12, Claude 대화에서 진행, 커밋 273e1c7)
  - docs/spec/v1.md: v1 기획서. 7장 Q-01~Q-06, 8장 B-01~B-15, 9장 QT-01~QT-06(3-1 질문 결정), 6장 /test/price(v1.1)
  - docs/plan.md: 실습 전체 계획·단계별 완료 기준·결정 사항
- 2단계 v1 빌드 (빌더 세션, 16:12~17:38) + 보완 v1.1 (18:38~18:47, /test/price 추가, 태그 v1.1 = cbcb275)
  - docs/release/v1-run.md: 실행 안내 (포트 3000, TEST_MODE=1, 계정 3개, 상품 20개 표, 화면 주소, /test/* 형식(/test/price 포함), 서비스 API)
  - docs/release/v1-notes.md: 기획서에 없어 빌더가 정한 세부 사항 (기획서와 다르게 구현한 곳: 없음)
- 3-1 TC 작성 (18:02~18:14, 커밋 748cb60) → 독립 검토 (18:45~18:53, docs/reviews/3-1.md, 지적 53건) → 반영 (18:57~19:05, 커밋 대기)
  - tc/testcases.csv: TC 164개 (P1 70, P2 84, P3 10 / 기능 56, 경계값 58, 예외 32, 시간 10, 동시성 8 / API 104, UI 59, 수동 1)
  - 반영: 수정 필요 24건 전부, 권장 16건 전부, 참고 일부. 새 TC 13개(/test/price 1원 경계·버림 등). 기존 TC 88개 수정. 기획 확인 필요 0
  - tc/traceability.md: SPEC 40·B 15·Q 6·QT 6 누락 0. 형식 검사(관련 기능 어휘, clock→시간 태그, 시각 약식 표기 금지) 통과
  - tc/README.md: 우선순위 기준, 관련 기능 어휘 기준, 동시성 겹침 기준, 화면 연타·가격 변경·지급 쿠폰 실행 규칙
- 3-2 Playwright 자동화 (2026-12-07 19:58~20:23 사용량 한도로 중단, 2026-12-08 11:49~12:03 이어서, 커밋 대기)
  - playwright.config.ts(workers 1, retries 0, webServer `npm --prefix ../mini-shop start`, TEST_MODE=1), tests/support/{shop,seed}.ts, tests/*.spec.ts 10개
  - 자동화 TC 163개(API 104, UI 59). 제외 1개: TC-TST-004(TEST_MODE 없이 서버를 다시 띄워야 해서 수동) → judge가 Not Run
  - scripts/regress.mjs: `--list all|ID,ID|파일 --stage <단계> --label <이름> [--exclude ID] [--reuse]`. 모르는 ID·중복 거부, 포트 사용 중이면 실행 안 함, 결과는 reports/<단계>/<label>-<시각>/
  - scripts/judge.mjs: results.json → results.csv(TC, 결과, 근거 조항, 소요, 비고)·summary.md. 타임아웃·중단·시작 못 함 → Blocked(R3), 재실행 통과 → Fail(R5), blocked 표시 → Blocked(R4), 동시성 TC는 회차 로그와 기록이 맞고 겹친 회차 ≥ 20, 연타는 클릭 5번 로그, ORD-017은 완료 로그가 있어야 Pass
  - 자가 검증: `node scripts/selfcheck-judge.mjs` 90건 중 불일치 0 → docs/selfcheck/3-2-judge.md (숫자 변환 경계값, 합성 판정, 실제 Playwright 실행 11건: 통과·실패·타임아웃·global-timeout 중단·재실행 통과·test.fail·skip)
  - TC-ORD-017 사전 측정(직접 fetch 100건): 건당 1.32ms. 예상 5~10분이라고 보고 → 실제 TC 안 시범 100건 건당 3.2ms, 1만 건 89.1초
  - 전체 1회(webServer, reports/3-2/full-20261208-115842): **123.0초**, Pass 161, Fail 2(TC-PRD-005·013), Blocked 0, Not Run 1(TC-TST-004)
    - 동시성 6개 모두 겹친 회차 20/20, 연타 2개 클릭 5번 로그 확인, ORD-017 9999·10000 번호 확인
  - 결함 후보: docs/candidates/v1.md C-01(이름순 한글·영문 순서, 빌더 문서와 실제 동작 불일치). 최종 판정은 3-3
  - TC-CPN-002 비고 갱신(주문서 응답에 쿠폰 목록·사용 가능 여부가 있어 API 방식 유지)
  - 커밋 c53172a
- 3-2 독립 검토(새 세션, docs/reviews/3-2.md, 지적 43건: 수정 필요 12·권장 17·참고 14) → 반영 (2026-12-08 14:54~15:42, 커밋 대기)
  - 반영/미반영 표: docs/reviews/3-2-response.md. 수정 필요 12 반영, 권장 16 반영 + R4-01 부분 반영, 참고 7 반영 + 7 미반영(이유 적음)
  - 동시성: `fireRaw`(node:http 직접 송신, 미리 연결한 소켓, 송신 완료~응답 헤더 구간 겹침), 회차마다 송신 순서 교대, 시범 2회는 판정 제외, 의도한 결과 종류 각 1회 이상(judge `INTENT_OUTCOMES`가 로그로 다시 계산·대조). 기준은 tc/README.md
  - 좁은 Pass 5건(TC-COM-001·002, ORD-001·002, PNT-003)을 기대 결과 항목 전부 정확히 일치로 고침
  - QT-07(기획 결정, 이름순 한글 먼저)로 TC-PRD-005·013 기대 결과·근거 변경. C-01 → "v1-notes.md 내부 모순, 문서 결함 Minor", 증거 docs/evidence/C-01-1~3
  - 판정 해석(decision-log): 3-2 전체 실행의 동시성 TC 6개(TC-ORD-009·010·011·019·022·CNL-007, ORD-010은 R3-01 근거로 기준을 맞춤), 좁은 Pass 5건은 R4 Blocked로 봄. PRD-005·013 Fail은 3-3에서 다시 판정. 보관 CSV는 고치지 않음
  - 증거 보존: .gitattributes `docs/runs/** -text`, `docs/evidence/** -text`, 원본 CSV 재복사 후 `git add --renormalize`, `scripts/keep-run.mjs`(바이트 복사·해시 대조·docs/runs/SHA256SUMS)
  - 자가 검증 140건 불일치 0(CSV 파서 11, 실제 testcases.csv 개수 9, judgeRun 6, 동시성 겹침 재계산·결과 종류 포함) → docs/selfcheck/3-2-judge.md
  - 재확인 실행(R7, 고친 테스트 27개, tc/runlists/3-2-recheck.txt): Pass 27, 7.3초 → docs/runs/3-2-recheck-20261208-153545.csv. 동시성 6개 모두 시범 2/2·본 20/20 겹침, 결과 종류 모두 나옴(ORD-009 일반 10·많음 10 등)

- 3-2 반영 커밋 4b5de34. 새 clone에서 docs/runs 21개·docs/evidence 3개 해시 OK
- 3-3 v1.1 기준선 (2026-12-08 16:08~16:16, 커밋 대기)
  - 서버: mini-shop v1.1 태그 cbcb275와 같은 커밋(사용자가 Claude 대화에서 .git 확인). meta.json `note`에 기록(`regress.mjs --note` 추가)
  - 전체 2회: `docs/runs/3-3-baseline1-20261208-160904.csv`(127.5초), `docs/runs/3-3-baseline2-20261208-161111.csv`(148.6초). 둘 다 Pass 163·Not Run 1(TC-TST-004 수동). TC별 결과·비고 164개 모두 같음
  - 동시성 6개: 두 번 모두 시범 2/2·본 20/20 겹침, 결과 종류 분포 같음(ORD-009 10·10, ORD-011 7·7·6 등). 연타 2개 요청 1건
  - 시간 차 21초는 전부 TC-ORD-017(99.2초 → 121.3초). 나머지 TC 소요 합 18.8초로 같음. ORD-017 제외 벽시계 28.3초 / 27.3초
  - TC-PRD-005·013: QT-07 기준 두 번 모두 Pass
  - 결함: B-01(docs/bug-reports/B-01.md, v1-notes.md 내부 모순, 문서 결함 Minor). 새 실패 없음 → 제품 결함 0, test.fail() 없음
  - docs/metrics.md에 v1.1 기준선 수치 확정, docs/plan.md 3단계 완료 기준에 기준선 파일 이름

- 4단계 v2 기획(Claude 대화, 확정 2026-12-09) → docs/spec/v2-changes.md. 5단계 v2 빌드(빌더 세션) → docs/release/v2-changes.md(변경 요약), docs/release/v1-notes.md(B-01 수정). 사용자가 확인 후 복사. 봉인 docs/seal/v2-seal.md(12:20, 심은 버그 목록 SHA-256)
- 6-1 v2 영향 분석·회귀 선정 AI 제안 (2026-12-09 12:26~12:43, 커밋 209a961 14:48)
  - docs/impact/v2-impact.md: 변경 항목(화면 5·API 6·함수·상수)별 직접 기획 ID·간접 영향·위험도, 공용 함수 8개 × 후보 화면 6곳 표, 변경 요약에 없는 의심 9곳, 분류표, AI 제안(선정 수·예상 시간·위험 상위 5), 빈 "최종 선정(사용자)" 절
  - 기존 164개: S 68 / X 96, E 16(모두 S). 분류표 tc/regression/v2-classification.csv
  - E 16개 기대 결과를 v2로 고침(무료 배송 40,000: CART-016, CPN-003·017·018, PNT-017, SHP-001~008 / B-06 삭제: PNT-014·015·016). 이전 값·근거는 docs/decision-log.md "v2 기대 결과 변경". TC-ORD-008은 비고만 수정
  - 신규 21개(TC-CART-023, CPN-020, PNT-025~030, SHP-009~011, ORD-031·032, CNL-013~015, COM-003~007), tests/v2.spec.ts. TC-ORD-032는 기획 확인 필요(QV-01) → test.skip → Not Run
  - TC 164 → 185(ID 전후 비교: 빠짐 0, 중복 0). check-traceability: V2 라벨 9개 추가, B-06 삭제 처리, 누락 0·형식 오류 0
  - 선정 목록 tc/regression/v2-selected.txt 89개(기존 68 + 신규 21) = 48.1%(기존만 41.5%). 예상 17.0~18.0초(v1.1 기준선, ORD-017 제외, scripts/estimate-v2.mjs)
  - `npx playwright test --list` 184개(수동 TC-TST-004 제외), TC ID와 1:1. v2 서버로는 실행하지 않음(지시)
  - B-01: 수정 문서 확인, 상태 "닫기 승인 대기"
  - 커밋 직전: 분류표를 만든 임시 스크립트를 scripts/make-classification.mjs로 옮김(입력을 tc/testcases.csv로 바꿈, 재현 결과 SHA-256 같음). v2-impact.md "결과 파일" 줄에 재현 명령 추가
- 6-2 v2 회귀 최종 선정(사용자 결정 반영) (2026-12-09 14:48~14:52, 커밋 9d90f6c, 태그 `qa-v2-selection`. 이후 선정 목록·분류표는 고치지 않는다)
  - v2-impact.md 7장: 결정 4개와 이유, AI 제안 대비 달라진 TC 표, 최종 수·비율·예상 시간, 기존 비율이 목표를 넘는 이유. 1~6장(AI 제안)은 그대로
  - 추가 7개(제외 0): TC-CNL-003(cancelOrder 재고 복원 불일치 해소), 스모크 TC-LGN-001, TC-PRD-001, TC-PRD-005, TC-CART-012, TC-HIS-001, TC-ME-001
  - 최종: 기존 75/164(45.7%, E 16 포함) + 신규 21/21 = 96/185(51.9%). 예상 17.6~18.6초(v1.1 기준선, ORD-017 제외)
  - QV-01 결정(둘 다 표시) → TC-ORD-032 기대 결과 확정·절차에 한도 경계 (b)(c) 추가·test.skip 해제. 주문 API는 B-08대로 쿠폰 오류만(기획 결정). 다르게 나오면 "기획 누락에서 온 결함"으로 분류(decision-log)
  - 함께 쓴 주문의 동시 취소 TC는 만들지 않음. 한계를 v2-impact.md 7장, traceability.md 8-1절에 적음
  - B-01 닫음. tc/questions.md QV-01 결정됨. make-classification.mjs에 FINAL(사용자 추가) 반영(`--ai`로 AI 제안 재현, SHA-256 같음), estimate-v2.mjs 목록 머리·ORD-032 예상 소요 갱신
  - `npx playwright test --list` 184개, 선정 96개 모두 자동화 있음(중복 0, 모르는 ID 0). v2 서버로는 실행하지 않음. check-traceability 누락 0·형식 오류 0, 기획 확인 필요 0
- 7 v2 선정 회귀 실행 (2026-12-09 15:07~15:26, 커밋 ba224eb, 태그 `qa-v2-selected-run`)
  - 커밋 전 반영: B-05 원인 표현을 관찰(블랙박스 추정)로, decision-log에 한계(여러 단계 TC, 다음 실습부터 expect.soft)·교훈(예상 시간에 실패 대기 누락)
  - 커밋 뒤 보완: .gitignore `test-results/`가 docs/runs 아래 증거 폴더까지 막아 스크린샷·trace가 빠졌다. `!docs/runs/*/test-results/` 예외를 넣고 같은 커밋을 고쳐(amend, 푸시 전) 태그를 다시 달았다(ee170a6 → ba224eb)
  - 대상 mini-shop v2(태그 v2 = 26b81b8). 96개 1회 실행(15:07:54~15:08:37): **Pass 83 / Fail 13 / Blocked 0 / N/A 0 / Not Run 0**, 실행 43.1초(ORD-017 미선정). 재실행 없음
  - 보관: docs/runs/7-selected-20261209-150754.csv·.meta.json(keep-run), 원시 결과 폴더 docs/runs/7-selected-20261209-150754/(results.json, run.log, test-results 스크린샷·trace, 자체 SHA256SUMS 42개, 원본과 해시 같음)
  - Fail 13 = 제품 결함 5건: B-02 남은 금액 안내 30,000 기준(SHP-004·005·007·010, Major), B-03 포인트 오류 순서(PNT-010, ORD-032, Minor), B-04 주문 API 한도 쿠폰 미반영(PNT-025, COM-007, Major), B-05 적립 1P 많음(PNT-017·027, Minor), B-06 함께 쓴 주문 취소 시 포인트 미복원(CNL-013·014·015, Critical). 5건 모두 6-1 영향 분석이 예측한 곳
  - TC-ORD-032는 기획 누락 아님(QV-01 부분은 결정대로 동작, 탐색 X5). TC·자동화 결함 0
  - 탐색 테스트 docs/runs/7-explore.md(X1~X6, API만, 판정에 안 씀), 증거 docs/evidence/7-*.txt 6개
  - metrics.md "v2 선정 회귀": 예상 17.6~18.6초 vs 실측 43.1초. 차이는 화면 Fail 5개의 단언 대기(26.2초)
- 8 v2 전체 회귀 실행 (2026-12-09 15:49~15:55, 커밋 33bec37, 태그 `qa-v2-full-run`)
  - 185개 1회(15:52:01~15:54:42): **Pass 171 / Fail 13 / Blocked 0 / N/A 0 / Not Run 1**(수동 TC-TST-004). 160.9초(ORD-017 제외 60.5초, ORD-017 100.4초). 재실행 없음
  - 보관: docs/runs/8-full-20261209-155201.csv·.meta.json, 원시 결과 폴더 docs/runs/8-full-20261209-155201/(자체 SHA256SUMS 48개, 원본과 같음)
  - 7·8 결과가 다른 TC 0, Fail 13개는 7단계와 같은 TC·같은 실패 지점. 미선정 89개 Pass 88·Not Run 1 → 새 결함 0, B-07 없음, 8-explore 없음
  - v2-impact.md 8장: 선정이 찾은 결함 5/5(100%, 봉인 전 기준), 놓친 결함 0, 시간 선정/전체 = 71.2%(ORD-017 제외)·26.8%(포함)
- 9 봉인 전 독립 검토 (새 세션, docs/reviews/9.md, 지적 18건: 수정 필요 7·권장 8·참고 3, 커밋 7480869)
- 9-1 검토 지적 반영(기록 수정) (2026-12-10 14:24~14:28, 커밋 2f073c2). 판정 변경 0, docs/runs/7-*·8-*·태그 안 고침
  - 처리 표 docs/reviews/9-response.md: 수정 필요 7 반영, 권장·참고는 고치지 않고 처리 여부·이유만
  - B-02~B-06 증거 해시 앞자리를 SHA256SUMS 값으로(대조 8개 불일치 0). B-04 근거에 B-08 v2·예시 1. 원인 단정 표현(B-04 제목·실제 결과·대상, B-02 제목, B-06 대상) → 관찰 + 블랙박스 추정. B-05 증거에서 흰 화면 PNG 제거
  - "실행 안 됨(앞 단계 Fail)" 목록: tc/traceability.md 7장·8-2(생성 원본 scripts/check-traceability.mjs 템플릿을 고쳐 재생성), v2-impact.md 5장·8-3·8-4, metrics.md "선정이 놓친 결함"에 "세지 않음" 단서, decision-log 9-1

- 9-2 봉인 전 보완 실행 (2026-12-10 16:14~16:30, 커밋 "9-2: 봉인 전 보완 실행"). 7·8단계 판정·보관 기록·태그 안 고침
  - 기대 결과(기획 ID·계산)를 docs/runs/9-supplement.md 1장에 먼저 적고, 판정 함수 자가 검증 27건 불일치 0 → 본 실행 1회(API만, 0.2초). 서버는 3000번 포트 프로세스만 종료
  - 확인: 1 실행 안 된 하위 단계 **Fail**(B-06), 2 쿠폰 후 한도 버림·50,000 근처 **Fail**(B-07 새 결함, B-04), 3 함께 쓴 주문 취소 **Fail**(B-06. 재고·만료 쿠폰·이중 복원 없음은 Pass), 4 포인트 입력 vs quote **Pass**. 세부 87개 Pass 68·Fail 19(제품 원인 15, TC 결함 4)
  - TC 결함 4건(재취소 상태 코드 400 3, quote 만료 쿠폰 문구 1: 기대 결과 오류, 기획에 근거 없음) → 판정 Fail 유지, 제품 결함 수 제외(사용자 결정, decision-log 9-2). TC-SHP-010 (b)(c) 화면 문구는 확인 못 함(9-supplement.md 3-4)
  - B-07(Minor): 정률 홀수 할인 + 할인 뒤 홀수 금액에서 quote 한도 1P 큼(33,336 → 15,002, 기대 15,001). B-04·B-06에 관련 확인 추가. 증거 docs/evidence/9-*.txt 3개(make-evidence.mjs로 자동 발췌, SHA256SUMS 추가, 중복 0)
  - metrics.md: 9-2 절, "결함 수(실행별)" 세 줄(선정 5 / 전체 5 / 보완 3, 누적 6). supp9-stderr.txt는 빈 파일이지만 실행 기록으로 보관(사용자 지시)

- 9 채점 (2026-12-10, Claude 대화. 준영 + Claude, QA·빌더 세션 불참): docs/scoring/v2-score.md. 심은 버그 6개, B-02~B-07과 1:1, 오탐 0. 선정 5/6, 전체 5/6, 9-2 뒤 6/6. 봉인 해제됨: docs/scoring/v2-planted-bugs.md는 읽어도 된다(../mini-shop 소스·../mini-shop-secret은 여전히 안 읽음)
- 10-1 마무리 (2026-12-11 10:58~11:05, 승인 뒤 README 보완, 커밋 "10-1: 지표·회고·README 정리")
  - 채점 커밋 c7199bc + 태그 qa-v2-scored: v2-planted-bugs.md SHA-256을 v2-seal.md 값과 스크립트로 비교해 일치(커밋 전·커밋된 파일 둘 다)
  - docs/metrics.md "v2 최종" 절: 재현율 3단계, 오탐 0·TC 결함 4, 선정 비율, 실행 시간, 독립 검토 적중, 단계별 소요(합 322분/17행, 기록 안 된 단계 명시), 참고 AI 제안 89개만이어도 5/6(목록 대조), 외부 표현
  - scripts/sum-time-log.mjs(시간 합산, 전체(분)↔시작~종료 대조) + scripts/selfcheck-sum-time-log.mjs 자가 검증 16건 불일치 0 → docs/selfcheck/10-1-sum-time-log.md
  - docs/retrospective.md(5절), docs/kit-lessons.md(규칙 10개), README.md(사용자 지정 순서 + 결함·한계 절, mini-shop 링크 자리표시). README 구조 결정은 decision-log "10-1"

- 10-2 공개 전 점검 (2026-12-11 13:02~13:05, 커밋 "10-2: 공개 전 점검")
  - mini-shop 공개: https://github.com/venop/mini-shop (태그 v1 cd5bb80, v1.1 cbcb275, v2 26b81b8). README 링크·clone 명령 채움
  - README B-07 요약을 실제 조건(상품 합계 짝수 + 쿠폰 할인 홀수)으로. B-07.md 제목(정률 할인 홀수 + 할인 뒤 금액 홀수)은 같은 조건(홀수 + 홀수 = 짝수 합계)이라 고치지 않음
  - 점검(스크립트): 수치 불일치 0, 비밀 0(테스트 계정 비밀번호만), @minishop.test 외 이메일 0, README 상대 링크 12개 모두 있음. 로컬 경로가 든 파일 7개 + trace.zip 26개는 그대로 공개(해시·히스토리 보존)
  - 공개 대상: https://github.com/venop/ai-qa-regression (origin). .codex/, AGENTS.md는 커밋하지 않는다

## 진행 중 (멈춘 지점)
- 작업: 10-2 커밋 승인 대기 → 승인 후 remote add·push(--tags) 승인 대기
- 아직 화면으로 보지 않은 것: TC-SHP-010 (b)(c)·SHP-004·005·007 나머지 화면 문구, CNL-014 4)(9-supplement.md 3-4)
- 3-3 독립 검토는 생략(2026-12-08 준영 결정). 사유: 3-3은 실행과 기록만 한 단계이고, 기준선 2회 실행 결과가 TC 164개 모두 같았으며, 실행한 테스트 코드는 3-2 독립 검토(docs/reviews/3-2.md)와 반영(4b5de34)에서 이미 확인했다. 3-3에서 바뀐 코드는 `regress.mjs --note`(실행 메타 기록용, 판정 로직 아님)뿐이다
- TC를 고칠 때는 tc/README.md "TC를 고치는 방법"을 따른다 (testcases.csv가 원본. 행마다 고치고 `node scripts/check-traceability.mjs`)

## 다음에 할 것 (순서대로)
- 실습 전체 계획·단계별 완료 기준·결정 사항은 docs/plan.md에 있다. 새 세션은 status.md 다음으로 plan.md를 읽는다.
1. 10단계 나머지(plan.md, checklists/05-practice-wrap-up.md): 마지막 독립 검토(README·metrics·CSV 수치 일치), 키트 원본 docs/lessons.md·각 파일에 kit-lessons.md 반영, GitHub 공개(ai-qa-regression, mini-shop) 후 README의 mini-shop 링크 채우기, 포트폴리오 갱신

## 결정된 것 (2026-12-07)
- docs/release/는 이 저장소(ai-qa-regression/docs/release/)로 한다. 빌더는 ../mini-shop 쪽에 릴리즈 노트와 변경 요약을 쓰고, 사용자가 버그 힌트가 없는지 확인한 뒤 이 폴더로 직접 복사한다. QA 세션은 ../mini-shop 쪽 문서를 직접 읽지 않는다.
- ../mini-shop 읽기 예외 규칙은 만들지 않는다.
- settings.json의 npm start*, npm --prefix * 허용은 그대로 둔다 (서버 실행용).
- checklists/01-before-start.md 완료. 남았던 항목(GitHub, 단계 목록, 시간 비교, 대화 연결)은 docs/plan.md "결정 사항"으로 결정됨.
  - GitHub: 지금은 로컬만, 10단계에서 공개
  - 시간 비교: 선별 회귀 vs 전체 회귀 실행 시간 실측. time-log의 "수동 예상(분)" 칸은 쓰지 않음
- 2단계(빌더)는 time-log에 한 줄로 기록한다 (16:12~17:38, 사용자 제공 시각). 보완 v1.1도 한 줄 (18:38~18:47).
- 1단계 시간: 15:44~16:12(28분). 종료는 커밋 시각이 아니라 기획서 확정 시각 기준 (사용자 제공)
- QT-01~QT-06은 추천 답대로 확정, v1.md 9장으로 들어옴. 해당 TC 6개에 반영 완료.
- 3단계 기준선은 v1.1 (plan.md 수정).
- TC-CNL-006(UI로 바꾸고 QT-05 화면 확인 포함), TC-PRD-012(API만) 처리는 그대로 둔다. B-04 입력창 30자 화면 규칙은 TC-PRD-010(UI)이 확인하므로 TC를 추가하지 않는다.
- 검토 "확인 필요" 결정: R1-09는 3-2 시작 시 응답 확인, R3-08은 "상품 가격" 어휘 추가, R4-03은 TC-HIS-007·TC-CNL-012를 P1로, R5-08은 coupon.id를 응답에서 받아 쓴다.

## 결정된 것 (2026-12-08, 3-2)
- TC-PRD-005·013 기대 결과는 그대로 둔다(근거 v1-notes.md "영문 이름이 한글 이름보다 앞"). "빌더 문서와 실제 동작 불일치" 후보 C-01로 기록, B-15가 한글·영문 순서를 정하지 않은 점도 적음. 최종 판정은 3-3
- reports/는 원시 실행 결과용으로 gitignore 유지. 후보 목록은 docs/candidates/v1.md(커밋 대상)
- 실행 결과 CSV는 docs/runs/<단계>-<label>-<시각>.csv로 복사해 커밋한다(tc/README.md "실행 결과 CSV 보관"). 3-2 전체 실행: docs/runs/3-2-full-20261208-115842.csv
- 실행 시간 비교는 TC-ORD-017 포함·제외 시간을 둘 다 기록한다(plan.md 측정 항목 비고)

## 결정된 것 (2026-12-08, 3-2 반영)
- QT-07: 이름순은 한글 먼저(가나다 → ABC), 영문끼리 대소문자 무시. v1-notes.md "영문 이름이 한글 이름보다 앞"은 문서 오류
- C-01 분류: 빌더 문서(v1-notes.md) 내부 모순, 문서 결함 Minor. 버그 리포트는 3-3
- 3-2 실행 해석은 docs/decision-log.md에만 기록하고 docs/runs/ 파일은 고치지 않는다
- 동시성 TC는 실제 송신·응답 시각으로 겹침 판단, 송신 순서를 섞고 의도한 결과 각 1회 이상이어야 Pass. 겹침 로그는 docs/runs/concurrency/에 증거로 보관
- 전체 기준선 실행은 3-3에서 한다(3-2 반영은 고친 테스트만 재확인)
- TC-CPN-002는 API 방식 유지(주문서 응답에 쿠폰 목록·사용 가능 여부 있음)

## 결정된 것 (2026-12-09, 6-2, 준영)
- 최종 선정: AI 제안 + 7개(TC-CNL-003, 스모크 6개). 기존 비율 45.7%가 목표를 넘는 이유는 v2-impact.md 7-3
- QV-01: quote는 쿠폰 오류와 포인트 오류 둘 다 표시(쿠폰 실패 시 쿠폰 할인 0으로 한도), canOrder false. 주문 API는 B-08대로 쿠폰 오류만
- 함께 쓴 주문의 동시 취소 TC: 이번에 만들지 않음(CNL-007·008·015로 일부 대신, 한계 기록)
- B-01 닫음. .codex/, AGENTS.md는 이번 실습에서 커밋하지 않음

## 결정 대기 (사용자 판단 필요)
- 없음

## 알려진 문제·주의
- 환경: Windows 11, Git Bash·PowerShell. ../mini-shop은 빌더가 v1.1을 구현함. QA는 서버 실행만 한다.
- ../mini-shop, ../mini-shop-secret은 채점 단계 전까지 읽지 않는다(CLAUDE.md, settings.json deny).
- Bash·PowerShell deny는 명령 패턴 매칭이라 완전한 차단이 아니다(예: cd 후 상대 경로로 cat). 규칙 자체를 지키는 것이 우선이다.
- settings.json의 새 권한 규칙은 세션을 다시 시작해야 적용될 수 있다.
- scripts/preflight-android.ps1은 모바일 실습용이라 이 실습에서는 쓰지 않는다.
- mini-shop 데이터는 메모리에 있어 서버를 다시 시작하면 초기화된다 (v1-run.md 1장).
- v1.1에서도 확인할 수 없는 것: 이름순 대소문자 무시·같은 이름 등록순, 정책 변경 후 지난 주문 금액 유지 (tc/traceability.md 8장)
- 미해결 관찰(OBS): 없음
- 3-2 전체 실행 원시 결과(reports/3-2/full-20261208-115842)는 gitignore라 커밋되지 않는다. TC별 결과는 docs/runs/3-2-full-20261208-115842.csv(SHA-256 원본과 같음)
- python은 이 PC에 없다(Windows 스토어 스텁). 스크립트는 node로 쓴다
