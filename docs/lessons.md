# 실습별 교훈 (누적)

실습이 끝날 때마다 여기에 추가하고, 키트의 어느 파일에 반영했는지 적는다.
반영 위치가 비어 있는 교훈은 다음 실습 시작 전에 처리한다.

## 실습 1 — Sauce Demo (Playwright)

| 있었던 일 | 교훈 | 키트 반영 위치 |
|---|---|---|
| README의 "결정 13, 확인 11" 표현이 문서마다 달라 오해를 부름 | 수치는 한 파일에서만 정의하고 다른 문서는 그 값을 인용 | `docs/metrics.md`, CLAUDE.md "수치" |
| 독립 검토 없이 진행 | 첫 단계부터 독립 검토를 넣는다 | `checklists/04-independent-review.md` |
| 소요 시간을 기록하지 않음 | 단계별 시간 기록 | `docs/time-log.csv` |

## 실습 2 — 미니 게임 (가챠·강화·재화)

| 있었던 일 | 교훈 | 키트 반영 위치 |
|---|---|---|
| 동시 요청 TC가 한 가지 순서로만 실행됐는데 Pass로 기록됨. 순서를 나눠 다시 돌려 판매 금액 계산 버그를 찾음 | Pass 전에 "TC의 의도가 실제로 실행됐는가"를 확인 (순서·동시성·조건 조합) | CLAUDE.md "결과 판정", `checklists/03-before-batch-run.md` 3번 |
| 확인 창 때문에 시간이 많이 들어 auto 모드로 전환 | 처음부터 auto 모드 + ask/deny 규칙 + 커밋 전 멈춤 | `checklists/01-before-start.md`, CLAUDE.md "진행 방식" |
| 정답지(심은 버그 목록)를 deny 규칙으로 봉인, 해제 전 후보 목록 전체 검토 | 정답이 있는 실습은 봉인과 해제 전 검토를 기본 절차로 | `checklists/01-before-start.md` |
| 단계별 독립 검토가 효과적이었음 | 유지 | `checklists/04-independent-review.md` |

## 실습 3 — 모바일 (Maestro, My Demo App)

| 있었던 일 | 교훈 | 키트 반영 위치 |
|---|---|---|
| 끝나지 않은 실행(INCOMPLETE)이 Pass로 기록됨 (실습 2와 같은 종류) | 끝나지 않은 실행은 Blocked. 판정 로직은 본 실행 전 자가 검증 | `docs/test-result-definitions.md` R3, `checklists/03-before-batch-run.md` 1번 |
| 판정 함수가 마이너스 부호를 지움 | 경계값·특수 값으로 판정 로직 검증 | `checklists/03-before-batch-run.md` 1번 |
| sed 일괄 치환으로 REQ 번호가 깨짐 | 일괄 치환 금지, 번호 변경은 전후 목록 비교 | CLAUDE.md "파일 수정" |
| 같은 증거 이미지를 다른 주장에 재사용 | 증거 1개 = 주장 1개, SHA-256 중복 확인 | CLAUDE.md "증거" |
| OBS-01 측정 60회가 실패 조건을 만들지 못해 무효 | 대량 실행 전 시범 실행으로 조건 재현 확인 | `checklists/03-before-batch-run.md` 2번 |
| 에뮬레이터 장시간 구동·게임 메모리 점유로 실행 지연·중단 | 세션 시작 루틴, 사전 점검 | `checklists/02-session-start.md`, `scripts/preflight-android.ps1` |
| 승인 화면 스크린샷 왕복, 폴더·경로를 시작 후에 확인 | 시작 전 체크리스트, 실습 폴더를 Claude 대화에 연결 | `checklists/01-before-start.md` |
| 같은 세션에서 독립 검토를 해 버림, 검토 결과 전달 방법 없음 | 새 터미널 + 결과 파일 위치 고정 | `checklists/04-independent-review.md` |
| TC-CHK-001 판정이 세 번 바뀜 | 판정 변경은 조항 근거 + 기록 | `docs/decision-log.md` |
| 크레딧 소진, 며칠에 걸친 재개 | 인수인계 파일, 반복 실행은 스크립트 | `docs/status.md` |
| init 변경 후 P1 재실행을 못 함 | 공통 흐름 변경 시 재확인 실행 | `docs/test-result-definitions.md` R7 |

## 세 실습 공통

| 있었던 일 | 교훈 | 키트 반영 위치 |
|---|---|---|
| 시간 단축이 목적이었는데 측정하지 않음 | 비교할 작업을 시작 전에 정함 | `checklists/01-before-start.md`, `docs/time-log.csv` |
| 검토자가 모두 AI 세션 | 가능하면 사람 검토 1회 | `checklists/05-practice-wrap-up.md` |
| README 구조가 실습마다 달라 포트폴리오로 옮길 때마다 다시 읽음 | README 템플릿 고정 | `templates/README.template.md` |
| 같은 교훈을 다음 실습에서 반복 (실습 2 → 3의 "실행되지 않은 Pass") | 실습 종료 시 이 파일에 추가하고 키트에 반영 | `checklists/05-practice-wrap-up.md` |
| 포트폴리오(원본 문서·노션·PDF)와 이력서·자기소개서를 매번 손으로 맞춤 | 갱신 순서 고정, 수치는 metrics.md 기준 | `checklists/05-practice-wrap-up.md` |
