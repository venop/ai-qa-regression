// supp9-out.txt에서 증거 발췌를 만든다(손으로 옮겨 적지 않는다). 줄 번호는 supp9-out.txt 기준(1부터).
// 사용: node docs/runs/9-supplement/make-evidence.mjs   (저장소 루트에서)
import fs from 'node:fs';
const src = 'docs/runs/9-supplement/supp9-out.txt';
const L = fs.readFileSync(src, 'utf8').split('\n');
const head = ['# 9-2 봉인 전 보완 실행 출력 발췌 (2026-12-10, mini-shop v2, TEST_MODE=1, 포트 3000, API만)',
  `# 원본: ${src} (스크립트 docs/runs/9-supplement/supp9.mjs). 7·8단계 판정과 별개. 앞의 숫자는 원본 줄 번호`];
const pick = (title, ranges) => [...head, title, ...ranges.flatMap(([a, b = a]) => L.slice(a - 1, b).map((s, i) => `${a + i}: ${s}`))].join('\n') + '\n';
const files = {
  'docs/evidence/9-B07-1-point-limit-odd-discount.txt': pick(
    '## 주장: quote 포인트 한도(pointLimit)가 합계 33,336 + 정률(할인 3,333)에서 15,002(기대 15,001)이고, 같은 실행의 다른 합계·쿠폰에서는 기대와 같다. 일반 50,000P, id15×1',
    [[3, 4], [6], [48, 49], [51], [57, 58], [60], [66, 67], [69], [75, 76], [78], [84, 85], [87]]),
  'docs/evidence/9-B04-2-order-limit-plus1.txt': pick(
    '## 주장: 주문 API가 쿠폰 적용 후 한도 + 1P 주문을 201로 받는다(정액 20,001, 정률 33,336·49,999·50,000·50,001). 각 주문은 reset 뒤 새 주문서',
    [[48], [55], [57], [64], [66], [73], [75], [82], [84], [91]]),
  'docs/evidence/9-B06-2-cancel-restore-rate-1234.txt': pick(
    '## 주장: 정률 쿠폰 + 1,234P(상품 2종) 주문을 취소하면 만료 전(23:59:59)·만료 뒤(00:00:00) 모두 보유 포인트가 3,766 그대로다(복원 안 됨). 재취소 뒤에도 같다',
    [[94, 97], [100], [102], [106], [108], [112, 115], [118], [120], [124], [126]]),
};
for (const [f, s] of Object.entries(files)) { fs.writeFileSync(f, s); console.log('wrote', f, s.split('\n').length - 1, 'lines'); }
