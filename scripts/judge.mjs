#!/usr/bin/env node
// TC별 판정. 판정 기준은 docs/test-result-definitions.md(R1~R7)만 따른다.
// 사용: node scripts/judge.mjs <실행 폴더>   (예: reports/3-2/full-20261208-120000)
// 입력: <실행 폴더>/results.json (Playwright JSON reporter), selected.txt (선택한 TC ID), concurrency/*.jsonl
// 출력: <실행 폴더>/results.csv (TC별 결과), summary.md (결과 수 요약)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// ---------- CSV ----------
export function parseCsv(text) {
  const t = text.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.length > 1 || r[0] !== '');
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (head, rows) => '﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export function loadTcs(path = 'tc/testcases.csv') { return parseCsv(readFileSync(path, 'utf8')); }

// ---------- 숫자 ----------
/** 회차 수 같은 0 이상 정수만 받는다. "1,000"은 1000. 음수·소수·빈 값·기호·잘못된 쉼표는 NaN(판정 불가) */
export function parseCount(s) {
  if (typeof s === 'number') return Number.isSafeInteger(s) && s >= 0 ? s : NaN;
  if (typeof s !== 'string') return NaN;
  const v = s.trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(v)) return NaN;
  const n = Number(v.replace(/,/g, ''));
  return Number.isSafeInteger(n) ? n : NaN;
}

/** "겹친 회차 20/22 (필요 20)" → {ok, tries, need}. 해석 못 하면 null */
export function parseRounds(desc) {
  const m = /^겹친 회차 (.+?)\/(.+?) \(필요 (.+?)\)$/.exec(String(desc ?? '').trim());
  if (!m) return null;
  const [ok, tries, need] = [m[1], m[2], m[3]].map(parseCount);
  if ([ok, tries, need].some(Number.isNaN)) return null;
  return { ok, tries, need };
}

// ---------- 의도 실행 확인(동시성·연타·대량) ----------
/**
 * 동시성 TC가 의도한 결과 종류. 테스트 코드와 따로 여기에 적어 두고, 로그의 outcome과 대조한다(검토 3-2 R3-02, R3-05).
 * 겹친 본 회차에서 종류마다 1회 이상 나와야 한다. 근거: tc/testcases.csv 기대 결과, tc/README.md 동시성 TC.
 */
export const INTENT_OUTCOMES = {
  'TC-ORD-009': ['일반 성공', '많음 성공'],
  'TC-ORD-010': ['일반 먼저·둘 다 성공', '많음 먼저·둘 다 성공'],
  'TC-ORD-011': ['일반 성공', '많음 성공', '신규 성공'],
  'TC-ORD-019': ['1건 생성·4건 같은 주문'],
  'TC-ORD-022': ['A 성공', 'B 성공'],
  'TC-CNL-007': ['1건 취소·4건 이미 취소'],
};
export const MIN_ROUNDS = 20;

/** 회차 로그의 요청별 시각으로 겹침을 다시 계산한다: 가장 늦은 sentAt < 가장 이른 respondedAt. 계산 못 하면 null */
export function recomputeOverlap(round) {
  const rs = round?.results;
  if (!Array.isArray(rs) || rs.length < 2) return null;
  const nums = (k) => rs.map(r => r?.[k]);
  const sent = nums('sentAt'), resp = nums('respondedAt');
  if ([...sent, ...resp].some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0)) return null;
  return Math.max(...sent) < Math.min(...resp);
}

/**
 * 로그로 TC 의도가 실행됐는지 확인한다(CLAUDE.md 결과 판정, 03 체크리스트 3장).
 * 반환: null = 확인됨, 문자열 = Blocked 사유(R4)
 */
export function checkIntent(tcId, tcType, logs, annotations) {
  const rounds = logs.filter(l => typeof l.round === 'number');
  const clicks = logs.filter(l => Array.isArray(l.clicks));
  if (tcId === 'TC-ORD-017') {
    const done = logs.find(l => l.step === 'done');
    if (!done) return '1만 건 완료 기록(step=done)이 로그에 없음';
    if (!done.no9999 || !done.no10000) return '9,999·10,000번째 주문 번호가 로그에 없음';
    return null;
  }
  if (tcType !== '동시성') return null;
  if (rounds.length) {
    const intended = INTENT_OUTCOMES[tcId];
    if (!intended) return '의도한 결과 종류가 judge에 정의되지 않음';
    if (rounds.some(l => l.phase !== 'trial' && l.phase !== 'main')) return '회차 로그에 phase(trial/main)가 없음(이전 형식)';
    const a = annotations.find(x => x.type === 'rounds');
    const r = a ? parseRounds(a.description) : null;
    if (!r) return `회차 기록을 해석할 수 없음(${a ? a.description : '기록 없음'})`;
    if (r.need < 1) return `필요 회차가 ${r.need}회로 잘못됨`;
    if (r.need < MIN_ROUNDS) return `필요 회차 ${r.need}회 < 기준 ${MIN_ROUNDS}회`;
    const main = rounds.filter(l => l.phase === 'main');
    for (const l of rounds) {
      const re = recomputeOverlap(l);
      if (re === null) return `${l.phase} ${l.round}회차의 요청 시각을 계산할 수 없음`;
      if (re !== (l.overlapped === true)) return `${l.phase} ${l.round}회차 겹침 기록(${l.overlapped})과 다시 계산한 값(${re})이 다름`;
    }
    const over = main.filter(l => l.overlapped === true);
    if (over.length !== r.ok) return `로그의 겹친 본 회차 ${over.length}회와 기록 ${r.ok}회가 다름`;
    if (main.length !== r.tries) return `로그 본 회차 ${main.length}회와 기록 ${r.tries}회가 다름`;
    if (r.ok < r.need) return `겹친 회차 ${r.ok}회 < 필요 ${r.need}회`;
    const count = Object.fromEntries(intended.map(o => [o, 0]));
    for (const l of over) {
      if (!(l.outcome in count)) return `${l.round}회차 결과 "${l.outcome}"는 의도한 결과가 아님`;
      count[l.outcome]++;
    }
    const missing = intended.filter(o => count[o] === 0);
    if (missing.length) return `나오지 않은 결과: ${missing.join(', ')} (${JSON.stringify(count)})`;
    return null;
  }
  if (clicks.length) {
    const n = clicks[clicks.length - 1].clicks.length;
    if (n !== 5) return `연타 클릭 ${n}번만 기록됨(5번 필요)`;
    return null;
  }
  return '동시성 TC인데 회차·클릭 로그가 없음';
}

// ---------- 시도(attempt) 하나 ----------
/** Playwright 결과 status → 판정 (R1, R3) */
export function attemptVerdict(status) {
  switch (status) {
    case 'passed': return 'Pass';
    case 'failed': return 'Fail';
    case 'timedOut': return 'Blocked'; // R3
    case 'interrupted': return 'Blocked'; // R3
    case 'skipped': return 'Not Run';
    default: return 'Blocked'; // 알 수 없는 상태는 판정 불가(R4)
  }
}

/** 오류 메시지로 준비 단계 실패를 구분한다. 해당 없으면 '' */
export function setupTag(message) {
  const m = String(message ?? '');
  if (/ECONNREFUSED|ECONNRESET|socket hang up/i.test(m)) return '[서버 연결 실패] ';
  if (/\/test\/(reset|clock|stock|price|points|coupons)/.test(m)) return '[테스트 API 호출 실패] ';
  return '';
}

const firstLine = (s) => String(s ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2).join(' / ').slice(0, 240);

/**
 * TC 하나 판정.
 * tc: {id, type, manual}, tests: 이 TC 제목의 Playwright test 항목들(보통 1개), logs: 회차 로그, ctx: {runInterrupted}
 * 반환 {result, rule, note}
 */
export function judgeTc(tc, tests, logs = [], ctx = {}) {
  if (tc.manual) return { result: 'Not Run', rule: 'R1', note: '수동 TC(자동 실행 대상 아님)' };
  if (!tests.length) return { result: 'Blocked', rule: 'R4', note: ctx.runInterrupted ? '실행 중단으로 결과 없음' : '결과 없음(테스트를 찾지 못함)' };
  if (tests.length > 1) return { result: 'Blocked', rule: 'R4', note: `같은 TC 제목의 테스트가 ${tests.length}개` };
  const t = tests[0];
  const ann = t.annotations ?? [];
  const results = t.results ?? [];
  if (!results.length) return { result: 'Blocked', rule: 'R3', note: '실행 기록 없음(중단으로 시작하지 못함)' };

  const verdicts = results.map(r => attemptVerdict(r.status));
  const knownFail = t.expectedStatus === 'failed';
  // 의도적인 skip만 Not Run. 그 밖의 skipped(중단·max-failures 등)는 끝나지 않은 실행(R3)
  if (verdicts.every(v => v === 'Not Run')) {
    const skipAnn = ann.find(a => a.type === 'skip' || a.type === 'fixme');
    return skipAnn ? { result: 'Not Run', rule: 'R1', note: `skip: ${skipAnn.description ?? ''}`.trim() }
      : { result: 'Blocked', rule: 'R3', note: '실행되지 않고 건너뜀(중단 추정)' };
  }
  // R5: 처음 실패 후 재실행 통과 → Fail
  if (verdicts.length > 1 && verdicts[0] !== 'Pass' && verdicts.at(-1) === 'Pass') {
    return { result: verdicts[0] === 'Fail' ? 'Fail' : 'Blocked', rule: 'R5', note: `첫 시도 ${results[0].status} 후 재실행 통과: ${firstLine(results[0].error?.message)}` };
  }
  // R2: Fail > Blocked > Pass
  const v = verdicts.includes('Fail') ? 'Fail' : verdicts.includes('Blocked') ? 'Blocked' : 'Pass';
  const last = results.find(r => attemptVerdict(r.status) === v) ?? results.at(-1);
  if (v === 'Blocked') {
    return { result: 'Blocked', rule: 'R3', note: `${last.status}: ${firstLine(last.error?.message) || '끝나지 않은 실행'}` };
  }
  if (v === 'Fail') {
    const msg = firstLine(last.error?.message) || '실패(메시지 없음)';
    // 준비·정리 단계나 서버 연결 실패는 비고 앞에 표시한다(검토 3-2 R5-03). 판정은 R6에 따라 Fail 유지
    const tag = setupTag(last.error?.message);
    if (knownFail) return { result: 'Fail', rule: 'R1', note: `알려진 결함(test.fail): ${tag}${msg}` };
    return { result: 'Fail', rule: 'R1', note: `${tag}${msg}` };
  }
  // 여기부터 Pass 후보
  if (knownFail) {
    // test.fail()인데 본문이 통과함(결과 status는 passed, Playwright는 unexpected로 본다).
    // 결함이 고쳐졌는지 사람이 확인해야 해서 Pass로 두지 않는다(tc/README.md "판정 스크립트 해석")
    return { result: 'Blocked', rule: 'R4', note: 'test.fail 표시인데 본문이 통과함. 결함 수정 여부 확인 필요' };
  }
  const blocked = ann.filter(a => a.type === 'blocked');
  if (blocked.length) return { result: 'Blocked', rule: 'R4', note: blocked.map(a => a.description).join(' / ') };
  const why = checkIntent(tc.id, tc.type, logs, ann);
  if (why) return { result: 'Blocked', rule: 'R4', note: `의도 실행 미확인: ${why}` };
  const r = ann.find(a => a.type === 'rounds');
  return { result: 'Pass', rule: 'R1', note: r ? r.description : '' };
}

// ---------- Playwright JSON 펼치기 ----------
export function flattenSpecs(report) {
  const out = [];
  const walk = (suite) => {
    for (const s of suite.specs ?? []) for (const t of s.tests ?? []) out.push({ title: s.title, file: s.file, ...t });
    for (const c of suite.suites ?? []) walk(c);
  };
  for (const s of report?.suites ?? []) walk(s);
  return out;
}
export const tcOfTitle = (title) => /^(TC-[A-Z]+-\d{3})(?!\d)/.exec(title)?.[1] ?? null;

export function readLogs(runDir, tcId) {
  const p = join(runDir, 'concurrency', `${tcId}.jsonl`);
  if (!existsSync(p)) return [];
  return readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return { _bad: l }; } });
}

export function judgeRun(runDir, tcRows) {
  const reportPath = join(runDir, 'results.json');
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, 'utf8')) : null;
  const meta = existsSync(join(runDir, 'meta.json')) ? JSON.parse(readFileSync(join(runDir, 'meta.json'), 'utf8')) : {};
  const selected = readFileSync(join(runDir, 'selected.txt'), 'utf8').replace(/^﻿/, '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const byTc = new Map();
  for (const t of report ? flattenSpecs(report) : []) {
    const id = tcOfTitle(t.title); if (!id) continue;
    if (!byTc.has(id)) byTc.set(id, []);
    byTc.get(id).push(t);
  }
  const runInterrupted = !report || meta.interrupted === true || (report.errors ?? []).length > 0;
  const rows = [];
  for (const id of selected) {
    const tc = tcRows.find(r => r.ID === id);
    const info = { id, type: tc?.['유형'] ?? '', manual: tc?.['실행 방식'] === '수동' };
    const tests = byTc.get(id) ?? [];
    const j = tc ? judgeTc(info, tests, readLogs(runDir, id), { runInterrupted })
      : { result: 'Blocked', rule: 'R4', note: 'testcases.csv에 없는 ID' };
    const sec = tests.flatMap(t => t.results ?? []).reduce((a, r) => a + (r.duration ?? 0), 0) / 1000;
    rows.push([id, tc?.['제목'] ?? '', tc?.['실행 방식'] ?? '', j.result, j.rule, sec.toFixed(1), j.note]);
  }
  // 실행 범위 대조(검토 3-2 R6-02): 선택한 자동 TC와 실제로 결과가 있는 TC
  const manual = new Set(tcRows.filter(r => r['실행 방식'] === '수동').map(r => r.ID));
  const expected = selected.filter(id => !manual.has(id));
  const ran = [...byTc.keys()].filter(id => byTc.get(id).some(t => (t.results ?? []).some(r => r.status !== 'skipped')));
  const scope = {
    expected: expected.length, ran: ran.length,
    notRun: expected.filter(id => !ran.includes(id)),
    extra: [...byTc.keys()].filter(id => !selected.includes(id)),
  };
  return { rows, report, meta, scope };
}

function main() {
  const runDir = process.argv[2];
  if (!runDir || !existsSync(join(runDir, 'selected.txt'))) {
    console.error('사용: node scripts/judge.mjs <실행 폴더(selected.txt가 있는 곳)>');
    process.exit(2);
  }
  const { rows, meta, scope } = judgeRun(runDir, loadTcs());
  writeFileSync(join(runDir, 'results.csv'), toCsv(['TC', '제목', '실행 방식', '결과', '근거 조항', '소요(초)', '비고'], rows));
  const count = {};
  for (const r of rows) count[r[3]] = (count[r[3]] ?? 0) + 1;
  const notPass = rows.filter(r => r[3] !== 'Pass');
  const md = [
    `# 실행 요약: ${runDir.replace(/\\/g, '/')}`, '',
    `- 선택 TC: ${rows.length}개`,
    `- 결과: ${['Pass', 'Fail', 'Blocked', 'N/A', 'Not Run'].map(k => `${k} ${count[k] ?? 0}`).join(', ')}`,
    meta.elapsedSec != null ? `- 실행 시간: ${meta.elapsedSec.toFixed(1)}초 (${meta.startedAt} ~ ${meta.endedAt}, 종료 코드 ${meta.exitCode})` : '- 실행 시간: 기록 없음',
    `- 실행 범위 대조: 선택한 자동 TC ${scope.expected}개, 결과가 있는 TC ${scope.ran}개, 선택했지만 실행 안 됨 ${scope.notRun.join(', ') || '없음'}, 선택 안 했는데 실행됨 ${scope.extra.join(', ') || '없음'}`,
    '', '## Pass가 아닌 TC', '',
    '| TC | 결과 | 조항 | 비고 |', '|---|---|---|---|',
    ...notPass.map(r => `| ${r[0]} | ${r[3]} | ${r[4]} | ${String(r[6]).replace(/\|/g, '\\|')} |`), '',
  ].join('\n');
  writeFileSync(join(runDir, 'summary.md'), md);
  console.log(md);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
