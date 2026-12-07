# 진행 상태 (인수인계)

새 세션은 이 파일만 읽고 이어서 시작한다. 단계가 끝날 때마다 Claude Code가 갱신한다.

- 마지막 갱신: 2026-12-07 15:40
- 현재 단계: 0단계 준비 (커밋 승인 대기)
- 마지막 커밋: 없음 (git init -b main만 완료)

## 끝난 것
- CLAUDE.md.template → CLAUDE.md 작성 (대상 mini-shop, 도구 Playwright, 접근 금지 규칙 3개 추가)
- .claude/settings.json을 이 실습에 맞게 수정 (mini-shop 소스·mini-shop-secret 읽기 차단, Maestro·adb 규칙 제거, npm·npx playwright 허용, 한국어 hook 유지)
- git init -b main, .gitignore, .gitattributes(ai-qa-mobile과 동일) 작성
- 시작 키트 설명 README.md → docs/kit-README.md 이동, 루트 README.md는 templates/README.template.md 복사 후 제목만 채움
- docs/time-log.csv 예시 행 삭제, 0단계 시작 시각 기록

## 진행 중 (멈춘 지점)
- 작업: 0단계 첫 커밋 전 사용자 확인 대기
- 마지막으로 실행한 명령: git init -b main
- 결과 파일 위치: 없음 (문서·설정만 변경)

## 다음에 할 것 (순서대로)
1. 0단계 커밋 승인 후 커밋, time-log의 0단계 종료 시각 기록
2. checklists/01-before-start.md 체크
3. 빌더 세션이 mini-shop과 docs/release/ 릴리즈 노트·변경 요약을 만들면 1단계 시작

## 결정 대기 (사용자 판단 필요)
- docs/release/가 이 저장소(ai-qa-regression/docs/release/)인지 ../mini-shop/docs/release/인지 확인 필요. 후자라면 현재 deny 규칙에 막히므로 예외 규칙이 필요하다.

## 알려진 문제·주의
- 환경: Windows 11, Git Bash·PowerShell. ../mini-shop은 아직 비어 있음(빌더 세션 담당).
- ../mini-shop, ../mini-shop-secret은 채점 단계 전까지 읽지 않는다(CLAUDE.md, settings.json deny).
- Bash·PowerShell deny는 명령 패턴 매칭이라 완전한 차단이 아니다. 규칙 자체를 지키는 것이 우선이다.
- scripts/preflight-android.ps1은 모바일 실습용이라 이 실습에서는 쓰지 않는다.
- 미해결 관찰(OBS): 없음
