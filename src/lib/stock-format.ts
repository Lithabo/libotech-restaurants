/** 2500 g reads as "2.5 kg"; 12 buns read as "12". */
export function amount(qty: number, unit: string): string {
  if (unit === 'each') return String(qty);
  const [small, big] = unit === 'g' ? ['g', 'kg'] : ['ml', 'litres'];
  return Math.abs(qty) >= 1000 ? `${+(qty / 1000).toFixed(2)} ${big}` : `${qty} ${small}`;
}
