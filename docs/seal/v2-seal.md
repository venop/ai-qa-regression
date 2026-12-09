# v2 심은 버그 봉인 기록

- 대상: `../mini-shop-secret/v2-planted-bugs.md` (QA는 채점 전까지 읽지 않는다)
- 기록 시각: 2026-12-09 12:20 (KST), 회귀 영향 분석·선정 실행 전
- 알고리즘: SHA256
- 해시: `0FBB7DBEFA02BDA01EB5F3564F53858E1B45C2F4C044E280FC6E60556F0BDCD8`

채점 때 아래 명령으로 다시 구해 같은지 확인한다. 다르면 봉인 뒤 파일이 바뀐 것이다.

```powershell
Get-FileHash $HOME\mini-shop-secret\v2-planted-bugs.md -Algorithm SHA256 | Format-List Hash
```
