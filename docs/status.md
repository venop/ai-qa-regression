# 진행 상태 (인수인계)

새 세션은 이 파일만 읽고 이어서 시작한다. 단계가 끝날 때마다 Claude Code가 갱신한다.

- 마지막 갱신: 2026-12-07 19:05
- 현재 단계: 3-1 독립 검토 반영 커밋 완료 → 3-2 Playwright 자동화 대기
- 마지막 커밋: 3-1: 독립 검토 반영 (해시는 git log 참고)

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

## 진행 중 (멈춘 지점)
- 작업: 3-1 반영 커밋 완료("3-1: 독립 검토 반영"). 다음은 3-2
- TC를 고칠 때는 tc/README.md "TC를 고치는 방법"을 따른다 (testcases.csv가 원본. 행마다 고치고 `node scripts/check-traceability.mjs`)

## 다음에 할 것 (순서대로)
- 실습 전체 계획·단계별 완료 기준·결정 사항은 docs/plan.md에 있다. 새 세션은 status.md 다음으로 plan.md를 읽는다.
1. 3-2 Playwright 자동화 시작. 시작할 때 서버(v1.1)를 띄워 POST /api/checkout 응답에 쿠폰 목록·사용 가능 여부가 있는지 확인하고 TC-CPN-002 실행 방식을 정한다(검토 R1-09)
2. 이후 v1.1 전체 회귀 (docs/plan.md 순서, 각 단계: 커밋 → 독립 검토 → 반영)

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
