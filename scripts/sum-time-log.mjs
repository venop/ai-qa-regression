// docs/time-log.csv의 "전체(분)"·"대기·실행(분)"을 단계별로 합산한다.
// 사용: node scripts/sum-time-log.mjs [--until <단계>] [--file <csv>]   (예: --until 9-2 → 그 단계 행까지만)
// 자가 검증: node scripts/selfcheck-sum-time-log.mjs (docs/selfcheck/10-1-sum-time-log.md)
// 출력: 마크다운 표(단계별 행 수·전체 합·대기·실행 합·빈 칸 수)와 총합.
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const untilIdx = args.indexOf('--until');
const until = untilIdx >= 0 ? args[untilIdx + 1] : null;

// 따옴표 안의 쉼표·따옴표("")를 처리하는 CSV 파서
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((f) => f !== '')) rows.push(row); }
  return rows;
}

// 빈 칸은 null, 숫자가 아니면 오류(조용히 0으로 바꾸지 않는다)
function num(v, where) {
  if (v === undefined || v.trim() === '') return null;
  if (!/^\d+(\.\d+)?$/.test(v.trim())) throw new Error(`숫자가 아님: ${where} "${v}"`);
  return Number(v.trim());
}

const fileIdx = args.indexOf('--file'); // 자가 검증용 입력 파일
const file = fileIdx >= 0 ? args[fileIdx + 1] : new URL('../docs/time-log.csv', import.meta.url);
const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
const [header, ...data] = parseCsv(text);
const col = (name) => { const i = header.indexOf(name); if (i < 0) throw new Error(`열 없음: ${name}`); return i; };
const iStage = col('단계'), iTotal = col('전체(분)'), iWait = col('대기·실행(분)'), iStart = col('시작'), iEnd = col('종료');

let rows = data;
if (until) {
  const last = rows.map((r) => r[iStage]).lastIndexOf(until);
  if (last < 0) throw new Error(`--until 단계 없음: ${until}`);
  rows = rows.slice(0, last + 1);
}

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const stages = new Map();
let total = 0, wait = 0, waitBlank = 0;
rows.forEach((r, n) => {
  const where = `${n + 2}행`;
  const t = num(r[iTotal], where);
  if (t === null) throw new Error(`전체(분) 빈 칸: ${where}`);
  // 전체(분)이 시작~종료와 맞는지 대조
  const diff = toMin(r[iEnd]) - toMin(r[iStart]);
  if (diff !== t) throw new Error(`전체(분) ${t} ≠ 시작~종료 ${diff}: ${where}`);
  const w = num(r[iWait], where);
  const s = stages.get(r[iStage]) ?? { rows: 0, total: 0, wait: 0, waitBlank: 0 };
  s.rows++; s.total += t;
  if (w === null) s.waitBlank++; else s.wait += w;
  stages.set(r[iStage], s);
  total += t;
  if (w === null) waitBlank++; else wait += w;
});

console.log(`대상: ${fileIdx >= 0 ? file : 'docs/time-log.csv'} ${rows.length}행${until ? ` (단계 ${until}까지)` : ''}`);
console.log('');
console.log('| 단계 | 행 수 | 전체(분) 합 | 대기·실행(분) 합 | 대기·실행 빈 칸 |');
console.log('|---|---|---|---|---|');
for (const [k, s] of stages) console.log(`| ${k} | ${s.rows} | ${s.total} | ${s.wait} | ${s.waitBlank} |`);
console.log(`| 합계 | ${rows.length} | ${total} | ${wait} | ${waitBlank} |`);
