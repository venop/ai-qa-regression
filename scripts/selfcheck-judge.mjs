#!/usr/bin/env node
// judge.mjs 자가 검증(checklists/03-before-batch-run.md 1장·3장).
// 1) 순수 함수: 숫자 변환·회차 기록·의도 실행 확인·판정 규칙을 결과를 아는 입력으로 확인
// 2) 실제 Playwright 실행: Pass·Fail·타임아웃·중단·재실행 통과·test.fail·skip을 만들어 JSON 결과를 판정
// 결과 표: docs/selfcheck/3-2-judge.md. 하나라도 다르면 종료 코드 1
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseCount, parseRounds, checkIntent, judgeTc, flattenSpecs, tcOfTitle, attemptVerdict } from './judge.mjs';

const rows = [];
const show = (v) => Number.isNaN(v) ? 'NaN(판정 불가)' : v === null ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v);
const add = (group, input, expected, actual) => rows.push({ group, input, expected: show(expected), actual: show(actual), ok: show(expected) === show(actual) });

// ---------- 1. 숫자 변환 ----------
for (const [inp, exp] of [
  ['0', 0], ['20', 20], ['100000', 100000], [' 20 ', 20], ['1,000', 1000], ['12,345,678', 12345678],
  ['-1', NaN], ['-0', NaN], ['1.5', NaN], ['20.0', NaN], ['', NaN], ['   ', NaN],
  ['1,00', NaN], [',100', NaN], ['20원', NaN], ['₩20', NaN], ['$20', NaN], ['20%', NaN],
  ['9007199254740993', NaN], ['1e3', NaN], ['0x10', NaN], [null, NaN], [undefined, NaN],
  [0, 0], [-1, NaN], [2.5, NaN],
]) add('parseCount', JSON.stringify(inp) ?? 'undefined', exp, parseCount(inp));

for (const [inp, exp] of [
  ['겹친 회차 20/20 (필요 20)', { ok: 20, tries: 20, need: 20 }],
  ['겹친 회차 0/0 (필요 0)', { ok: 0, tries: 0, need: 0 }],
  ['겹친 회차 1,000/1,200 (필요 1,000)', { ok: 1000, tries: 1200, need: 1000 }],
  ['겹친 회차 -1/20 (필요 20)', null], ['겹친 회차 19.5/20 (필요 20)', null],
  ['겹친 회차 /20 (필요 20)', null], ['', null], ['겹친 회차 20회/20 (필요 20)', null],
]) add('parseRounds', inp || '(빈 값)', exp, parseRounds(inp));

add('tcOfTitle', 'TC-ORD-001 주문', 'TC-ORD-001', tcOfTitle('TC-ORD-001 주문'));
add('tcOfTitle', 'TC-ORD-0011 (자리수 초과)', null, tcOfTitle('TC-ORD-0011 x'));
add('tcOfTitle', 'xTC-ORD-001 (앞에 글자)', null, tcOfTitle('xTC-ORD-001'));

for (const [s, exp] of [['passed', 'Pass'], ['failed', 'Fail'], ['timedOut', 'Blocked'], ['interrupted', 'Blocked'], ['skipped', 'Not Run'], ['', 'Blocked'], ['unknown', 'Blocked']])
  add('attemptVerdict', s || '(빈 값)', exp, attemptVerdict(s));

// ---------- 2. 판정 규칙(합성 입력) ----------
const T = (status, extra = {}) => ({ expectedStatus: 'passed', annotations: [], results: [{ status, duration: 10, error: status === 'failed' ? { message: 'Error: expect 실패' } : undefined }], ...extra });
const rounds = (n, overlappedN) => Array.from({ length: n }, (_, i) => ({ round: i + 1, overlapped: i < overlappedN }));
const ann = (d) => [{ type: 'rounds', description: d }];
const F = { id: 'TC-X-001', type: '기능' }, C = { id: 'TC-X-002', type: '동시성' };
const cases = [
  ['기능 TC 통과', F, [T('passed')], [], 'Pass'],
  ['기능 TC 실패', F, [T('failed')], [], 'Fail'],
  ['테스트 타임아웃(R3)', F, [T('timedOut')], [], 'Blocked'],
  ['실행 중단 interrupted(R3)', F, [T('interrupted')], [], 'Blocked'],
  ['결과 항목 없음(시작 못 함)', F, [{ expectedStatus: 'passed', annotations: [], results: [] }], [], 'Blocked'],
  ['테스트 자체가 없음', F, [], [], 'Blocked'],
  ['같은 TC 테스트 2개', F, [T('passed'), T('passed')], [], 'Blocked'],
  ['skip 표시 없이 skipped(중단 추정)', F, [T('skipped')], [], 'Blocked'],
  ['skip 표시 있는 skipped', F, [T('skipped', { annotations: [{ type: 'skip', description: '기획 확인 필요' }] })], [], 'Not Run'],
  ['첫 시도 실패 → 재실행 통과(R5)', F, [{ expectedStatus: 'passed', annotations: [], results: [{ status: 'failed', error: { message: 'x' } }, { status: 'passed' }] }], [], 'Fail'],
  ['첫 시도 타임아웃 → 재실행 통과', F, [{ expectedStatus: 'passed', annotations: [], results: [{ status: 'timedOut' }, { status: 'passed' }] }], [], 'Blocked'],
  ['실패와 타임아웃 섞임(R2)', F, [{ expectedStatus: 'passed', annotations: [], results: [{ status: 'timedOut' }, { status: 'failed', error: { message: 'x' } }] }], [], 'Fail'],
  ['통과 + blocked 표시(R4)', F, [T('passed', { annotations: [{ type: 'blocked', description: '겹침 없음' }] })], [], 'Blocked'],
  ['test.fail + 본문 실패', F, [T('failed', { expectedStatus: 'failed' })], [], 'Fail'],
  ['test.fail + 본문 통과', F, [T('passed', { expectedStatus: 'failed' })], [], 'Blocked'],
  ['수동 TC', { ...F, manual: true }, [], [], 'Not Run'],
  ['동시성: 20/20, 로그 20회 겹침', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20), 'Pass'],
  ['동시성: 20/25, 로그 25회 중 20 겹침', C, [T('passed', { annotations: ann('겹친 회차 20/25 (필요 20)') })], rounds(25, 20), 'Pass'],
  ['동시성: 기록 20/20인데 로그 겹침 19', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 19), 'Blocked'],
  ['동시성: 기록 회차 수와 로그 회차 수 다름', C, [T('passed', { annotations: ann('겹친 회차 20/21 (필요 20)') })], rounds(20, 20), 'Blocked'],
  ['동시성: 19/40 (필요 20)', C, [T('passed', { annotations: ann('겹친 회차 19/40 (필요 20)') })], rounds(40, 19), 'Blocked'],
  ['동시성: 0/0 (필요 0)', C, [T('passed', { annotations: ann('겹친 회차 0/0 (필요 0)') })], [{ round: 1, overlapped: false }], 'Blocked'],
  ['동시성: 음수 -1/20', C, [T('passed', { annotations: ann('겹친 회차 -1/20 (필요 20)') })], rounds(20, 0), 'Blocked'],
  ['동시성: 소수 20.5/21', C, [T('passed', { annotations: ann('겹친 회차 20.5/21 (필요 20)') })], rounds(21, 20), 'Blocked'],
  ['동시성: 회차 기록 빈 값', C, [T('passed', { annotations: ann('') })], rounds(20, 20), 'Blocked'],
  ['동시성: 회차 기록 없음', C, [T('passed')], rounds(20, 20), 'Blocked'],
  ['동시성: 큰 수·쉼표 1,000/1,000', C, [T('passed', { annotations: ann('겹친 회차 1,000/1,000 (필요 1,000)') })], rounds(1000, 1000), 'Pass'],
  ['동시성: 기호 포함 20회/20', C, [T('passed', { annotations: ann('겹친 회차 20회/20 (필요 20)') })], rounds(20, 20), 'Blocked'],
  ['연타: 클릭 5번 로그', C, [T('passed')], [{ clicks: [1, 2, 3, 4, 5] }], 'Pass'],
  ['연타: 클릭 4번 로그', C, [T('passed')], [{ clicks: [1, 2, 3, 4] }], 'Blocked'],
  ['동시성: 로그 없음', C, [T('passed')], [], 'Blocked'],
  ['동시성 TC 실패는 로그와 무관하게 Fail', C, [T('failed')], [], 'Fail'],
  ['ORD-017: 완료 로그 있음', { id: 'TC-ORD-017', type: '경계값' }, [T('passed')], [{ step: 'trial' }, { step: 'done', no9999: 'ORD-20261214-9999', no10000: 'ORD-20261214-10000' }], 'Pass'],
  ['ORD-017: 시범 로그만 있음', { id: 'TC-ORD-017', type: '경계값' }, [T('passed')], [{ step: 'trial' }], 'Blocked'],
  ['ORD-017: 번호 빈 값', { id: 'TC-ORD-017', type: '경계값' }, [T('passed')], [{ step: 'done', no9999: '', no10000: '' }], 'Blocked'],
];
for (const [name, tc, tests, logs, exp] of cases) add('judgeTc(합성)', name, exp, judgeTc(tc, tests, logs).result);

// ---------- 3. 실제 Playwright 실행 결과 판정 ----------
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const outDir = join('reports', 'selfcheck', `judge-${stamp}`);
mkdirSync(outDir, { recursive: true });
const cli = resolve('node_modules', '@playwright', 'test', 'cli.js');
const cfg = join('tests', 'selfcheck', 'playwright.selfcheck.config.ts');
function pw(name, extra) {
  const json = resolve(outDir, `${name}.json`);
  const r = spawnSync(process.execPath, [cli, 'test', '-c', cfg, ...extra], { env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: json, SC_OUT: resolve(outDir, `${name}-results`) }, encoding: 'utf8' });
  writeFileSync(join(outDir, `${name}.log`), (r.stdout ?? '') + (r.stderr ?? ''));
  return { code: r.status, tests: flattenSpecs(JSON.parse(readFileSync(json, 'utf8'))) };
}
const a = pw('normal', ['--grep-invert', 'SC-INT']);
const b = pw('interrupt', ['--grep', 'SC-INT', '--global-timeout', '4000']);
const e2e = [
  ['SC-PASS', a, 'Pass'], ['SC-FAIL', a, 'Fail'], ['SC-TIMEOUT', a, 'Blocked'], ['SC-BLOCKED', a, 'Blocked'],
  ['SC-ROUNDS-SHORT', a, 'Blocked'], ['SC-KNOWNFAIL', a, 'Fail'], ['SC-KNOWNFAIL-PASSES', a, 'Blocked'],
  ['SC-SKIP', a, 'Not Run'], ['SC-FLAKY', a, 'Fail'], ['SC-INT-1', b, 'Blocked'], ['SC-INT-2', b, 'Blocked'],
];
const raw = [];
for (const [id, run, exp] of e2e) {
  const tests = run.tests.filter(t => t.title.startsWith(id + ' '));
  const j = judgeTc({ id, type: '' }, tests, [], { runInterrupted: run === b });
  raw.push(`${id}: ${tests.map(t => (t.results ?? []).map(r => r.status).join('→') || '(results 없음)').join(';')}`);
  add('Playwright 실행', `${id} [${tests.map(t => (t.results ?? []).map(r => r.status).join('→') || 'results 없음').join(';')}]`, exp, `${j.result}`);
}

// ---------- 출력 ----------
const bad = rows.filter(r => !r.ok);
const md = [
  '# 판정 로직 자가 검증 (3-2)', '',
  `- 실행: ${new Date().toISOString()} / \`node scripts/selfcheck-judge.mjs\``,
  '- 대상: scripts/judge.mjs (parseCount, parseRounds, tcOfTitle, attemptVerdict, checkIntent, judgeTc)',
  `- Playwright 실행 원본: ${outDir.replace(/\\/g, '/')} (gitignore. 종료 코드 normal=${a.code}, interrupt=${b.code})`,
  `- 결과: ${rows.length}건 중 일치 ${rows.length - bad.length}, 불일치 ${bad.length}`, '',
  '| # | 구분 | 입력 | 기대 | 실제 | 일치 |', '|---|---|---|---|---|---|',
  ...rows.map((r, i) => `| ${i + 1} | ${r.group} | ${r.input.replace(/\|/g, '\\|')} | ${r.expected.replace(/\|/g, '\\|')} | ${r.actual.replace(/\|/g, '\\|')} | ${r.ok ? 'O' : '**X**'} |`), '',
];
mkdirSync('docs/selfcheck', { recursive: true });
writeFileSync('docs/selfcheck/3-2-judge.md', md.join('\n'));
console.log(`자가 검증: ${rows.length}건 중 불일치 ${bad.length}`);
for (const r of bad) console.log(`  X ${r.group} | ${r.input} | 기대 ${r.expected} | 실제 ${r.actual}`);
console.log(raw.join('\n'));
process.exit(bad.length ? 1 : 0);
