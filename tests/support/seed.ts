// docs/release/v1-run.md 4장 초기 상품 (id 순서 = 등록순)
export const PRODUCTS: { id: number; name: string; category: string; price: number; stock: number }[] = [
  { id: 1, name: '베이직 반팔 티셔츠', category: '의류', price: 12000, stock: 50 },
  { id: 2, name: 'Denim Jacket', category: '의류', price: 45000, stock: 20 },
  { id: 3, name: '린넨 셔츠', category: '의류', price: 29000, stock: 15 },
  { id: 4, name: '와이드 슬랙스', category: '의류', price: 32000, stock: 0 },
  { id: 5, name: '후드 집업', category: '의류', price: 39000, stock: 12 },
  { id: 6, name: 'Wool Socks', category: '의류', price: 5000, stock: 100 },
  { id: 7, name: '캔버스 토트백', category: '잡화', price: 18000, stock: 30 },
  { id: 8, name: '가죽 카드지갑', category: '잡화', price: 25000, stock: 1 },
  { id: 9, name: 'Leather Belt', category: '잡화', price: 22000, stock: 25 },
  { id: 10, name: '볼캡', category: '잡화', price: 15000, stock: 40 },
  { id: 11, name: 'Silver Ring', category: '잡화', price: 50000, stock: 8 },
  { id: 12, name: '장우산', category: '잡화', price: 9000, stock: 60 },
  { id: 13, name: '머그컵', category: '생활', price: 8000, stock: 80 },
  { id: 14, name: 'Scented Candle', category: '생활', price: 15000, stock: 35 },
  { id: 15, name: '극세사 수건', category: '생활', price: 1000, stock: 200 },
  { id: 16, name: '텀블러', category: '생활', price: 19000, stock: 45 },
  { id: 17, name: 'Desk Lamp', category: '생활', price: 35000, stock: 10 },
  { id: 18, name: '쿠션 커버', category: '생활', price: 11000, stock: 50 },
  { id: 19, name: '유리 밀폐용기 세트', category: '생활', price: 26000, stock: 20 },
  { id: 20, name: '미니 가습기', category: '생활', price: 31000, stock: 15 },
];
export const ids = (items: { id: number }[]) => items.map(i => i.id);
