import { amount } from '@/lib/stock-format';
import { changed, s, stockOf } from '../store';
type R = { ok?: string; error?: string };
const t = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const num = (x: string, u: string) => Math.round(Number(x.replace(',', '.')) * (u === 'each' ? 1 : 1000));
export async function addStock(_: R, f: FormData): Promise<R> { const name = t(f, 'name'), unit = t(f, 'unit'), qty = num(t(f, 'qty') || '0', unit), lowAt = num(t(f, 'low') || '0', unit); if (stockOf(name)) return { error: `${name} is already on your list.` }; if (!(qty >= 0) || !(lowAt >= 0)) return { error: 'Enter a number.' }; s.stock = [...s.stock, { id: name, name, unit, qty, lowAt, last: '' }]; changed(); return { ok: `${name} added` }; }
export async function moveItem(id: string, _: R, f: FormData): Promise<R> { const x = stockOf(id), n = num(t(f, 'n'), x.unit), what = t(f, 'what'); if (!(n >= 0)) return { error: `${x.name}: enter a number.` }; const qty = what === 'count' ? n : x.qty + (what === 'in' ? n : -n); s.stock = s.stock.map((y) => (y.id === id ? { ...y, qty, last: `${{ in: 'Delivery', waste: 'Wasted', count: 'Counted' }[what]}, by you, just now` } : y)); changed(); return { ok: `${x.name}: ${amount(qty, x.unit)} in stock` }; }
export async function saveRecipe(_: R, f: FormData): Promise<R> { const meal = t(f, 'meal'), item = t(f, 'item'), qty = Math.round(Number(t(f, 'n').replace(',', '.'))); if (!(qty > 0)) return { error: 'Enter how much one meal uses.' }; s.recipe = [...s.recipe.filter((r) => r.id !== `${meal}|${item}`), { id: `${meal}|${item}`, meal, item, qty }]; changed(); return { ok: `Saved for ${meal}` }; }
export async function dropRecipe(id: string) { s.recipe = s.recipe.filter((r) => r.id !== id); changed(); return {}; }
export async function dropStock(id: string) { s.stock = s.stock.filter((x) => x.id !== id); s.recipe = s.recipe.filter((r) => r.item !== id); changed(); return {}; }
