# 판정 로직 자가 검증 (3-2)

- 실행: 2026-12-08T02:53:21.713Z / `node scripts/selfcheck-judge.mjs`
- 대상: scripts/judge.mjs (parseCount, parseRounds, tcOfTitle, attemptVerdict, checkIntent, judgeTc)
- Playwright 실행 원본: reports/selfcheck/judge-20261208-025314 (gitignore. 종료 코드 normal=1, interrupt=1)
- 결과: 90건 중 일치 90, 불일치 0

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
| 61 | judgeTc(합성) | 동시성: 20/20, 로그 20회 겹침 | Pass | Pass | O |
| 62 | judgeTc(합성) | 동시성: 20/25, 로그 25회 중 20 겹침 | Pass | Pass | O |
| 63 | judgeTc(합성) | 동시성: 기록 20/20인데 로그 겹침 19 | Blocked | Blocked | O |
| 64 | judgeTc(합성) | 동시성: 기록 회차 수와 로그 회차 수 다름 | Blocked | Blocked | O |
| 65 | judgeTc(합성) | 동시성: 19/40 (필요 20) | Blocked | Blocked | O |
| 66 | judgeTc(합성) | 동시성: 0/0 (필요 0) | Blocked | Blocked | O |
| 67 | judgeTc(합성) | 동시성: 음수 -1/20 | Blocked | Blocked | O |
| 68 | judgeTc(합성) | 동시성: 소수 20.5/21 | Blocked | Blocked | O |
| 69 | judgeTc(합성) | 동시성: 회차 기록 빈 값 | Blocked | Blocked | O |
| 70 | judgeTc(합성) | 동시성: 회차 기록 없음 | Blocked | Blocked | O |
| 71 | judgeTc(합성) | 동시성: 큰 수·쉼표 1,000/1,000 | Pass | Pass | O |
| 72 | judgeTc(합성) | 동시성: 기호 포함 20회/20 | Blocked | Blocked | O |
| 73 | judgeTc(합성) | 연타: 클릭 5번 로그 | Pass | Pass | O |
| 74 | judgeTc(합성) | 연타: 클릭 4번 로그 | Blocked | Blocked | O |
| 75 | judgeTc(합성) | 동시성: 로그 없음 | Blocked | Blocked | O |
| 76 | judgeTc(합성) | 동시성 TC 실패는 로그와 무관하게 Fail | Fail | Fail | O |
| 77 | judgeTc(합성) | ORD-017: 완료 로그 있음 | Pass | Pass | O |
| 78 | judgeTc(합성) | ORD-017: 시범 로그만 있음 | Blocked | Blocked | O |
| 79 | judgeTc(합성) | ORD-017: 번호 빈 값 | Blocked | Blocked | O |
| 80 | Playwright 실행 | SC-PASS [passed] | Pass | Pass | O |
| 81 | Playwright 실행 | SC-FAIL [failed] | Fail | Fail | O |
| 82 | Playwright 실행 | SC-TIMEOUT [timedOut] | Blocked | Blocked | O |
| 83 | Playwright 실행 | SC-BLOCKED [passed] | Blocked | Blocked | O |
| 84 | Playwright 실행 | SC-ROUNDS-SHORT [passed] | Blocked | Blocked | O |
| 85 | Playwright 실행 | SC-KNOWNFAIL [failed] | Fail | Fail | O |
| 86 | Playwright 실행 | SC-KNOWNFAIL-PASSES [passed] | Blocked | Blocked | O |
| 87 | Playwright 실행 | SC-SKIP [skipped] | Not Run | Not Run | O |
| 88 | Playwright 실행 | SC-FLAKY [failed→passed] | Fail | Fail | O |
| 89 | Playwright 실행 | SC-INT-1 [skipped] | Blocked | Blocked | O |
| 90 | Playwright 실행 | SC-INT-2 [results 없음] | Blocked | Blocked | O |
