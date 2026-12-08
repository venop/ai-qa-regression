import { defineConfig } from '@playwright/test';

// 근거: docs/release/v1-run.md (포트 3000, TEST_MODE=1이어야 /test/* 사용 가능)
const PORT = Number(process.env.PORT ?? 3000);
const RUN_DIR = process.env.RUN_DIR; // scripts/regress.mjs가 reports/<단계>/<실행>/으로 정한다

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/selfcheck/**'],
  // 서버 데이터가 메모리 하나라서 테스트끼리 섞이지 않게 한 번에 하나만 실행
  workers: 1,
  fullyParallel: false,
  retries: 0, // 재실행으로 통과시키지 않는다(CLAUDE.md 결함 규칙)
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  outputDir: RUN_DIR ? `${RUN_DIR}/test-results` : 'test-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npm --prefix ../mini-shop start',
    url: `http://localhost:${PORT}/api/products`,
    env: { TEST_MODE: '1', PORT: String(PORT) },
    // 기본은 새로 띄운다. 이미 띄운 서버를 쓰려면 REUSE_SERVER=1
    reuseExistingServer: process.env.REUSE_SERVER === '1',
    timeout: 30_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
