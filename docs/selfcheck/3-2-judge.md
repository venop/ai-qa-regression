# 판정 로직 자가 검증 (3-2)

- 실행: 2026-12-08T06:23:00.836Z / `node scripts/selfcheck-judge.mjs`
- 대상: scripts/judge.mjs (parseCount, parseRounds, tcOfTitle, attemptVerdict, checkIntent, recomputeOverlap, setupTag, judgeTc, parseCsv, loadTcs, judgeRun)
- 3-2 반영(검토 R5-01·R5-02·R3-05)으로 CSV 파서, 실제 tc/testcases.csv 개수, 실행 단위 judgeRun, 동시성 겹침 재계산·결과 종류 확인을 추가했다
- Playwright 실행 원본: reports/selfcheck/judge-20261208-062253 (gitignore. 종료 코드 normal=1, interrupt=1)
- 결과: 140건 중 일치 140, 불일치 0

| # | 구분 | 입력 | 기대 | 실제 | 일치 |
|---|---|---|---|---|---|
| 1 | parseCount | "0" | 0 | 0 | O |
| 2 | parseCount | "20" | 20 | 20 | O |
| 3 | parseCount | "100000" | 100000 | 100000 | O |
| 4 | parseCount | " 20 " | 20 | 20 | O |
| 5 | parseCount | "1,000" | 1000 | 1000 | O |
| 6 | parseCount | "12,345,678" | 12345678 | 12345678 | O |
| 7 | parseCount | "-1" | NaN(판정 불가) | NaN(판정 불가) | O |
| 8 | parseCount | "-0" | NaN(판정 불가) | NaN(판정 불가) | O |
| 9 | parseCount | "1.5" | NaN(판정 불가) | NaN(판정 불가) | O |
| 10 | parseCount | "20.0" | NaN(판정 불가) | NaN(판정 불가) | O |
| 11 | parseCount | "" | NaN(판정 불가) | NaN(판정 불가) | O |
| 12 | parseCount | "   " | NaN(판정 불가) | NaN(판정 불가) | O |
| 13 | parseCount | "1,00" | NaN(판정 불가) | NaN(판정 불가) | O |
| 14 | parseCount | ",100" | NaN(판정 불가) | NaN(판정 불가) | O |
| 15 | parseCount | "20원" | NaN(판정 불가) | NaN(판정 불가) | O |
| 16 | parseCount | "₩20" | NaN(판정 불가) | NaN(판정 불가) | O |
| 17 | parseCount | "$20" | NaN(판정 불가) | NaN(판정 불가) | O |
| 18 | parseCount | "20%" | NaN(판정 불가) | NaN(판정 불가) | O |
| 19 | parseCount | "9007199254740993" | NaN(판정 불가) | NaN(판정 불가) | O |
| 20 | parseCount | "1e3" | NaN(판정 불가) | NaN(판정 불가) | O |
| 21 | parseCount | "0x10" | NaN(판정 불가) | NaN(판정 불가) | O |
| 22 | parseCount | null | NaN(판정 불가) | NaN(판정 불가) | O |
| 23 | parseCount | undefined | NaN(판정 불가) | NaN(판정 불가) | O |
| 24 | parseCount | 0 | 0 | 0 | O |
| 25 | parseCount | -1 | NaN(판정 불가) | NaN(판정 불가) | O |
| 26 | parseCount | 2.5 | NaN(판정 불가) | NaN(판정 불가) | O |
| 27 | parseRounds | 겹친 회차 20/20 (필요 20) | {"ok":20,"tries":20,"need":20} | {"ok":20,"tries":20,"need":20} | O |
| 28 | parseRounds | 겹친 회차 0/0 (필요 0) | {"ok":0,"tries":0,"need":0} | {"ok":0,"tries":0,"need":0} | O |
| 29 | parseRounds | 겹친 회차 1,000/1,200 (필요 1,000) | {"ok":1000,"tries":1200,"need":1000} | {"ok":1000,"tries":1200,"need":1000} | O |
| 30 | parseRounds | 겹친 회차 -1/20 (필요 20) | null | null | O |
| 31 | parseRounds | 겹친 회차 19.5/20 (필요 20) | null | null | O |
| 32 | parseRounds | 겹친 회차 /20 (필요 20) | null | null | O |
| 33 | parseRounds | (빈 값) | null | null | O |
| 34 | parseRounds | 겹친 회차 20회/20 (필요 20) | null | null | O |
| 35 | tcOfTitle | TC-ORD-001 주문 | TC-ORD-001 | TC-ORD-001 | O |
| 36 | tcOfTitle | TC-ORD-0011 (자리수 초과) | null | null | O |
| 37 | tcOfTitle | xTC-ORD-001 (앞에 글자) | null | null | O |
| 38 | attemptVerdict | passed | Pass | Pass | O |
| 39 | attemptVerdict | failed | Fail | Fail | O |
| 40 | attemptVerdict | timedOut | Blocked | Blocked | O |
| 41 | attemptVerdict | interrupted | Blocked | Blocked | O |
| 42 | attemptVerdict | skipped | Not Run | Not Run | O |
| 43 | attemptVerdict | (빈 값) | Blocked | Blocked | O |
| 44 | attemptVerdict | unknown | Blocked | Blocked | O |
| 45 | judgeTc(합성) | 기능 TC 통과 | Pass | Pass | O |
| 46 | judgeTc(합성) | 기능 TC 실패 | Fail | Fail | O |
| 47 | judgeTc(합성) | 테스트 타임아웃(R3) | Blocked | Blocked | O |
| 48 | judgeTc(합성) | 실행 중단 interrupted(R3) | Blocked | Blocked | O |
| 49 | judgeTc(합성) | 결과 항목 없음(시작 못 함) | Blocked | Blocked | O |
| 50 | judgeTc(합성) | 테스트 자체가 없음 | Blocked | Blocked | O |
| 51 | judgeTc(합성) | 같은 TC 테스트 2개 | Blocked | Blocked | O |
| 52 | judgeTc(합성) | skip 표시 없이 skipped(중단 추정) | Blocked | Blocked | O |
| 53 | judgeTc(합성) | skip 표시 있는 skipped | Not Run | Not Run | O |
| 54 | judgeTc(합성) | 첫 시도 실패 → 재실행 통과(R5) | Fail | Fail | O |
| 55 | judgeTc(합성) | 첫 시도 타임아웃 → 재실행 통과 | Blocked | Blocked | O |
| 56 | judgeTc(합성) | 실패와 타임아웃 섞임(R2) | Fail | Fail | O |
| 57 | judgeTc(합성) | 통과 + blocked 표시(R4) | Blocked | Blocked | O |
| 58 | judgeTc(합성) | test.fail + 본문 실패 | Fail | Fail | O |
| 59 | judgeTc(합성) | test.fail + 본문 통과 | Blocked | Blocked | O |
| 60 | judgeTc(합성) | 수동 TC | Not Run | Not Run | O |
| 61 | judgeTc(합성) | 동시성: 시범 2 + 20/20, 두 결과 각 10회 | Pass | Pass | O |
| 62 | judgeTc(합성) | 동시성: 20/25, 로그 25회 중 20 겹침 | Pass | Pass | O |
| 63 | judgeTc(합성) | 동시성: 20/20인데 결과가 "일반 성공"뿐(R3-02) | Blocked | Blocked | O |
| 64 | judgeTc(합성) | 동시성: 한 결과는 1회만(경계) | Pass | Pass | O |
| 65 | judgeTc(합성) | 동시성: 의도에 없는 결과 "기타" | Blocked | Blocked | O |
| 66 | judgeTc(합성) | 동시성: 결과 빈 값 | Blocked | Blocked | O |
| 67 | judgeTc(합성) | 동시성: 겹침 기록 true인데 시각으로는 안 겹침 | Blocked | Blocked | O |
| 68 | judgeTc(합성) | 동시성: 겹침 경계 lastSent = firstResp(안 겹침) | Blocked | Blocked | O |
| 69 | judgeTc(합성) | 동시성: 요청 시각 빈 값 | Blocked | Blocked | O |
| 70 | judgeTc(합성) | 동시성: 요청 시각 음수 | Blocked | Blocked | O |
| 71 | judgeTc(합성) | 동시성: phase 없는 이전 형식 로그 | Blocked | Blocked | O |
| 72 | judgeTc(합성) | 동시성: 시범 회차는 본 회차 수에 넣지 않음 | Blocked | Blocked | O |
| 73 | judgeTc(합성) | 동시성: 필요 회차 19(기준 20 미만) | Blocked | Blocked | O |
| 74 | judgeTc(합성) | 동시성: 의도 결과 정의가 없는 TC | Blocked | Blocked | O |
| 75 | judgeTc(합성) | 동시성: 기록 20/20인데 로그 겹침 19 | Blocked | Blocked | O |
| 76 | judgeTc(합성) | 동시성: 기록 회차 수와 로그 회차 수 다름 | Blocked | Blocked | O |
| 77 | judgeTc(합성) | 동시성: 19/40 (필요 20) | Blocked | Blocked | O |
| 78 | judgeTc(합성) | 동시성: 0/0 (필요 0) | Blocked | Blocked | O |
| 79 | judgeTc(합성) | 동시성: 음수 -1/20 | Blocked | Blocked | O |
| 80 | judgeTc(합성) | 동시성: 소수 20.5/21 | Blocked | Blocked | O |
| 81 | judgeTc(합성) | 동시성: 회차 기록 빈 값 | Blocked | Blocked | O |
| 82 | judgeTc(합성) | 동시성: 회차 기록 없음 | Blocked | Blocked | O |
| 83 | judgeTc(합성) | 동시성: 큰 수·쉼표 1,000/1,000 | Pass | Pass | O |
| 84 | judgeTc(합성) | 동시성: 기호 포함 20회/20 | Blocked | Blocked | O |
| 85 | judgeTc(합성) | 연타: 클릭 5번 로그 | Pass | Pass | O |
| 86 | judgeTc(합성) | 연타: 클릭 4번 로그 | Blocked | Blocked | O |
| 87 | judgeTc(합성) | 동시성: 로그 없음 | Blocked | Blocked | O |
| 88 | judgeTc(합성) | 동시성 TC 실패는 로그와 무관하게 Fail | Fail | Fail | O |
| 89 | judgeTc(합성) | ORD-017: 완료 로그 있음 | Pass | Pass | O |
| 90 | judgeTc(합성) | ORD-017: 시범 로그만 있음 | Blocked | Blocked | O |
| 91 | judgeTc(합성) | ORD-017: 번호 빈 값 | Blocked | Blocked | O |
| 92 | recomputeOverlap | 두 요청 겹침 | true | true | O |
| 93 | recomputeOverlap | 떨어짐 | false | false | O |
| 94 | recomputeOverlap | 경계 같음 | false | false | O |
| 95 | recomputeOverlap | 요청 1개 | null | null | O |
| 96 | recomputeOverlap | results 없음 | null | null | O |
| 97 | recomputeOverlap | 문자열 시각 | null | null | O |
| 98 | recomputeOverlap | 0 시각(경계) | true | true | O |
| 99 | recomputeOverlap | 큰 수 | true | true | O |
| 100 | setupTag | Error: /test/reset | [테스트 API 호출 실패]  | [테스트 API 호출 실패]  | O |
| 101 | setupTag | apiRequestContext.fetch: connect ECONNREFUSED 127.0.0.1:3000 | [서버 연결 실패]  | [서버 연결 실패]  | O |
| 102 | setupTag | Error: expect(received).toBe(expected) | (없음) | (없음) | O |
| 103 | setupTag | (빈 값) | (없음) | (없음) | O |
| 104 | parseCsv | 기본 LF | [{"ID":"A","유형":"기능"},{"ID":"B","유형":"동시성"}] | [{"ID":"A","유형":"기능"},{"ID":"B","유형":"동시성"}] | O |
| 105 | parseCsv | CRLF | [{"ID":"A","유형":"기능"},{"ID":"B","유형":"동시성"}] | [{"ID":"A","유형":"기능"},{"ID":"B","유형":"동시성"}] | O |
| 106 | parseCsv | BOM | [{"ID":"A","유형":"동시성"}] | [{"ID":"A","유형":"동시성"}] | O |
| 107 | parseCsv | 따옴표 안 쉼표 | [{"ID":"A","제목":"가, 나","유형":"동시성"}] | [{"ID":"A","제목":"가, 나","유형":"동시성"}] | O |
| 108 | parseCsv | 따옴표 안 줄바꿈 | [{"ID":"A","제목":"첫 줄\n둘째 줄","유형":"동시성"}] | [{"ID":"A","제목":"첫 줄\n둘째 줄","유형":"동시성"}] | O |
| 109 | parseCsv | 따옴표 안 CRLF 줄바꿈 | [{"ID":"A","제목":"첫 줄\r\n둘째 줄","유형":"동시성"}] | [{"ID":"A","제목":"첫 줄\r\n둘째 줄","유형":"동시성"}] | O |
| 110 | parseCsv | 이스케이프 "" | [{"ID":"A","제목":"\"겹침\" 확인","유형":"동시성"}] | [{"ID":"A","제목":"\"겹침\" 확인","유형":"동시성"}] | O |
| 111 | parseCsv | 마지막 줄바꿈 없음 | [{"ID":"A","유형":"동시성"}] | [{"ID":"A","유형":"동시성"}] | O |
| 112 | parseCsv | 마지막 빈 줄 여러 개 | [{"ID":"A","유형":"동시성"}] | [{"ID":"A","유형":"동시성"}] | O |
| 113 | parseCsv | 빈 칸 | [{"ID":"A","제목":"","유형":"동시성"}] | [{"ID":"A","제목":"","유형":"동시성"}] | O |
| 114 | parseCsv | 칸 부족(뒤 칸 빈 값) | [{"ID":"A","제목":"가","유형":""}] | [{"ID":"A","제목":"가","유형":""}] | O |
| 115 | tc/testcases.csv | TC 수 | 164 | 164 | O |
| 116 | tc/testcases.csv | ID 중복 | 0 | 0 | O |
| 117 | tc/testcases.csv | ID 형식 TC-XXX-000 | 164 | 164 | O |
| 118 | tc/testcases.csv | 유형별 개수 | {"기능":56,"예외":32,"경계값":58,"시간":10,"동시성":8} | {"기능":56,"예외":32,"경계값":58,"시간":10,"동시성":8} | O |
| 119 | tc/testcases.csv | 실행 방식별 개수 | {"UI":59,"API":104,"수동":1} | {"UI":59,"API":104,"수동":1} | O |
| 120 | tc/testcases.csv | 동시성 TC 목록 | ["TC-CNL-007","TC-CNL-008","TC-ORD-009","TC-ORD-010","TC-ORD-011","TC-ORD-019","TC-ORD-020","TC-ORD-022"] | ["TC-CNL-007","TC-CNL-008","TC-ORD-009","TC-ORD-010","TC-ORD-011","TC-ORD-019","TC-ORD-020","TC-ORD-022"] | O |
| 121 | tc/testcases.csv | 수동 TC 목록 | ["TC-TST-004"] | ["TC-TST-004"] | O |
| 122 | INTENT_OUTCOMES | 정의된 TC가 모두 CSV의 동시성 TC | true | true | O |
| 123 | INTENT_OUTCOMES | 회차형 동시성 TC 6개 + 연타 2개 = 동시성 8개 | 8 | 8 | O |
| 124 | judgeRun | selected에 CSV에 없는 ID | {"TC-PRD-001":"Pass","TC-ZZZ-999":"Blocked"} | {"TC-PRD-001":"Pass","TC-ZZZ-999":"Blocked"} | O |
| 125 | judgeRun | report.errors(webServer 기동 실패), 결과 없는 TC | {"TC-PRD-001":"Pass","TC-PRD-002":"Blocked"} | {"TC-PRD-001":"Pass","TC-PRD-002":"Blocked"} | O |
| 126 | judgeRun | results.json 없음(강제 종료) | {"TC-PRD-001":"Blocked","TC-TST-004":"Not Run"} | {"TC-PRD-001":"Blocked","TC-TST-004":"Not Run"} | O |
| 127 | judgeRun | 같은 TC ID가 두 파일에 | {"TC-PRD-001":"Blocked"} | {"TC-PRD-001":"Blocked"} | O |
| 128 | judgeRun | selected.txt가 BOM·CRLF | {"TC-PRD-001":"Pass","TC-PRD-002":"Fail"} | {"TC-PRD-001":"Pass","TC-PRD-002":"Fail"} | O |
| 129 | judgeRun | 실행 범위 대조(R6-02) | {"expected":2,"ran":2,"notRun":["TC-PRD-002"],"extra":["TC-PRD-003"]} | {"expected":2,"ran":2,"notRun":["TC-PRD-002"],"extra":["TC-PRD-003"]} | O |
| 130 | Playwright 실행 | SC-PASS [passed] | Pass | Pass | O |
| 131 | Playwright 실행 | SC-FAIL [failed] | Fail | Fail | O |
| 132 | Playwright 실행 | SC-TIMEOUT [timedOut] | Blocked | Blocked | O |
| 133 | Playwright 실행 | SC-BLOCKED [passed] | Blocked | Blocked | O |
| 134 | Playwright 실행 | SC-ROUNDS-SHORT [passed] | Blocked | Blocked | O |
| 135 | Playwright 실행 | SC-KNOWNFAIL [failed] | Fail | Fail | O |
| 136 | Playwright 실행 | SC-KNOWNFAIL-PASSES [passed] | Blocked | Blocked | O |
| 137 | Playwright 실행 | SC-SKIP [skipped] | Not Run | Not Run | O |
| 138 | Playwright 실행 | SC-FLAKY [failed→passed] | Fail | Fail | O |
| 139 | Playwright 실행 | SC-INT-1 [skipped] | Blocked | Blocked | O |
| 140 | Playwright 실행 | SC-INT-2 [results 없음] | Blocked | Blocked | O |
