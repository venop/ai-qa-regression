# ai-qa-regression

작은 쇼핑몰(mini-shop)의 v2 업데이트를 **코드 없이 변경 요약만 보고** 영향 분석해 회귀 TC 96/185개를 고르고(Playwright), 몰래 심은 회귀 버그 6개 중 몇 개를 잡는지 전체 회귀와 비교한 QA 실습이다.

## 1. 실습 구조

```
 빌더 세션 (../mini-shop)            QA 세션 (이 저장소)
 ─────────────────────────           ───────────────────────────────
 v1 구현                       →     v1 TC 164개 · 자동화 · 기준선
 v2 구현 + 회귀 버그 몰래 심기          (코드·diff는 보지 않음)
 변경 요약 작성 ──(사람이 확인·복사)→  변경 요약만으로 영향 분석·선정
 심은 버그 목록 ──(SHA-256 봉인)       선정 회귀 → 전체 회귀 → 독립 검토
                                      → 봉인 해제 · 채점
```

- **빌더/QA 분리**: 서비스를 만든 세션과 테스트하는 세션을 나눴다. QA는 서비스 코드와 코드 diff를 읽지 않고 서버 실행만 했다
- **변경 요약만으로 영향 분석**: QA가 받은 변경 정보는 빌더가 쓴 [변경 요약](docs/release/v2-changes.md)과 [기획 변경](docs/spec/v2-changes.md)뿐이다 → [영향 분석·선정](docs/impact/v2-impact.md)
- **봉인**: 심은 버그 목록의 SHA-256을 영향 분석 전에 [기록](docs/seal/v2-seal.md)하고, 채점 때 해시를 대조한 뒤 열었다. 선정 회귀는 전체 회귀보다 먼저 실행하고 git 태그로 고정했다

## 2. 결과

수치는 [docs/metrics.md](docs/metrics.md) "v2 최종" 절 기준. 채점 상세는 [docs/scoring/v2-score.md](docs/scoring/v2-score.md).

| 항목 | 선정 회귀 | 전체 회귀 |
|---|---|---|
| 실행 TC | 96 / 185 (기존 75/164 + 신규 21/21) | 185 (자동 184, 수동 1) |
| 심은 버그 재현율 | **5 / 6** | **5 / 6** (같은 5개) |
| 실행 시간 (느린 TC-ORD-017 제외) | **43.1초** | **60.5초** |
| 실행 시간 (ORD-017 포함) | — (미선정) | 160.9초 |

| 항목 | 값 |
|---|---|
| 봉인 전 보완 실행 뒤 재현율 | **6 / 6** (누적. 독립 검토가 예측한 곳에서 나머지 1개 발견) |
| 오탐 / TC 결함 | 0 / 4 (TC 결함은 보완 실행의 기획 근거 없는 기대 결과) |
| 독립 검토 예측 적중 | 결함 종류 4/5, 놓친 곳 상위 3곳 중 1곳 |

## 3. 결함

v2 제품 결함 6건(Critical 1, Major 2, Minor 3). 리포트는 [docs/bug-reports/](docs/bug-reports/), 심은 버그 대응은 [v2-score.md](docs/scoring/v2-score.md) 2장. B-01은 v1 문서 결함이라 표에서 뺐다.

| ID | 요약 | 심각도 | 찾은 단계 | 심은 버그 |
|---|---|---|---|---|
| B-02 | 무료 배송까지 남은 금액 안내가 30,000원 기준으로 나옴 | Major | 선정·전체 | BUG-3 |
| B-03 | 포인트 오류가 겹치면 "사용 한도 초과"가 "보유 포인트 초과"보다 먼저 나옴 | Minor | 선정·전체 | BUG-2 |
| B-04 | 쿠폰을 쓴 주문에서 주문 API가 쿠폰 적용 후 한도를 넘는 포인트를 받음 | Major | 선정·전체 (보완 실행에서 관련 확인) | BUG-4 |
| B-05 | 포인트를 쓴 주문의 적립 예정 포인트가 1P 많음 | Minor | 선정·전체 | BUG-6 |
| B-06 | 쿠폰과 포인트를 함께 쓴 주문을 취소하면 포인트가 복원되지 않음 | Critical | 선정·전체 (보완 실행에서 관련 확인) | BUG-5 |
| B-07 | 상품 합계가 짝수이고 쿠폰 할인액이 홀수일 때 포인트 한도가 1P 큼 | Minor | 보완 실행 | BUG-1 |

## 4. 핵심 교훈

1. **버림·반올림 식은 피연산자별 홀짝 조합을 경계값으로 둔다.** 결과값의 홀짝만 본 TC가 한도 계산 버그를 선정·전체 회귀 모두에서 놓쳤다
2. **봉인 전 독립 검토에 "놓쳤을 곳 예측"까지 맡긴다.** 회귀가 놓친 유일한 버그를 검토가 짚은 곳의 보완 실행으로 찾았다
3. **이 규모에서 선정은 검출을 잃지 않았지만 시간 절감은 작았다.** 선정에서 뺀 89개가 더 찾은 결함은 0. 시간 차이는 주로 느린 TC 하나를 빼서 생겼다(ORD-017 제외 비교 43.1 / 60.5초)

회고: [docs/retrospective.md](docs/retrospective.md) · 다음 실습용 규칙: [docs/kit-lessons.md](docs/kit-lessons.md)

## 5. 한계

1. 빌더에게 "UI·API로 확인할 수 있고 매번 같은 결과가 나오는 버그"라는 조건을 줬다. 타이밍에 따라 가끔 나는 버그나 화면·API 밖에서만 보이는 버그는 이 실습의 대상이 아니었다
2. 심은 버그의 종류 4가지(바뀐 기능 안 / 공용 코드 부작용 / 일부에만 적용 / 변경 요약으로 안 드러남)는 QA 지시문에도 알려져 있었다. 영향 분석이 이 분류를 참고할 수 있었다
3. TC 185개 규모라 시간 절감 결과(선정 43.1초 vs 전체 60.5초, ORD-017 제외)를 큰 회귀 묶음에 일반화하기 어렵다
4. 빌더와 QA가 같은 AI 모델이고, 사람(준영)이 단계마다 확인했다. AI 혼자의 결과나 서로 다른 모델·사람 사이의 결과로 볼 수 없다

## 6. 저장소 구성

| 위치 | 내용 |
|---|---|
| `docs/spec/` | v1 기획서, v2 기획 변경 |
| `docs/release/` | 빌더가 쓴 실행 안내·구현 메모·v2 변경 요약 (QA가 받은 유일한 변경 정보) |
| `docs/impact/` | v2 영향 분석, AI 제안과 사용자 최종 선정, 선정 vs 전체 비교 |
| `docs/runs/` | 실행 결과 CSV·메타·원시 결과 보관본(SHA256SUMS 포함) |
| `docs/bug-reports/`, `docs/evidence/` | 결함 리포트 B-01~B-07과 텍스트 증거 |
| `docs/reviews/` | 단계별 독립 검토 결과와 반영 표 |
| `docs/seal/`, `docs/scoring/` | 봉인 해시, 심은 버그 목록 사본과 채점 |
| `docs/metrics.md` | 모든 수치의 정의(README·회고는 여기서 인용) |
| `docs/decision-log.md`, `docs/status.md`, `docs/time-log.csv` | 판정 변경·결정 기록, 진행 상태, 단계별 시간 |
| `docs/selfcheck/` | 판정·합산 스크립트 자가 검증 기록 |
| `tc/` | TC 원본(`testcases.csv`), 추적표, 회귀 분류표·선정 목록(`regression/`) |
| `tests/` | Playwright 테스트(API·UI) |
| `scripts/` | 실행(`regress.mjs`)·판정(`judge.mjs`)·추적표 검사·보관·시간 합산 스크립트 |
| `checklists/`, `templates/` | 실습 스타터 킷 체크리스트와 README 템플릿 |

## 7. 재현 방법

mini-shop 저장소: https://github.com/venop/mini-shop (태그 v1 `cd5bb80`, v1.1 `cbcb275`, v2 `26b81b8`)

두 저장소를 같은 상위 폴더에 나란히 둔다. Playwright가 `../mini-shop`을 `TEST_MODE=1`, 포트 3000으로 직접 띄운다.

```bash
# 1) 나란히 받기
git clone https://github.com/venop/ai-qa-regression.git ai-qa-regression
git clone https://github.com/venop/mini-shop.git mini-shop
cd mini-shop && git checkout v2 && cd ..         # v1.1 기준선은 v1.1

# 2) QA 저장소 준비 (Node.js 22.9 이상)
cd ai-qa-regression
npm ci
npx playwright install chromium

# 3) 실행 (포트 3000이 비어 있어야 한다. 결과: reports/<단계>/<label>-<시각>/)
node scripts/regress.mjs --list tc/regression/v2-selected.txt --stage 7 --label selected   # 선정 회귀
node scripts/regress.mjs --list all --stage 8 --label full                                 # 전체 회귀
```

- 결과 폴더의 `results.csv`(TC별 판정)와 `summary.md`를 보관본 `docs/runs/7-selected-*.csv`, `docs/runs/8-full-*.csv`와 비교한다
- 판정 기준은 [docs/test-result-definitions.md](docs/test-result-definitions.md), TC 실행 규칙은 [tc/README.md](tc/README.md)
