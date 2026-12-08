// judge.mjs 자가 검증용 테스트(서버 불필요). 본 실행에서는 playwright.config.ts의 testIgnore로 빠진다.
// 실행: node scripts/selfcheck-judge.mjs
import { test, expect } from '@playwright/test';
import { markBlocked } from '../support/shop';

test('SC-PASS 통과해야 함', async () => { expect(1 + 1).toBe(2); });
test('SC-FAIL 실패해야 함', async () => { expect(1 + 1, '일부러 틀린 기대').toBe(3); });
test('SC-TIMEOUT 테스트 타임아웃', async () => {
  test.setTimeout(1_000);
  await new Promise(r => setTimeout(r, 3_000));
});
test('SC-BLOCKED 본문은 통과, blocked 표시', async ({}, info) => {
  markBlocked(info, '시범 2회에서 겹침이 한 번도 생기지 않음');
  expect(true).toBe(true);
});
test('SC-ROUNDS-SHORT 회차 부족 기록', async ({}, info) => {
  info.annotations.push({ type: 'rounds', description: '겹친 회차 19/40 (필요 20)' });
  markBlocked(info, '겹친 회차 19회 < 20회');
});
test('SC-KNOWNFAIL 알려진 결함(test.fail), 본문 실패', async () => {
  test.fail(true, '결함 후보 C-xx');
  expect('한글').toBe('영문');
});
test('SC-KNOWNFAIL-PASSES test.fail인데 본문 통과', async () => {
  test.fail(true, '결함 후보 C-xx');
  expect(1).toBe(1);
});
test('SC-SKIP 의도적 건너뜀', async () => { test.skip(true, '기획 확인 필요'); });
test.describe(() => {
  test.describe.configure({ retries: 1 });
  test('SC-FLAKY 첫 시도 실패, 재실행 통과', async ({}, info) => {
    expect(info.retry, '첫 시도는 일부러 실패').toBe(1);
  });
});
// 아래 두 개는 --global-timeout으로 실행을 중단시키는 두 번째 실행에서만 쓴다
test('SC-INT-1 중단될 긴 테스트', async () => {
  test.setTimeout(60_000);
  await new Promise(r => setTimeout(r, 20_000));
});
test('SC-INT-2 중단 뒤 시작 못 함', async () => { expect(1).toBe(1); });
