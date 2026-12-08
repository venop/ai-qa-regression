#!/usr/bin/env node
// 실행 결과를 docs/runs/에 바이트 그대로 보관하고 SHA-256을 기록한다(tc/README.md "실행 결과 보관").
// 사용: node scripts/keep-run.mjs reports/<단계>/<label>-<YYYYMMDD-HHMMSS>
// 보관하는 것(이름 <단계>-<label>-<시각>):
//   results.csv          → docs/runs/<이름>.csv
//   meta.json            → docs/runs/<이름>.meta.json
//   concurrency/*.jsonl  → docs/runs/concurrency/<이름>/   (동시성·연타·대량 TC의 회차 로그)
// docs/runs/SHA256SUMS에 "<해시>  <보관 경로>"를 추가한다(sha256sum -c 형식). 원본 해시와 보관본 해시가 다르면 중단.
// 보관 경로에 다른 내용의 파일이 이미 있으면 덮어쓰지 않고 중단한다. 같은 해시가 다른 경로에 있으면 알린다(증거 중복 확인).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, appendFileSync } from 'node:fs';
import { join, basename, dirname, relative } from 'node:path';

const runDir = process.argv[2];
if (!runDir || !existsSync(join(runDir, 'results.csv'))) { console.error('사용: node scripts/keep-run.mjs <실행 폴더(results.csv가 있는 곳)>'); process.exit(2); }
const stage = basename(dirname(runDir)), label = basename(runDir);
const name = `${stage}-${label}`;
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const posix = (p) => p.replace(/\\/g, '/');
const SUMS = 'docs/runs/SHA256SUMS';

const pairs = [[join(runDir, 'results.csv'), `docs/runs/${name}.csv`]];
if (existsSync(join(runDir, 'meta.json'))) pairs.push([join(runDir, 'meta.json'), `docs/runs/${name}.meta.json`]);
const cdir = join(runDir, 'concurrency');
if (existsSync(cdir)) for (const f of readdirSync(cdir).filter(f => f.endsWith('.jsonl')).sort()) pairs.push([join(cdir, f), `docs/runs/concurrency/${name}/${f}`]);

const sums = existsSync(SUMS) ? readFileSync(SUMS, 'utf8').split('\n').filter(Boolean).map(l => { const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(l); return m ? { hash: m[1], path: m[2] } : null; }).filter(Boolean) : [];
const out = [];
let bad = 0;
for (const [src, dst] of pairs) {
  const h = sha(src);
  const listed = sums.find(s => s.path === dst);
  if (existsSync(dst)) {
    const hd = sha(dst);
    if (hd !== h) { console.error(`중단: ${dst}가 이미 있고 원본과 다름 (원본 ${h.slice(0, 12)}…, 보관본 ${hd.slice(0, 12)}…)`); bad++; continue; }
  } else {
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(src, dst);
  }
  const hc = sha(dst);
  if (hc !== h) { console.error(`중단: 복사 후 해시 다름 ${dst}`); bad++; continue; }
  if (listed && listed.hash !== h) { console.error(`중단: SHA256SUMS의 ${dst} 해시가 다름`); bad++; continue; }
  const dupOther = sums.filter(s => s.hash === h && s.path !== dst).map(s => s.path);
  if (!listed) { appendFileSync(SUMS, `${h}  ${dst}\n`); sums.push({ hash: h, path: dst }); }
  out.push({ src: posix(relative('.', src)), dst, sha256: h, same: true, alreadyListed: !!listed, duplicateOf: dupOther });
}
for (const o of out) console.log(`${o.same ? '같음' : '다름'} ${o.sha256.slice(0, 16)}… ${o.src} → ${o.dst}${o.alreadyListed ? ' (이미 기록됨)' : ''}${o.duplicateOf.length ? ` [같은 내용: ${o.duplicateOf.join(', ')}]` : ''}`);
console.log(`보관 ${out.length}개, 문제 ${bad}개`);
process.exit(bad ? 1 : 0);
