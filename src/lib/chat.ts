// The WhatsApp helper: reads what a customer typed and decides what to answer.
// Nothing here sends or saves anything, so the same rules run for real chats, the owner's try-out and the tests.
import { rand } from './format';
import type { Menu, MenuMeal } from './menu';
import { MAX_QTY, priceLine } from './pricing';

export type ChatLine = { itemId: string; qty: number; optionIds: string[] };
/** "list" is the numbering the customer last saw, so a number still means the same meal if the menu changes. */
export type Chat = { list: string[]; lines: ChatLine[]; asking: ChatLine[]; greeted?: boolean };
export type Shop = {
  name: string; menu: Menu; phone: string; address: string; open: string;
  /** Whether this kitchen takes online orders right now, or for later. */
  taking: boolean;
  minCents: number; delivery: boolean; collection: boolean; link: string; site: string;
  /** The sender's latest order, in words, or null when we cannot find one. */
  order: string | null;
};
export type Answer = { chat: Chat; say: string; done?: boolean };

export const newChat = (): Chat => ({ list: [], lines: [], asking: [] });
const LONGEST = 25, MOST_LINES = 25;

const clean = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const numbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 };
const filler = /^(?:(?:hi|hello|hey|please|pls|plz|and|also|then|can i (?:get|have|order)|could i (?:get|have)|may i have|i want|i would like|id like|i will have|ill have|i need|ill take|give me|gimme|get me|add|order|just|with|the|some|number|no|of) )+/;
const tail = /(?: (?:please|pls|plz|thanks|thank you|asap|now))+$/;
const strip = (s: string) => clean(s).replace(filler, '').replace(tail, '').replace(/^(?:the|some|of) /, '');
const has = (said: string, ...words: string[]) => words.includes(said);

/** One letter wrong, missing, extra or two swapped still counts for longer words. */
function near(a: string, b: string): boolean {
  if (a === b) return true;
  const one = (x: string) => x.replace(/(?:es|s)$/, '');
  if (a.length > 2 && one(a) === one(b)) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0;
  while (a[i] === b[i] && i < a.length) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** The things whose name fits best. More than one means we have to ask. */
function find<T extends { name: string }>(said: string, from: T[]): T[] {
  const want = said.split(' ').filter((w) => !['with', 'and', 'the', 'of', 'a'].includes(w));
  if (!want.length) return [];
  const exact = from.filter((x) => clean(x.name) === said);
  if (exact.length) return exact;
  let best = 0, out: T[] = [];
  for (const x of from) {
    const name = clean(x.name).split(' ').filter((w) => !['with', 'and', 'the', 'of', 'a'].includes(w));
    if (!want.every((w) => name.some((n) => near(w, n)))) continue;
    const score = want.length / name.length;
    if (score > best) { best = score; out = [x]; } else if (score === best) out.push(x);
  }
  // "Double" fits both "Double smash" and "Double smash meal", so the shorter one is a guess worth making only when it is the whole name.
  return best === 1 ? out : from.filter((x) => want.every((w) => clean(x.name).split(' ').some((n) => near(w, n))));
}

const meals = (s: Shop) => s.menu.flatMap((c) => c.items);
const inStock = (s: Shop) => meals(s).filter((m) => m.available);
const price = (m: MenuMeal) => `${m.name} ${m.groups.some((g) => g.min > 0 && g.options.every((o) => !o.available || o.priceCents > 0)) ? 'from ' : ''}${rand(m.priceCents)}`;

function menuText(s: Shop, chat: Chat, only?: string): string {
  chat.list = inStock(s).map((m) => m.id);
  if (!chat.list.length) return `The menu is empty right now. Please call us on ${s.phone}.`;
  const no = new Map(chat.list.map((id, i) => [id, i + 1]));
  const sections = s.menu.map((c) => ({ ...c, items: c.items.filter((i) => i.available) })).filter((c) => c.items.length);
  const how = 'Reply with a number to add it, like *1* or *1 x2*. You can also type the name.';
  if (chat.list.length > LONGEST && !only) return `*${s.name} menu*\n\n${sections.map((c) => `• ${c.name} (${c.items.length})`).join('\n')}\n\nType a section to see it, like *${sections[0]!.name}*, or type the meal you want.\nSee it all with photos: ${s.site}`;
  return `${sections.filter((c) => !only || c.id === only).map((c) => `*${c.name}*\n${c.items.map((m) => `${no.get(m.id)}. ${price(m)}`).join('\n')}`).join('\n\n')}\n\n${how}`;
}

/** Drops anything that sold out or changed since it was added. */
function priced(s: Shop, lines: ChatLine[]) {
  const by = new Map(meals(s).map((m) => [m.id, m]));
  const good: { line: ChatLine; text: string; cents: number }[] = [], gone: string[] = [];
  for (const line of lines) {
    const item = by.get(line.itemId);
    try {
      const p = priceLine(item!, line.optionIds, line.qty);
      good.push({ line, text: `${line.qty} x ${item!.name}${p.options.length ? ` (${p.options.map((o) => o.name).join(', ')})` : ''}, ${rand(p.lineCents)}`, cents: p.lineCents });
    } catch { gone.push(item?.name ?? 'One meal'); }
  }
  return { good, gone, total: good.reduce((t, l) => t + l.cents, 0) };
}
const docket = (s: Shop, chat: Chat) => {
  const p = priced(s, chat.lines);
  chat.lines = p.good.map((g) => g.line);
  const lost = p.gone.length ? `${p.gone.join(' and ')} just sold out, so I took it off.\n\n` : '';
  return { ...p, text: p.good.length ? `${lost}*Your order*\n${p.good.map((l, i) => `${i + 1}. ${l.text}`).join('\n')}\n*Total ${rand(p.total)}*` : `${lost}Your order is empty. Type *menu* to see what we have.` };
};
const next = 'Add more, or type *done* to pay.';

const keyOf = (l: ChatLine) => [l.itemId, ...[...l.optionIds].sort()].join('|');
function put(chat: Chat, line: ChatLine) {
  const same = chat.lines.find((l) => keyOf(l) === keyOf(line));
  if (same) same.qty = Math.min(MAX_QTY, same.qty + line.qty); else chat.lines.push(line);
}

/** The next choice this meal needs. A choice with only one thing left makes itself. */
function choice(s: Shop, line: ChatLine) {
  const item = meals(s).find((m) => m.id === line.itemId);
  if (!item) return null;
  for (const group of item.groups) {
    if (group.min < 1 || group.options.some((o) => line.optionIds.includes(o.id))) continue;
    const options = group.options.filter((o) => o.available);
    if (options.length === group.min) { line.optionIds.push(...options.map((o) => o.id)); continue; }
    return { item, group, options };
  }
  return null;
}
const ask = (q: NonNullable<ReturnType<typeof choice>>, qty: number) => {
  const many = q.group.min > 1 ? `Choose ${q.group.min}` : q.group.max > 1 ? 'Choose one or more' : 'Choose one';
  return `*${q.item.name}${qty > 1 ? ` x${qty}` : ''}*: ${q.group.name}\n${q.options.map((o, i) => `${i + 1}. ${o.name}${o.priceCents ? ` +${rand(o.priceCents)}` : ''}`).join('\n')}\n\n${many} and reply with the number${q.group.max > 1 ? ', like *1, 2*' : ''}. Type *skip* to leave this meal out.`;
};

/** Moves meals into the order until one needs a choice, then asks. */
function settle(s: Shop, chat: Chat): string {
  while (chat.asking.length) {
    const line = chat.asking[0]!, q = choice(s, line);
    if (q && q.options.length >= q.group.min) return ask(q, line.qty);
    chat.asking.shift();
    if (!q) put(chat, line);
  }
  return `${docket(s, chat).text}\n\n${chat.lines.length ? next : ''}`.trim();
}

function pick(said: string, q: NonNullable<ReturnType<typeof choice>>): string[] | string {
  const parts = /^[\d\s]+$/.test(said) ? said.split(/\s+/) : [said];
  const out = new Set<string>();
  for (const p of parts) {
    const hit = /^\d+$/.test(p) ? q.options[+p - 1] : find(strip(p), q.options).length === 1 ? find(strip(p), q.options)[0] : undefined;
    if (!hit) return '';
    out.add(hit.id);
  }
  if (out.size < q.group.min) return `Please choose ${q.group.min}.`;
  if (out.size > q.group.max) return `Please choose at most ${q.group.max}.`;
  return [...out];
}

type Read = { line?: ChatLine; which?: MenuMeal[]; sold?: string };
function readOne(raw: string, s: Shop, chat: Chat): Read {
  const said = strip(raw), all = meals(s), by = new Map(all.map((m) => [m.id, m]));
  if (!said) return {};
  const make = (found: MenuMeal[], qty: number): Read => {
    const left = found.filter((m) => m.available);
    if (!found.length) return {};
    if (!left.length) return { sold: found[0]!.name };
    if (left.length > 1) return { which: left.slice(0, 8) };
    return { line: { itemId: left[0]!.id, qty, optionIds: [] } };
  };
  const whole = all.filter((m) => clean(m.name) === said);
  if (whole.length) return make(whole, 1);
  let m = /^(\d{1,3})(?: ?x ?(\d{1,3}))?$/.exec(said);
  if (m) { const item = by.get(chat.list[+m[1]! - 1] ?? ''); return item ? make([item], +(m[2] ?? 1)) : {}; }
  m = /^x?(\d{1,3}) ?x?(?: of)? (?:the )?(.*[a-z].*)$/.exec(said);
  if (m) { const r = make(find(m[2]!, all), +m[1]!); if (r.line || r.which || r.sold) return r; }
  m = /^(.*[a-z].*?) (?:x ?)?(\d{1,3})x?$/.exec(said);
  if (m) { const r = make(find(m[1]!, all), +m[2]!); if (r.line || r.which || r.sold) return r; }
  m = /^([a-z]+) (.+)$/.exec(said);
  if (m && numbers[m[1]!]) { const r = make(find(m[2]!, all), numbers[m[1]!]!); if (r.line || r.which || r.sold) return r; }
  return make(find(said, all), 1);
}
/** "2 kota, a coke and chips" is three meals, but "chicken and chips" can be one, so the longest name that fits wins. */
function readAll(raw: string, s: Shop, chat: Chat): Read[] {
  return raw.split(/[,;\n+]|\. /).filter((p) => clean(p)).flatMap((p) => {
    const bits = p.split(/\s(?:and|&|plus)\s/i), out: Read[] = [];
    for (let at = 0; at < bits.length;) {
      let end = bits.length, r: Read = {};
      for (; end > at; end--) { r = readOne(bits.slice(at, end).join(' and '), s, chat); if (r.line || r.which || r.sold) break; }
      out.push(r);
      at = Math.max(end, at + 1);
    }
    return out;
  });
}

export function answer(text: string, was: Chat, s: Shop): Answer {
  const chat: Chat = structuredClone(was), said = clean(text), plain = strip(text);
  const hello = !chat.greeted;
  chat.greeted = true;
  const say = (words: string, more: { done?: true } = {}): Answer => ({ chat, say: words, ...more });
  const help = `Type *menu* to order, *order* to see what you have so far, or *status* to check an order. To talk to a person, call ${s.phone}.`;

  if (has(plain, 'person', 'human', 'agent', 'talk to a person', 'speak to someone', 'speak to a person', 'call me') || has(said, 'person', 'human')) return say(`I am an automatic helper. To talk to someone at ${s.name}, please call ${s.phone}.`);
  if (/^(?:status|track|where(?:s| is) my (?:order|food)|is my (?:order|food) ready|my order status|order status|how long|how far is my (?:order|food))\b/.test(said)) return say(s.order ?? `I cannot find an order from the last day for this number. If you used another number, open the link on your receipt or call ${s.phone}.`);
  if (/^(?:hours|open|closed|what time|are you open|you open|when (?:do|are) you|address|location|where are you|directions)\b/.test(said)) return say(`${s.open}${s.address ? `\nWe are at ${s.address}.` : ''}`);
  if (has(said, 'help', 'info')) return say(help);
  if (!s.taking) return say(`Hi, this is ${s.name}. ${s.open} You can see the menu at ${s.site} or call ${s.phone}.`);

  if (has(said, 'clear', 'start over', 'cancel', 'cancel order', 'cancel my order', 'restart', 'reset', 'empty')) { chat.lines = []; chat.asking = []; return say('Okay, your order is empty. Nothing was sent to the kitchen. Type *menu* to start again.'); }
  if (chat.asking.length) {
    const line = chat.asking[0]!, q = choice(s, line);
    if (has(said, 'skip', 'no', 'none', 'leave it', 'back')) { chat.asking.shift(); return say(settle(s, chat)); }
    if (q && !has(said, 'menu', 'done', 'order')) {
      const got = pick(said, q);
      if (typeof got === 'string') return say(`${got || 'I did not get that.'}\n\n${ask(q, line.qty)}`);
      line.optionIds.push(...got);
      return say(settle(s, chat));
    }
    if (q && has(said, 'done', 'order')) return say(ask(q, line.qty));
  }

  const greeting = /^(?:hi|hello|hey|heita|howzit|sawubona|sanibonani|molo|dumela|good (?:morning|afternoon|evening|day)|start)\b(?: (?:there|there please))?$/.test(said);
  if (greeting || has(plain, 'menu', 'the menu', 'see menu', 'see the menu', 'show me the menu', 'send menu', 'price list', 'prices', 'more') || /^menu\b/.test(said)) return say(`${hello || greeting ? `Hi, welcome to ${s.name}. ${s.open}\n\n` : ''}${menuText(s, chat)}`);
  if (has(said, 'order', 'my order', 'cart', 'basket', 'docket', 'total', 'how much')) { const d = docket(s, chat); return say(chat.lines.length ? `${d.text}\n\n${next} To take something off, type *remove 1*.` : d.text); }
  if (/^(?:done|checkout|check out|pay|thats all|that is all|thats it|finish|finished|confirm|yes)\b/.test(said)) {
    const d = docket(s, chat);
    if (!chat.lines.length) return say(d.text);
    if (d.total < s.minCents) return say(`${d.text}\n\nThe smallest order is ${rand(s.minCents)}, so please add ${rand(s.minCents - d.total)} or more.`);
    const how = s.delivery && s.collection ? 'Choose delivery or collection' : s.delivery ? 'Give your delivery address' : 'Choose when to collect';
    return say(`${d.text}\n\n${how} and pay safely here:\n${s.link}\n\nThe kitchen starts once you have paid.`, { done: true });
  }
  const off = /^(?:remove|take off|delete|minus|without) (.+)$/.exec(said);
  if (off) {
    const by = new Map(meals(s).map((m) => [m.id, m]));
    const hit = /^\d+$/.test(off[1]!) ? chat.lines[+off[1]! - 1] : chat.lines.find((l) => l.itemId === find(off[1]!, chat.lines.flatMap((x) => by.get(x.itemId) ?? []))[0]?.id);
    if (!hit) return say(`I could not find that in your order.\n\n${docket(s, chat).text}`);
    chat.lines = chat.lines.filter((l) => l !== hit);
    return say(`Taken off.\n\n${docket(s, chat).text}${chat.lines.length ? `\n\n${next}` : ''}`);
  }
  if (/^(?:thanks|thank you|thank u|thx|ngiyabonga|siyabonga|enkosi|dankie|ok|okay|cool|great|bye)\b/.test(said)) return say(chat.lines.length ? next : 'Thank you. Type *menu* any time you want to order.');

  if (!chat.list.length) chat.list = inStock(s).map((m) => m.id);
  const section = s.menu.filter((c) => c.items.some((i) => i.available)).find((c) => clean(c.name) === plain || clean(c.name) === said);
  if (section) return say(menuText(s, chat, section.id));

  const read = readAll(text.slice(0, 500), s, chat), notes: string[] = [];
  let added = 0;
  for (const r of read) {
    if (r.sold) notes.push(`Sorry, ${r.sold} is sold out.`);
    if (r.which) for (const m of r.which) if (!chat.list.includes(m.id)) chat.list.push(m.id);
    if (r.which) notes.push(`Which one did you mean?\n${r.which.map((m) => `${chat.list.indexOf(m.id) + 1}. ${price(m)}`).join('\n')}`);
    if (!r.line) continue;
    if (r.line.qty < 1 || r.line.qty > MAX_QTY) { notes.push(`I can add 1 to ${MAX_QTY} of a meal. For more, call ${s.phone}.`); continue; }
    if (chat.lines.length + chat.asking.length >= MOST_LINES) { notes.push(`That is a big order. Please call ${s.phone} for the rest.`); break; }
    chat.asking.push(r.line); added++;
  }
  const lost = read.filter((r) => !r.line && !r.which && !r.sold).length;
  if (!added && !notes.length) return say(hello ? `Hi, welcome to ${s.name}. ${s.open}\n\n${menuText(s, chat)}` : `Sorry, I did not understand that. ${help}`);
  if (lost) notes.push(`I did not understand part of that, so please check your order.`);
  return say([...notes, ...(added ? [settle(s, chat)] : [])].join('\n\n'));
}
