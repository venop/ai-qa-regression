# AI 활용 QA 실습 시작 키트

실습 1~3을 하면서 시간을 잃었던 지점을 처음부터 막기 위한 키트다.
새 실습 폴더를 만들 때 이 폴더 내용을 통째로 복사해서 시작한다.

## 이 키트가 막으려는 것 (실습 1~3에서 실제로 있었던 일)

| # | 있었던 일 | 키트에서 막는 방법 |
|---|---|---|
| 1 | 규칙을 사고가 난 뒤에 만듦 (sed 일괄 치환으로 번호 깨짐, 증거 이미지 재사용, INCOMPLETE가 Pass로 기록, 판정 함수가 마이너스 부호 제거) | `CLAUDE.md.template`에 규칙을 처음부터 넣음. 판정 로직은 본 실행 전에 자가 검증 (`checklists/03-before-batch-run.md`) |
| 2 | 측정 설계가 실패 조건을 만들지 못해 60회가 무효 | 반복 측정 전 시범 실행 1~2회로 조건 재현부터 확인 (`checklists/03-before-batch-run.md`) |
| 3 | 에뮬레이터 장시간 구동·게임 메모리 점유로 실행이 끊기거나 길어짐 | 세션 시작 루틴 + 사전 점검 스크립트 (`checklists/02-session-start.md`, `scripts/preflight-android.ps1`) |
| 4 | 승인 화면 스크린샷 왕복이 많았고, 폴더·경로·검토 결과 전달 방법을 시작 후에 정함 | 시작 전 준비 체크리스트, auto 모드 + 커밋 직전에만 멈춤, 검토 결과 파일 위치 고정 (`checklists/01-before-start.md`, `checklists/04-independent-review.md`) |
| 5 | 판정이 Blocked → Pass → Blocked로 세 번 바뀜 | 판정 변경은 결과 정의의 조항을 대야만 가능, 기록 남김 (`docs/decision-log.md`) |
| 6 | 크레딧 소진, 며칠에 걸쳐 이어 할 때마다 상태 파악에 시간 | 단계마다 인수인계 파일 갱신, 반복 실행은 스크립트로 (`docs/status.md`) |
| 7 | 시간 단축이 목적이었는데 시간을 재지 않음 | 단계별 시간 기록표 (`docs/time-log.csv`) |

실습 1·2를 포함한 전체 교훈과 반영 위치는 `docs/lessons.md`에 있다.
특히 실습 2의 "실행되지 않은 Pass"가 실습 3에서 다시 나왔다. 교훈을 키트에 반영하는 단계(`checklists/05-practice-wrap-up.md`)가 그래서 필요하다.

## 폴더 구성

```
README.md                         이 파일
CLAUDE.md.template                새 실습의 CLAUDE.md 초안 (복사 후 이름 변경)
docs/
  test-result-definitions.md      결과 판정 정의 (실습 3 최종본 기준)
  decision-log.md                 판정 변경 기록 양식
  status.md                       인수인계 파일 양식
  time-log.csv                    단계별 시간 기록표
  metrics.md                      수치 기준 (README·포트폴리오·이력서가 인용)
  lessons.md                      실습 1~3 교훈과 키트 반영 위치 (누적)
templates/
  README.template.md              실습 README 구조
checklists/
  01-before-start.md              실습 시작 전 (한 번)
  02-session-start.md             작업 세션 시작할 때마다
  03-before-batch-run.md          반복·대량 실행 전마다
  04-independent-review.md        단계별 독립 검토 절차와 프롬프트
  05-practice-wrap-up.md          실습 마무리, 교훈 넘기기, 외부 문서 갱신 순서
scripts/
  preflight-android.ps1           모바일 실습용 사전 점검 (Windows PowerShell)
```

## 사용 순서

1. 새 실습 폴더를 만들고 이 키트의 내용을 복사한다.
2. `CLAUDE.md.template` → `CLAUDE.md`로 이름을 바꾸고 `<...>` 부분을 채운다.
3. `.claude/` 폴더는 `ai-qa-mobile`의 것을 복사한다 (한국어 hook, 권한 규칙 재사용).
   deny에 `sed -i` 일괄 치환이 없으면 추가하도록 Claude Code에 요청한다.
4. `checklists/01-before-start.md`를 끝까지 체크한다.
5. 작업하는 날마다 `02-session-start.md`부터 시작한다.
6. 실습이 끝나면 `05-practice-wrap-up.md`로 마무리하고, 교훈을 이 키트에 반영한다.

키트 자체는 별도 폴더(`C:\Users\kjo19\ai-qa-starter-kit`)에 원본으로 두고, 실습 폴더에는 복사본을 쓴다. 교훈은 원본의 `docs/lessons.md`에 쌓는다.
