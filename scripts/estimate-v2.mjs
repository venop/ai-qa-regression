#!/usr/bin/env node
// 6-1(AI 제안)·6-2(최종 선정): v2 회귀 선정 목록(tc/regression/v2-selected.txt)을 만들고 v1.1 기준선으로 예상 실행 시간을 계산한다.
// 사용: node scripts/estimate-v2.mjs            (목록 파일을 쓰고 요약을 출력)
//       node scripts/estimate-v2.mjs --check    (목록 파일을 쓰지 않고 지금 파일과 같은지만 확인)
// 입력: tc/regression/v2-classification.csv(기존 164개 S/X/E), tc/testcases.csv(비고 "[v2 신규]"), docs/runs/3-3-baseline{1,2}-*.csv
// 판정 로직이 아니다(실행 결과를 판정하지 않음). 숫자의 뜻은 docs/impact/v2-impact.md 6장 "AI 제안"·7장 "최종 선정(사용자)"
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { loadTcs } from './judge.mjs';

const BASE = readdirSync('docs/runs').filter(f => /^3-3-baseline\d-\d{8}-\d{6}\.csv$/.test(f)).sort();
if (BASE.length !== 2) { console.error(`기준선 CSV가 2개가 아님: ${BASE.join(', ')}`); process.exit(2); }
// 기준선 벽시계(meta.json elapsedSec)와 TC별 소요
const runs = BASE.map(f => {
  const rows = loadTcs(`docs/runs/${f}`);
  const meta = JSON.parse(readFileSync(`docs/runs/${f.replace(/\.csv$/, '.meta.json')}`, 'utf8'));
  const sec = Object.fromEntries(rows.map(r => [r.TC, Number(r['소요(초)'])]));
  const sum = Object.values(sec).reduce((a, b) => a + b, 0);
  return { f, sec, wall: meta.elapsedSec, overhead: meta.elapsedSec - sum };
});

const cls = loadTcs('tc/regression/v2-classification.csv');
const tcs = loadTcs();
const newTcs = tcs.filter(t => t['비고'].includes('[v2 신규]'));
const manual = new Set(tcs.filter(t => t['실행 방식'] === '수동').map(t => t.ID));
const S = cls.filter(r => r['분류'] === 'S').map(r => r.TC);
const X = cls.filter(r => r['분류'] === 'X').map(r => r.TC);
const E = cls.filter(r => r.E === 'E').map(r => r.TC);
const USER = cls.filter(r => r['이유'].startsWith('[6-2 사용자]')).map(r => r.TC); // 6-2 최종 선정에서 사용자가 더한 TC
if (cls.length !== 164 || S.length + X.length !== 164) { console.error('분류표가 기존 164개와 맞지 않음'); process.exit(2); }

// 신규 TC의 예상 소요: 절차가 가장 비슷한 기존 TC의 기준선 소요 × 배수(회차 수 비율). 근거는 v2-impact.md
const ANALOG = {
  'TC-CART-023': [['TC-CART-015', 1]], 'TC-CPN-020': [['TC-CPN-016', 4 / 3]], 'TC-PNT-025': [['TC-PNT-021', 2 / 3]],
  'TC-PNT-026': [['TC-PNT-021', 2 / 3]], 'TC-PNT-027': [['TC-PNT-001', 1]], 'TC-PNT-028': [['TC-PNT-004', 1]],
  'TC-PNT-029': [['TC-PNT-009', 2]], 'TC-PNT-030': [['TC-ORD-025', 1]], 'TC-SHP-009': [['TC-SHP-006', 1]],
  'TC-SHP-010': [['TC-SHP-007', 1]], 'TC-SHP-011': [['TC-SHP-008', 0.5]], 'TC-ORD-031': [['TC-CPN-010', 3]],
  'TC-ORD-032': [['TC-PNT-021', 1]], 'TC-CNL-013': [['TC-CPN-013', 1], ['TC-CNL-001', 1]], 'TC-CNL-014': [['TC-COM-002', 1]],
  'TC-CNL-015': [['TC-CNL-006', 1]], 'TC-COM-003': [['TC-COM-001', 0.5]], 'TC-COM-004': [['TC-COM-001', 0.5]],
  'TC-COM-005': [['TC-COM-001', 0.25]], 'TC-COM-006': [['TC-COM-001', 0.5]], 'TC-COM-007': [['TC-COM-001', 0.5]],
};
for (const t of newTcs) if (!(t.ID in ANALOG)) { console.error(`예상 소요 기준 없음: ${t.ID}`); process.exit(2); }

const ORD17 = 'TC-ORD-017';
const est = (run, ids) => ids.reduce((a, id) => a + (id in ANALOG ? ANALOG[id].reduce((b, [k, m]) => b + run.sec[k] * m, 0) : (run.sec[id] ?? 0)), 0);
const selected = [...S, ...newTcs.map(t => t.ID)];
const allAuto = [...cls.map(r => r.TC), ...newTcs.map(t => t.ID)].filter(id => !manual.has(id));

const lines = [
  '# v2 회귀 선정 목록 — 최종 선정(사용자, 6-2). AI 제안(6-1)은 커밋 209a961의 같은 파일. `node scripts/regress.mjs --list tc/regression/v2-selected.txt --stage 7 --label selected`',
  '# 만든 방법: node scripts/estimate-v2.mjs (tc/regression/v2-classification.csv의 S + tc/testcases.csv의 [v2 신규])',
  '# 근거: docs/impact/v2-impact.md 7장. 분류표는 node scripts/make-classification.mjs로 만든다',
  `# 기존 TC 중 선정(S) ${S.length}개 (그중 기대 결과 변경 E ${E.length}개, 6-2 사용자 추가 ${USER.length}개)`,
  ...S.map(id => E.includes(id) ? `${id}  # E` : USER.includes(id) ? `${id}  # 6-2 사용자 추가` : id),
  `# v2 신규 TC ${newTcs.length}개`,
  ...newTcs.map(t => t['비고'].includes('기획 확인 필요') ? `${t.ID}  # 기획 확인 필요 → Not Run(test.skip)` : t.ID === 'TC-ORD-032' ? `${t.ID}  # QV-01 결정(6-2)으로 확정` : t.ID),
];
const text = lines.join('\n') + '\n';
const OUT = 'tc/regression/v2-selected.txt';
if (process.argv.includes('--check')) {
  const same = readFileSync(OUT, 'utf8') === text;
  console.log(same ? `${OUT}: 분류표와 같음` : `${OUT}: 분류표와 다름(사용자가 고쳤거나 분류표가 바뀜)`);
} else writeFileSync(OUT, text);

const pct = (a, b) => `${(a / b * 100).toFixed(1)}%`;
console.log(`기존 TC: S ${S.length} / X ${X.length} (E ${E.length}) → ${pct(S.length, 164)}`);
console.log(`신규 TC: ${newTcs.length} (모두 S)`);
console.log(`합계: 선정 ${selected.length} / 전체 ${164 + newTcs.length} → ${pct(selected.length, 164 + newTcs.length)}`);
console.log(`ORD-017 선정 여부: ${selected.includes(ORD17) ? '선정' : '제외'}`);
for (const r of runs) {
  const selTests = est(r, selected.filter(id => !manual.has(id) && id !== ORD17));
  const allTests = est(r, allAuto.filter(id => id !== ORD17));
  console.log(`${r.f}: 기동 등 고정 ${r.overhead.toFixed(1)}초 | 선정 테스트 합 ${selTests.toFixed(1)}초 → 예상 ${(r.overhead + selTests).toFixed(1)}초 | v2 전체(ORD-017 제외) 테스트 합 ${allTests.toFixed(1)}초 → 예상 ${(r.overhead + allTests).toFixed(1)}초, ORD-017 포함 시 +${r.sec[ORD17].toFixed(1)}초`);
}
