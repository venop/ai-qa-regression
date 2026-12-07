# 진행 상태 (인수인계)

새 세션은 이 파일만 읽고 이어서 시작한다. 단계가 끝날 때마다 Claude Code가 갱신한다.

- 마지막 갱신: 2026-12-07 17:45
- 현재 단계: 1단계(v1 기획서와 실행 안내) 커밋 대기 → 다음은 3-1 TC 작성
- 마지막 커밋: c439e76 0단계: 실습 4 QA 저장소 준비

## 끝난 것
- 0단계 준비 (2026-12-07 15:31~15:41, 커밋 c439e76)
  - CLAUDE.md.template → CLAUDE.md 작성 (대상 mini-shop, 도구 Playwright, 접근 금지 규칙 3개 추가)
  - .claude/settings.json을 이 실습에 맞게 수정 (mini-shop 소스·mini-shop-secret 읽기 차단, Maestro·adb 규칙 제거, npm·npx playwright 허용, 한국어 hook 유지)
  - git init -b main, .gitignore, .gitattributes(ai-qa-mobile과 동일) 작성
  - 시작 키트 설명 README.md → docs/kit-README.md 이동, 루트 README.md는 templates/README.template.md 복사 후 제목만 채움
  - docs/time-log.csv 예시 행 삭제, 0단계 시작·종료 시각 기록
- 1단계 v1 기획 (2026-12-07 15:44~16:12, Claude 대화에서 진행, 커밋 대기)
  - docs/spec/v1.md: v1 기획서. 7장 확인 질문 Q-01~Q-06, 8장 빌더 질문 결정 B-01~B-15 포함 (모두 확정)
  - docs/plan.md: 실습 전체 계획·단계별 완료 기준·결정 사항
- 2단계 v1 빌드 (빌더 세션, 16:12~17:38). QA 쪽에 들어온 문서:
  - docs/release/v1-run.md: 실행 안내 (포트 3000, TEST_MODE=1, 계정 3개, 상품 20개 표, 화면 주소, /test/* 형식, 서비스 API)
  - docs/release/v1-notes.md: 기획서에 없어 빌더가 정한 세부 사항 (기획서와 다르게 구현한 곳: 없음)

## 진행 중 (멈춘 지점)
- 작업: 1단계 커밋 승인 대기 ("1단계: v1 기획서와 실행 안내")
- 커밋 대상: docs/spec/v1.md, docs/release/v1-run.md, docs/release/v1-notes.md, docs/plan.md, docs/status.md, docs/time-log.csv
- 결과 파일 위치: 없음 (문서만)

## 다음에 할 것 (순서대로)
- 실습 전체 계획·단계별 완료 기준·결정 사항은 docs/plan.md에 있다. 새 세션은 status.md 다음으로 plan.md를 읽는다.
1. 1단계 커밋 (승인 후)
2. 3-1 TC 작성: tc/testcases.csv, tc/traceability.md. 근거는 v1.md·v1-run.md·v1-notes.md만. time-log에 시작·종료 기록
3. 이후 3단계 나머지(Playwright API·UI 자동화, v1 전체 회귀)는 docs/plan.md 순서를 따른다 (각 단계: 커밋 → 독립 검토 → 반영).

## 결정된 것 (2026-12-07)
- docs/release/는 이 저장소(ai-qa-regression/docs/release/)로 한다. 빌더는 ../mini-shop 쪽에 릴리즈 노트와 변경 요약을 쓰고, 사용자가 버그 힌트가 없는지 확인한 뒤 이 폴더로 직접 복사한다. QA 세션은 ../mini-shop 쪽 문서를 직접 읽지 않는다.
- ../mini-shop 읽기 예외 규칙은 만들지 않는다.
- settings.json의 npm start*, npm --prefix * 허용은 그대로 둔다 (서버 실행용).
- checklists/01-before-start.md 완료. 남았던 항목(GitHub, 단계 목록, 시간 비교, 대화 연결)은 docs/plan.md "결정 사항"으로 결정됨.
  - GitHub: 지금은 로컬만, 10단계에서 공개
  - 시간 비교: 선별 회귀 vs 전체 회귀 실행 시간 실측. time-log의 "수동 예상(분)" 칸은 쓰지 않음
- 2단계(빌더)는 time-log에 한 줄로 기록한다 (16:12~17:38, 사용자 제공 시각).

- 1단계 시간: 15:44~16:12(28분). 종료는 커밋 시각이 아니라 기획서 확정 시각 기준 (사용자 제공)

## 결정 대기 (사용자 판단 필요)
- 없음

## 알려진 문제·주의
- 환경: Windows 11, Git Bash·PowerShell. ../mini-shop은 빌더가 v1을 구현함. QA는 서버 실행만 한다.
- ../mini-shop, ../mini-shop-secret은 채점 단계 전까지 읽지 않는다(CLAUDE.md, settings.json deny).
- Bash·PowerShell deny는 명령 패턴 매칭이라 완전한 차단이 아니다(예: cd 후 상대 경로로 cat). 규칙 자체를 지키는 것이 우선이다.
- settings.json의 새 권한 규칙은 세션을 다시 시작해야 적용될 수 있다.
- scripts/preflight-android.ps1은 모바일 실습용이라 이 실습에서는 쓰지 않는다.
- mini-shop 데이터는 메모리에 있어 서버를 다시 시작하면 초기화된다 (v1-run.md 1장).
- 미해결 관찰(OBS): 없음
