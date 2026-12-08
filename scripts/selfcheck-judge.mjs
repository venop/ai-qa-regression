#!/usr/bin/env node
// judge.mjs 자가 검증(checklists/03-before-batch-run.md 1장·3장).
// 1) 순수 함수: 숫자 변환·회차 기록·의도 실행 확인·판정 규칙을 결과를 아는 입력으로 확인
// 2) CSV 파서: 합성 입력 + 실제 tc/testcases.csv의 ID·유형·실행 방식 개수(검토 3-2 R5-01)
// 3) 실행 단위(judgeRun): 모르는 ID, report.errors, results.json 없음, 같은 TC 두 파일, CRLF·BOM selected.txt(R5-02)
// 4) 실제 Playwright 실행: Pass·Fail·타임아웃·중단·재실행 통과·test.fail·skip을 만들어 JSON 결과를 판정
// 결과 표: docs/selfcheck/3-2-judge.md. 하나라도 다르면 종료 코드 1
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseCount, parseRounds, checkIntent, judgeTc, flattenSpecs, tcOfTitle, attemptVerdict, parseCsv, loadTcs, judgeRun, recomputeOverlap, setupTag, INTENT_OUTCOMES } from './judge.mjs';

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
// 동시성 회차 로그(새 형식): 요청별 sentAt·respondedAt으로 겹침을 다시 계산할 수 있게 만든다
const OUT9 = INTENT_OUTCOMES['TC-ORD-009'];
const OVER = [{ sentAt: 0.1, respondedAt: 2 }, { sentAt: 0.2, respondedAt: 2.5 }];
const APART = [{ sentAt: 0.1, respondedAt: 1 }, { sentAt: 1.5, respondedAt: 2 }];
const mk = (round, overlapped, outcome, phase = 'main', results = overlapped ? OVER : APART) => ({ phase, round, overlapped, outcome, results });
const rounds = (n, overlappedN, outs = OUT9) => Array.from({ length: n }, (_, i) => mk(i + 1, i < overlappedN, outs[i % outs.length]));
const trial2 = [mk(1, true, OUT9[0], 'trial'), mk(2, true, OUT9[1], 'trial')];
const ann = (d) => [{ type: 'rounds', description: d }];
const F = { id: 'TC-X-001', type: '기능' }, C = { id: 'TC-ORD-009', type: '동시성' };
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
  ['동시성: 시범 2 + 20/20, 두 결과 각 10회', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...trial2, ...rounds(20, 20)], 'Pass'],
  ['동시성: 20/25, 로그 25회 중 20 겹침', C, [T('passed', { annotations: ann('겹친 회차 20/25 (필요 20)') })], rounds(25, 20), 'Pass'],
  ['동시성: 20/20인데 결과가 "일반 성공"뿐(R3-02)', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20, [OUT9[0]]), 'Blocked'],
  ['동시성: 한 결과는 1회만(경계)', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20, [...Array(19).fill(OUT9[0]), OUT9[1]]), 'Pass'],
  ['동시성: 의도에 없는 결과 "기타"', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20, [OUT9[0], OUT9[1], '기타']), 'Blocked'],
  ['동시성: 결과 빈 값', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20, [OUT9[0], OUT9[1], '']), 'Blocked'],
  ['동시성: 겹침 기록 true인데 시각으로는 안 겹침', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...rounds(19, 19), mk(20, true, OUT9[1], 'main', APART)], 'Blocked'],
  ['동시성: 겹침 경계 lastSent = firstResp(안 겹침)', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...rounds(19, 19), mk(20, true, OUT9[1], 'main', [{ sentAt: 0.1, respondedAt: 1 }, { sentAt: 1, respondedAt: 2 }])], 'Blocked'],
  ['동시성: 요청 시각 빈 값', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...rounds(19, 19), mk(20, true, OUT9[1], 'main', [{ sentAt: 0.1 }, { sentAt: 0.2, respondedAt: 2 }])], 'Blocked'],
  ['동시성: 요청 시각 음수', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...rounds(19, 19), mk(20, true, OUT9[1], 'main', [{ sentAt: -1, respondedAt: 2 }, { sentAt: 0.2, respondedAt: 2 }])], 'Blocked'],
  ['동시성: phase 없는 이전 형식 로그', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], Array.from({ length: 20 }, (_, i) => ({ round: i + 1, trial: i < 2, overlapped: true })), 'Blocked'],
  ['동시성: 시범 회차는 본 회차 수에 넣지 않음', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], [...trial2, ...rounds(18, 18)], 'Blocked'],
  ['동시성: 필요 회차 19(기준 20 미만)', C, [T('passed', { annotations: ann('겹친 회차 19/19 (필요 19)') })], rounds(19, 19), 'Blocked'],
  ['동시성: 의도 결과 정의가 없는 TC', { id: 'TC-X-002', type: '동시성' }, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 20), 'Blocked'],
  ['동시성: 기록 20/20인데 로그 겹침 19', C, [T('passed', { annotations: ann('겹친 회차 20/20 (필요 20)') })], rounds(20, 19), 'Blocked'],
  ['동시성: 기록 회차 수와 로그 회차 수 다름', C, [T('passed', { annotations: ann('겹친 회차 20/21 (필요 20)') })], rounds(20, 20), 'Blocked'],
  ['동시성: 19/40 (필요 20)', C, [T('passed', { annotations: ann('겹친 회차 19/40 (필요 20)') })], rounds(40, 19), 'Blocked'],
  ['동시성: 0/0 (필요 0)', C, [T('passed', { annotations: ann('겹친 회차 0/0 (필요 0)') })], [mk(1, false, OUT9[0])], 'Blocked'],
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

// 겹침 다시 계산
for (const [name, rs, exp] of [
  ['두 요청 겹침', OVER, true], ['떨어짐', APART, false], ['경계 같음', [{ sentAt: 1, respondedAt: 2 }, { sentAt: 2, respondedAt: 3 }], false],
  ['요청 1개', [{ sentAt: 0, respondedAt: 1 }], null], ['results 없음', undefined, null], ['문자열 시각', [{ sentAt: '0.1', respondedAt: 2 }, { sentAt: 0.2, respondedAt: 2 }], null],
  ['0 시각(경계)', [{ sentAt: 0, respondedAt: 0.5 }, { sentAt: 0, respondedAt: 0.6 }], true], ['큰 수', [{ sentAt: 1e6, respondedAt: 1e6 + 1 }, { sentAt: 1e6, respondedAt: 1e6 + 2 }], true],
]) add('recomputeOverlap', name, exp, recomputeOverlap({ results: rs }));

// 준비 단계 실패 표시(R5-03)
for (const [msg, exp] of [['Error: /test/reset\n\nExpected: 200', '[테스트 API 호출 실패] '], ['apiRequestContext.fetch: connect ECONNREFUSED 127.0.0.1:3000', '[서버 연결 실패] '], ['Error: expect(received).toBe(expected)', ''], ['', '']])
  add('setupTag', msg.split('\n')[0] || '(빈 값)', exp || '(없음)', setupTag(msg) || '(없음)');

// ---------- 2. CSV 파서(R5-01) ----------
const csvCases = [
  ['기본 LF', 'ID,유형\nA,기능\nB,동시성\n', [{ ID: 'A', 유형: '기능' }, { ID: 'B', 유형: '동시성' }]],
  ['CRLF', 'ID,유형\r\nA,기능\r\nB,동시성\r\n', [{ ID: 'A', 유형: '기능' }, { ID: 'B', 유형: '동시성' }]],
  ['BOM', '﻿ID,유형\nA,동시성\n', [{ ID: 'A', 유형: '동시성' }]],
  ['따옴표 안 쉼표', 'ID,제목,유형\nA,"가, 나",동시성\n', [{ ID: 'A', 제목: '가, 나', 유형: '동시성' }]],
  ['따옴표 안 줄바꿈', 'ID,제목,유형\nA,"첫 줄\n둘째 줄",동시성\n', [{ ID: 'A', 제목: '첫 줄\n둘째 줄', 유형: '동시성' }]],
  ['따옴표 안 CRLF 줄바꿈', 'ID,제목,유형\r\nA,"첫 줄\r\n둘째 줄",동시성\r\n', [{ ID: 'A', 제목: '첫 줄\r\n둘째 줄', 유형: '동시성' }]],
  ['이스케이프 ""', 'ID,제목,유형\nA,"""겹침"" 확인",동시성\n', [{ ID: 'A', 제목: '"겹침" 확인', 유형: '동시성' }]],
  ['마지막 줄바꿈 없음', 'ID,유형\nA,동시성', [{ ID: 'A', 유형: '동시성' }]],
  ['마지막 빈 줄 여러 개', 'ID,유형\nA,동시성\n\n\n', [{ ID: 'A', 유형: '동시성' }]],
  ['빈 칸', 'ID,제목,유형\nA,,동시성\n', [{ ID: 'A', 제목: '', 유형: '동시성' }]],
  ['칸 부족(뒤 칸 빈 값)', 'ID,제목,유형\nA,가\n', [{ ID: 'A', 제목: '가', 유형: '' }]],
];
for (const [name, text, exp] of csvCases) add('parseCsv', name, exp, parseCsv(text));

const tcs = loadTcs();
const tally = (k) => tcs.reduce((a, r) => (a[r[k]] = (a[r[k]] ?? 0) + 1, a), {});
add('tc/testcases.csv', 'TC 수', 164, tcs.length);
add('tc/testcases.csv', 'ID 중복', 0, tcs.length - new Set(tcs.map(r => r.ID)).size);
add('tc/testcases.csv', 'ID 형식 TC-XXX-000', 164, tcs.filter(r => /^TC-[A-Z]+-\d{3}$/.test(r.ID)).length);
add('tc/testcases.csv', '유형별 개수', { 기능: 56, 예외: 32, 경계값: 58, 시간: 10, 동시성: 8 }, tally('유형'));
add('tc/testcases.csv', '실행 방식별 개수', { UI: 59, API: 104, 수동: 1 }, tally('실행 방식'));
const concIds = tcs.filter(r => r['유형'] === '동시성').map(r => r.ID).sort();
add('tc/testcases.csv', '동시성 TC 목록', ['TC-CNL-007', 'TC-CNL-008', 'TC-ORD-009', 'TC-ORD-010', 'TC-ORD-011', 'TC-ORD-019', 'TC-ORD-020', 'TC-ORD-022'], concIds);
add('tc/testcases.csv', '수동 TC 목록', ['TC-TST-004'], tcs.filter(r => r['실행 방식'] === '수동').map(r => r.ID));
add('INTENT_OUTCOMES', '정의된 TC가 모두 CSV의 동시성 TC', true, Object.keys(INTENT_OUTCOMES).every(id => concIds.includes(id)));
add('INTENT_OUTCOMES', '회차형 동시성 TC 6개 + 연타 2개 = 동시성 8개', 8, Object.keys(INTENT_OUTCOMES).length + ['TC-ORD-020', 'TC-CNL-008'].length);

// ---------- 3. 실행 단위 judgeRun(R5-02) ----------
const stamp0 = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const runBase = join('reports', 'selfcheck', `judgerun-${stamp0}`);
const specOf = (file, title, status = 'passed') => ({ title, file, tests: [{ expectedStatus: 'passed', annotations: [], results: [{ status, duration: 5 }] }] });
const report = (specs, errors = []) => ({ suites: [{ title: 'x', specs }], errors });
function fakeRun(name, { selected, rep, meta = {} }) {
  const d = join(runBase, name);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'selected.txt'), selected);
  if (rep) writeFileSync(join(d, 'results.json'), JSON.stringify(rep));
  writeFileSync(join(d, 'meta.json'), JSON.stringify(meta));
  const { rows, scope } = judgeRun(d, tcs);
  return { res: Object.fromEntries(rows.map(r => [r[0], r[3]])), scope };
}
{
  const r = fakeRun('unknown-id', { selected: 'TC-PRD-001\nTC-ZZZ-999\n', rep: report([specOf('a.spec.ts', 'TC-PRD-001 x')]) });
  add('judgeRun', 'selected에 CSV에 없는 ID', { 'TC-PRD-001': 'Pass', 'TC-ZZZ-999': 'Blocked' }, r.res);
}
{
  const r = fakeRun('report-errors', { selected: 'TC-PRD-001\nTC-PRD-002\n', rep: report([specOf('a.spec.ts', 'TC-PRD-001 x')], [{ message: 'Error: Process from config.webServer was not able to start' }]) });
  add('judgeRun', 'report.errors(webServer 기동 실패), 결과 없는 TC', { 'TC-PRD-001': 'Pass', 'TC-PRD-002': 'Blocked' }, r.res);
}
{
  const r = fakeRun('no-results-json', { selected: 'TC-PRD-001\nTC-TST-004\n', rep: null, meta: { interrupted: true } });
  add('judgeRun', 'results.json 없음(강제 종료)', { 'TC-PRD-001': 'Blocked', 'TC-TST-004': 'Not Run' }, r.res);
}
{
  const r = fakeRun('dup-files', { selected: 'TC-PRD-001\n', rep: report([specOf('a.spec.ts', 'TC-PRD-001 x'), specOf('b.spec.ts', 'TC-PRD-001 y')]) });
  add('judgeRun', '같은 TC ID가 두 파일에', { 'TC-PRD-001': 'Blocked' }, r.res);
}
{
  const r = fakeRun('crlf-bom', { selected: '﻿TC-PRD-001\r\nTC-PRD-002\r\n\r\n', rep: report([specOf('a.spec.ts', 'TC-PRD-001 x'), specOf('a.spec.ts', 'TC-PRD-002 y', 'failed')]) });
  add('judgeRun', 'selected.txt가 BOM·CRLF', { 'TC-PRD-001': 'Pass', 'TC-PRD-002': 'Fail' }, r.res);
}
{
  const r = fakeRun('scope', { selected: 'TC-PRD-001\nTC-PRD-002\nTC-TST-004\n', rep: report([specOf('a.spec.ts', 'TC-PRD-001 x'), specOf('a.spec.ts', 'TC-PRD-003 z')]) });
  add('judgeRun', '실행 범위 대조(R6-02)', { expected: 2, ran: 2, notRun: ['TC-PRD-002'], extra: ['TC-PRD-003'] }, r.scope);
}

// ---------- 4. 실제 Playwright 실행 결과 판정 ----------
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
  '- 대상: scripts/judge.mjs (parseCount, parseRounds, tcOfTitle, attemptVerdict, checkIntent, recomputeOverlap, setupTag, judgeTc, parseCsv, loadTcs, judgeRun)',
  '- 3-2 반영(검토 R5-01·R5-02·R3-05)으로 CSV 파서, 실제 tc/testcases.csv 개수, 실행 단위 judgeRun, 동시성 겹침 재계산·결과 종류 확인을 추가했다',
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
