// scripts/sum-time-log.mjs 자가 검증(checklists/03-before-batch-run.md 1번).
// 결과를 아는 입력으로 합계·오류를 확인하고 표를 출력한다. 하나라도 다르면 종료 코드 1.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const H = '날짜,단계,작업,시작,종료,전체(분),사람 개입(분),대기·실행(분),수동 예상(분),비고';
const dir = mkdtempSync(join(tmpdir(), 'sum-time-log-'));
const script = new URL('./sum-time-log.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

// expect: { total, wait, blank } 또는 { error: 정규식 }
const cases = [
  ['정상 2행', [H, 'd,1,a,10:00,10:10,10,,5,,', 'd,2,b,11:00,11:05,5,,1,,'], {}, { total: 15, wait: 6, blank: 0 }],
  ['비고에 따옴표 안 쉼표', [H, 'd,1,"a, b",10:00,10:10,10,,2,,"x, y, z"'], {}, { total: 10, wait: 2, blank: 0 }],
  ['비고에 "" 이스케이프', [H, 'd,1,a,10:00,10:03,3,,,,"말한 ""그것"", 끝"'], {}, { total: 3, wait: 0, blank: 1 }],
  ['대기 빈 칸은 0이 아니라 빈 칸으로 셈', [H, 'd,1,a,10:00,10:10,10,,,,', 'd,1,b,10:20,10:30,10,,0,,'], {}, { total: 20, wait: 0, blank: 1 }],
  ['경계: 전체 0분', [H, 'd,1,a,10:00,10:00,0,,0,,'], {}, { total: 0, wait: 0, blank: 0 }],
  ['큰 수: 600분', [H, 'd,1,a,00:00,10:00,600,,120,,'], {}, { total: 600, wait: 120, blank: 0 }],
  ['소수 대기 2.5', [H, 'd,1,a,10:00,10:10,10,,2.5,,'], {}, { total: 10, wait: 2.5, blank: 0 }],
  ['음수 전체 → 오류', [H, 'd,1,a,10:10,10:00,-10,,,,'], {}, { error: /숫자가 아님/ }],
  ['음수 대기 → 오류', [H, 'd,1,a,10:00,10:10,10,,-1,,'], {}, { error: /숫자가 아님/ }],
  ['쉼표 포함 "1,000" → 오류', [H, 'd,1,a,10:00,10:10,"1,000",,,,'], {}, { error: /숫자가 아님/ }],
  ['단위 포함 "5분" → 오류', [H, 'd,1,a,10:00,10:10,10,,5분,,'], {}, { error: /숫자가 아님/ }],
  ['전체 빈 칸 → 오류', [H, 'd,1,a,10:00,10:10,,,,,'], {}, { error: /빈 칸/ }],
  ['전체 ≠ 시작~종료 → 오류', [H, 'd,1,a,10:00,10:10,11,,,,'], {}, { error: /시작~종료/ }],
  ['BOM·CRLF', ['﻿' + H, 'd,1,a,10:00,10:10,10,,1,,'], { crlf: true }, { total: 10, wait: 1, blank: 0 }],
  ['--until 중간 단계(같은 단계 여러 행은 마지막 행까지)', [H, 'd,1,a,10:00,10:10,10,,,,', 'd,2,b,11:00,11:05,5,,,,', 'd,2,c,12:00,12:01,1,,,,', 'd,3,c,13:00,13:30,30,,,,'], { until: '2' }, { total: 16, wait: 0, blank: 3 }],
  ['--until 없는 단계 → 오류', [H, 'd,1,a,10:00,10:10,10,,,,'], { until: '9' }, { error: /단계 없음/ }],
];

let bad = 0;
const out = ['| # | 입력 | 기대 | 실제 | 일치 |', '|---|---|---|---|---|'];
cases.forEach(([name, lines, opt, exp], i) => {
  const f = join(dir, `c${i + 1}.csv`);
  writeFileSync(f, lines.join(opt.crlf ? '\r\n' : '\n') + (opt.crlf ? '\r\n' : '\n'));
  const argv = [script, '--file', f, ...(opt.until ? ['--until', opt.until] : [])];
  let actual;
  try {
    const s = execFileSync(process.execPath, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const m = s.match(/\| 합계 \| \d+ \| ([\d.]+) \| ([\d.]+) \| (\d+) \|/);
    actual = m ? { total: +m[1], wait: +m[2], blank: +m[3] } : { error: '합계 줄 없음' };
  } catch (e) {
    actual = { error: (String(e.stderr).match(/Error: (.*)/) || [, '오류'])[1] };
  }
  const ok = exp.error ? typeof actual.error === 'string' && exp.error.test(actual.error)
    : actual.total === exp.total && actual.wait === exp.wait && actual.blank === exp.blank;
  if (!ok) bad++;
  const fmt = (o) => (o.error ? `오류(${o.error})` : `전체 ${o.total} / 대기 ${o.wait} / 빈 칸 ${o.blank}`);
  out.push(`| ${i + 1} | ${name} | ${exp.error ? `오류 ${exp.error.source}` : fmt(exp)} | ${fmt(actual)} | ${ok ? '예' : '**아니오**'} |`);
});
console.log(out.join('\n'));
console.log(`\n${cases.length}건 중 불일치 ${bad}`);
process.exit(bad ? 1 : 0);
