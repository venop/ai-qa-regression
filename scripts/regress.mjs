#!/usr/bin/env node
// 고른 TC만 Playwright로 실행하고 judge.mjs로 TC별 판정까지 만든다.
// 사용:
//   node scripts/regress.mjs --list all --stage 3-2 --label full
//   node scripts/regress.mjs --list TC-PRD-001,TC-ORD-009 --stage 3-2 --label pilot
//   node scripts/regress.mjs --list lists/selected.txt --stage 7 --label selected [--reuse] [--exclude TC-ORD-017]
// --list: all(수동 포함 전체. 수동은 judge가 Not Run) | 쉼표로 나눈 TC ID | TC ID가 한 줄에 하나인 파일(# 주석 허용)
// --reuse: 이미 띄운 서버 사용(REUSE_SERVER=1). 기본은 포트가 비어 있는지 확인하고 webServer로 새로 띄운다
// 출력: reports/<stage>/<label>-<YYYYMMDD-HHMMSS>/ (selected.txt, meta.json, run.log, results.json, results.csv, summary.md)
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, createWriteStream, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';
import { loadTcs } from './judge.mjs';

function args() {
  const a = process.argv.slice(2), o = { list: null, stage: null, label: 'run', reuse: false, exclude: [] };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--list') o.list = a[++i];
    else if (a[i] === '--stage') o.stage = a[++i];
    else if (a[i] === '--label') o.label = a[++i];
    else if (a[i] === '--exclude') o.exclude = a[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (a[i] === '--reuse') o.reuse = true;
    else if (a[i] === '--note') o.note = a[++i];
    else { console.error(`알 수 없는 인자: ${a[i]}`); process.exit(2); }
  }
  if (!o.list || !o.stage) { console.error('--list와 --stage가 필요합니다'); process.exit(2); }
  if (!/^[\w.-]+$/.test(o.stage) || !/^[\w.-]+$/.test(o.label)) { console.error('--stage·--label은 영문·숫자·-_. 만'); process.exit(2); }
  return o;
}

const stamp = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

function portBusy(port) {
  return new Promise((res) => {
    const s = net.connect({ port, host: '127.0.0.1' });
    s.once('connect', () => { s.destroy(); res(true); });
    s.once('error', () => res(false));
    s.setTimeout(1500, () => { s.destroy(); res(false); });
  });
}

/** 테스트 파일에 있는 TC 제목 ID 목록 */
function implementedIds() {
  const ids = new Set();
  for (const f of readdirSync('tests').filter(f => f.endsWith('.spec.ts'))) {
    for (const m of readFileSync(join('tests', f), 'utf8').matchAll(/^test(?:\.\w+)?\(\s*'(TC-[A-Z]+-\d{3})(?!\d)/gm)) ids.add(m[1]);
  }
  return ids;
}

async function main() {
  const o = args();
  const tcs = loadTcs();
  const all = tcs.map(r => r.ID);
  let ids;
  if (o.list === 'all') ids = all;
  else if (existsSync(o.list)) ids = readFileSync(o.list, 'utf8').replace(/^﻿/, '').split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(Boolean);
  else ids = o.list.split(',').map(s => s.trim()).filter(Boolean);
  // --exclude도 --list처럼 검사한다(검토 3-2 R6-03): 모르는 ID·중복·목록에 없는 ID면 실행하지 않음
  const exDup = o.exclude.filter((id, i) => o.exclude.indexOf(id) !== i);
  const exUnknown = o.exclude.filter(id => !all.includes(id));
  const exNotListed = o.exclude.filter(id => all.includes(id) && !ids.includes(id));
  if (exDup.length || exUnknown.length || exNotListed.length) {
    console.error(`--exclude 오류: 중복 ${exDup.join(',') || '없음'} / 모르는 ID ${exUnknown.join(',') || '없음'} / 목록에 없는 ID ${exNotListed.join(',') || '없음'}`);
    process.exit(2);
  }
  ids = ids.filter(id => !o.exclude.includes(id));
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  const unknown = ids.filter(id => !all.includes(id));
  if (dup.length || unknown.length) { console.error(`중복 ${dup.join(',') || '없음'} / 모르는 ID ${unknown.join(',') || '없음'}`); process.exit(2); }
  if (!ids.length) { console.error('선택한 TC가 없습니다'); process.exit(2); }
  // 초기 쿠폰 만료일(v1-run.md 3장 2027-12-31) 이후에는 시계를 고정하지 않는 쿠폰 TC가 날짜 때문에 실패한다(검토 3-2 R4-01)
  const todayKst = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  if (todayKst > '2027-12-31') console.warn(`경고: 오늘(KST ${todayKst})이 초기 쿠폰 만료일 2027-12-31 이후입니다. tc/README.md "실행 날짜" 참고`);

  const manual = new Set(tcs.filter(r => r['실행 방식'] === '수동').map(r => r.ID));
  const impl = implementedIds();
  const toRun = ids.filter(id => !manual.has(id));
  const missing = toRun.filter(id => !impl.has(id));
  if (missing.length) console.warn(`경고: 테스트가 없는 TC ${missing.join(',')} → judge에서 Blocked`);

  const port = Number(process.env.PORT ?? 3000);
  if (!o.reuse && await portBusy(port)) { console.error(`포트 ${port}이 사용 중입니다. 남은 서버를 끄거나 --reuse를 쓰세요`); process.exit(3); }

  const runDir = join('reports', o.stage, `${o.label}-${stamp()}`);
  if (existsSync(runDir)) { console.error(`이미 있는 폴더: ${runDir}`); process.exit(2); }
  mkdirSync(runDir, { recursive: true });
  writeFileSync(join(runDir, 'selected.txt'), ids.join('\n') + '\n');

  const meta = { stage: o.stage, label: o.label, selected: ids.length, toRun: toRun.length, manual: ids.filter(id => manual.has(id)), reuse: o.reuse, note: o.note ?? null, startedAt: new Date().toISOString() };
  const startMs = performance.now();
  let exitCode = null, interrupted = false;
  if (toRun.length) {
    // Playwright는 "프로젝트 파일 describe 제목"을 공백으로 이은 문자열에 grep을 적용한다. 앞뒤 경계를 둬서
    // 다른 테스트 제목 안에 선택한 ID가 들어 있어도 걸리지 않게 한다(검토 3-2 R6-01)
    const grep = `(?:^|\\s)(?:${toRun.join('|')})(?=\\s|$)`;
    const cli = resolve('node_modules', '@playwright', 'test', 'cli.js');
    const cmd = [cli, 'test', '--grep', grep, '--reporter=list,json'];
    meta.command = `node ${cmd.slice(0, 3).join(' ')} <grep ${toRun.length}개> --reporter=list,json`;
    const log = createWriteStream(join(runDir, 'run.log'));
    const child = spawn(process.execPath, cmd, {
      env: { ...process.env, RUN_DIR: runDir, PLAYWRIGHT_JSON_OUTPUT_NAME: join(runDir, 'results.json'), REUSE_SERVER: o.reuse ? '1' : '', FORCE_COLOR: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false });
    const stop = () => { interrupted = true; child.kill('SIGINT'); };
    process.once('SIGINT', stop);
    exitCode = await new Promise((res) => child.on('close', (c, sig) => res(c ?? sig)));
    log.end();
  }
  meta.endedAt = new Date().toISOString();
  meta.elapsedSec = (performance.now() - startMs) / 1000;
  meta.exitCode = exitCode;
  meta.interrupted = interrupted || (toRun.length > 0 && !existsSync(join(runDir, 'results.json')));
  writeFileSync(join(runDir, 'meta.json'), JSON.stringify(meta, null, 2));

  // 판정
  const j = spawn(process.execPath, [resolve('scripts', 'judge.mjs'), runDir], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = ''; j.stdout.on('data', d => out += d);
  await new Promise(r => j.on('close', r));
  const line = out.split('\n').find(l => l.startsWith('- 결과:')) ?? '';
  console.log(`실행 폴더: ${runDir}\n${line}\n- 실행 시간: ${meta.elapsedSec.toFixed(1)}초, 종료 코드 ${exitCode}${meta.interrupted ? ' (중단)' : ''}\n- 요약: ${join(runDir, 'summary.md')}`);
}

main();
