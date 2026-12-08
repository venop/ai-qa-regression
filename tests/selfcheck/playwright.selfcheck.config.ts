// judge.mjs 자가 검증 전용 설정. 서버를 띄우지 않는다.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'selfcheck.spec.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['json']],
  outputDir: process.env.SC_OUT ?? '../../reports/selfcheck/test-results',
});
