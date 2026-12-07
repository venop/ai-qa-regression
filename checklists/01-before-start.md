# 실습 시작 전 체크리스트 (한 번)

실습 3에서는 폴더가 생기기 전에 지시문을 받거나, 독립 검토 결과를 넘길 방법을 정하지 않아 되돌아간 일이 있었다.
첫 지시문을 Claude Code에 보내기 전에 아래를 모두 채운다.

## 폴더·저장소
- [ ] 실습 폴더 생성: `C:\Users\kjo19\<실습 이름>`
- [ ] 키트 내용 복사, `CLAUDE.md.template` → `CLAUDE.md`, `<...>` 채움
- [ ] `.claude/` 폴더를 `ai-qa-mobile`에서 복사 (한국어 hook, 권한 규칙)
- [ ] `git init -b main` (기본 브랜치를 처음부터 main으로)
- [ ] `.gitignore`·`.gitattributes`를 `ai-qa-mobile`에서 복사 (apps/, reports/, settings.local.json 제외, LF 고정)
- [ ] GitHub 저장소를 만들지, 언제 공개할지 결정

## Claude Code 설정
- [ ] auto 모드로 시작 (확인 창 왕복 줄이기)
- [ ] deny: 정답지·봉인 파일 읽기, sed 일괄 치환 / ask: 커밋, 삭제, 설정 수정
- [ ] CLAUDE.md의 "커밋 전 멈추고 요약" 규칙 확인

## 정답이 있는 실습일 때 (실습 2 방식)
- [ ] 정답지(심은 버그 목록 등)를 별도 폴더에 두고 deny 규칙으로 읽기 금지
- [ ] 봉인 해제 전에 후보 목록 전체를 독립 검토

## 교훈 확인
- [ ] 키트의 `docs/lessons.md`를 읽고, 반영 위치가 비어 있는 교훈이 없는지 확인

## Claude 대화 연결
- [ ] Claude 데스크톱 앱에서 새 실습 폴더를 대화에 연결 (결과 파일을 스크린샷 대신 직접 읽게)

## 검토·기록
- [ ] 독립 검토 결과 파일 위치: `docs/reviews/<단계>.md`
- [ ] `docs/status.md`, `docs/time-log.csv`, `docs/decision-log.md` 준비됨
- [ ] 단계 목록과 단계별 완료 기준을 첫 지시문에 포함

## 시간 측정 (실습의 원래 목적)
- [ ] 이번 실습에서 비교할 작업을 하나 정함 (예: TC 작성)
- [ ] 비교 기준을 정함: 같은 범위를 수동으로 했을 때 걸린 시간 실측, 또는 근거 있는 추정
