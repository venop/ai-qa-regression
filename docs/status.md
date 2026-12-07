# 진행 상태 (인수인계)

새 세션은 이 파일만 읽고 이어서 시작한다. 단계가 끝날 때마다 Claude Code가 갱신한다.

- 마지막 갱신: 2026-12-07 18:14
- 현재 단계: 3-1 TC 작성 커밋 완료 → 3-1 독립 검토 대기
- 마지막 커밋: 3-1: v1 TC 작성 (해시는 git log 참고)

## 끝난 것
- 0단계 준비 (2026-12-07 15:31~15:41, 커밋 c439e76)
  - CLAUDE.md.template → CLAUDE.md 작성 (대상 mini-shop, 도구 Playwright, 접근 금지 규칙 3개 추가)
  - .claude/settings.json을 이 실습에 맞게 수정 (mini-shop 소스·mini-shop-secret 읽기 차단, Maestro·adb 규칙 제거, npm·npx playwright 허용, 한국어 hook 유지)
  - git init -b main, .gitignore, .gitattributes(ai-qa-mobile과 동일) 작성
  - 시작 키트 설명 README.md → docs/kit-README.md 이동, 루트 README.md는 templates/README.template.md 복사 후 제목만 채움
  - docs/time-log.csv 예시 행 삭제, 0단계 시작·종료 시각 기록
- 1단계 v1 기획 (2026-12-07 15:44~16:12, Claude 대화에서 진행, 커밋 273e1c7)
  - docs/spec/v1.md: v1 기획서. 7장 확인 질문 Q-01~Q-06, 8장 빌더 질문 결정 B-01~B-15 포함 (모두 확정)
  - docs/plan.md: 실습 전체 계획·단계별 완료 기준·결정 사항
- 2단계 v1 빌드 (빌더 세션, 16:12~17:38). QA 쪽에 들어온 문서:
  - docs/release/v1-run.md: 실행 안내 (포트 3000, TEST_MODE=1, 계정 3개, 상품 20개 표, 화면 주소, /test/* 형식, 서비스 API)
  - docs/release/v1-notes.md: 기획서에 없어 빌더가 정한 세부 사항 (기획서와 다르게 구현한 곳: 없음)

- 3-1 TC 작성 (2026-12-07 18:02~18:14, 커밋 "3-1: v1 TC 작성")
  - tc/testcases.csv: TC 151개 (P1 91, P2 48, P3 12 / 기능 55, 경계값 47, 예외 31, 시간 10, 동시성 8 / API 96, UI 54, 수동 1)
  - tc/traceability.md: SPEC 40·B 15·Q 6 누락 0. scripts/check-traceability.mjs로 만든다(손으로 고치지 않음)
  - tc/questions.md: 기획 확인 질문 QT-01~06 (Not Run 3건: TC-HIS-003, TC-PNT-013, TC-ORD-024 / 일부 판정 제외 3건)
  - 근거는 v1.md·v1-run.md·v1-notes.md만. ../mini-shop은 읽지 않음

## 진행 중 (멈춘 지점)
- 작업: 3-1 커밋 완료("3-1: v1 TC 작성"). 다음은 3-1 독립 검토
- TC를 고치면 tc/testcases.csv를 직접 수정한 뒤 `node scripts/check-traceability.mjs`로 추적표를 다시 만든다 (처음 CSV는 일회용 생성기로 만들었고 생성기는 저장소에 두지 않음)

## 다음에 할 것 (순서대로)
- 실습 전체 계획·단계별 완료 기준·결정 사항은 docs/plan.md에 있다. 새 세션은 status.md 다음으로 plan.md를 읽는다.
1. 3-1 독립 검토 (새 세션, docs/reviews/3-1.md)
2. 검토 반영 + QT-01~06 확정 답 반영 (v1.md 9장이 들어오면 근거를 "9장"으로 바꾸고 check-traceability.mjs에 추적 대상 추가)
3. 3단계 나머지: Playwright API·UI 자동화 → v1 전체 회귀 (docs/plan.md 순서, 각 단계: 커밋 → 독립 검토 → 반영)

## 결정된 것 (2026-12-07)
- docs/release/는 이 저장소(ai-qa-regression/docs/release/)로 한다. 빌더는 ../mini-shop 쪽에 릴리즈 노트와 변경 요약을 쓰고, 사용자가 버그 힌트가 없는지 확인한 뒤 이 폴더로 직접 복사한다. QA 세션은 ../mini-shop 쪽 문서를 직접 읽지 않는다.
- ../mini-shop 읽기 예외 규칙은 만들지 않는다.
- settings.json의 npm start*, npm --prefix * 허용은 그대로 둔다 (서버 실행용).
- checklists/01-before-start.md 완료. 남았던 항목(GitHub, 단계 목록, 시간 비교, 대화 연결)은 docs/plan.md "결정 사항"으로 결정됨.
  - GitHub: 지금은 로컬만, 10단계에서 공개
  - 시간 비교: 선별 회귀 vs 전체 회귀 실행 시간 실측. time-log의 "수동 예상(분)" 칸은 쓰지 않음
- 2단계(빌더)는 time-log에 한 줄로 기록한다 (16:12~17:38, 사용자 제공 시각).

- 1단계 시간: 15:44~16:12(28분). 종료는 커밋 시각이 아니라 기획서 확정 시각 기준 (사용자 제공)

- QT-01~QT-06은 추천 답대로 확정 (2026-12-07). docs/spec/v1.md 9장으로 추가될 예정이다. TC 반영(기대 결과·비고, Not Run 해제)은 3-1 독립 검토 뒤에 검토 결과와 함께 한다.

## 결정 대기 (사용자 판단 필요)
- 없음

## 알려진 문제·주의
- 환경: Windows 11, Git Bash·PowerShell. ../mini-shop은 빌더가 v1을 구현함. QA는 서버 실행만 한다.
- ../mini-shop, ../mini-shop-secret은 채점 단계 전까지 읽지 않는다(CLAUDE.md, settings.json deny).
- Bash·PowerShell deny는 명령 패턴 매칭이라 완전한 차단이 아니다(예: cd 후 상대 경로로 cat). 규칙 자체를 지키는 것이 우선이다.
- settings.json의 새 권한 규칙은 세션을 다시 시작해야 적용될 수 있다.
- scripts/preflight-android.ps1은 모바일 실습용이라 이 실습에서는 쓰지 않는다.
- mini-shop 데이터는 메모리에 있어 서버를 다시 시작하면 초기화된다 (v1-run.md 1장).
- v1 데이터 한계: 가격이 모두 1,000원 단위라 1원 단위 금액 경계, 정률·50% 한도 버림은 확인할 수 없다 (tc/traceability.md 8장)
- 미해결 관찰(OBS): 없음
