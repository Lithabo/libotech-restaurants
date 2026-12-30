import { describe, expect, it } from 'vitest';
import { answer, newChat, type Chat, type Shop } from '@/lib/chat';

const opt = (name: string, priceCents = 0, available = true) => ({ id: `o-${name}`, name, priceCents, available });
const item = (name: string, priceCents: number, groups: Shop['menu'][0]['items'][0]['groups'] = [], available = true) => ({ id: name, name, description: '', priceCents, imageId: null, available, groups });
const heat = { id: 'heat', name: 'Heat', min: 1, max: 1, options: [opt('Mild'), opt('Hot'), opt('Extra hot', 500)] };
const menu: Shop['menu'] = [
  { id: 'c1', name: 'Chicken', items: [item('Chicken and chips', 5500, [heat]), item('Chicken and rice', 5900), item('Six hot wings', 7500), item('Twelve hot wings', 13900)] },
  { id: 'c2', name: 'Sides', items: [item('Hot chips', 3000), item('Coleslaw', 2000, [], false)] },
  { id: 'c3', name: 'Drinks', items: [item('Cola 330 ml', 1800), item('Water', 1200)] },
];
const shop: Shop = { name: 'Zo', menu, phone: '031 000 0000', address: '1 Road', open: 'Open now, until 21:00.', taking: true, minCents: 4000, delivery: true, collection: true, link: 'https://z.test/w/abc', site: 'https://z.test', order: null };
const run = (...said: string[]) => { let chat: Chat = newChat(), say = '', done: boolean | undefined; for (const s of said) ({ chat, say, done } = { done: undefined, ...answer(s, chat, shop) }); return { chat, say, done, has: chat.lines.map((l) => `${l.qty} ${l.itemId}`) }; };

describe('the WhatsApp helper', () => {
  it('greets with a numbered menu that leaves out what is sold out', () => {
    const { say } = run('Hi');
    expect(say).toContain('Hi, welcome to Zo. Open now, until 21:00.');
    expect(say).toContain('1. Chicken and chips R55');
    expect(say).toContain('6. Cola 330 ml R18');
    expect(say).not.toContain('Coleslaw');
  });
  it.each([
    ['2', ['1 Chicken and rice']], ['2 x3', ['3 Chicken and rice']], ['2x3', ['3 Chicken and rice']], ['2, 5 x2', ['1 Chicken and rice', '2 Hot chips']],
    ['Can I get 2 chicken and rice and a cola please', ['2 Chicken and rice', '1 Cola 330 ml']], ['two waters', ['2 Water']], ['hot chips x2', ['2 Hot chips']],
    ['cola 330 ml', ['1 Cola 330 ml']], ['3 cola 330 ml', ['3 Cola 330 ml']], ['I want twelve hot wings', ['1 Twelve hot wings']], ['chiken and rice', ['1 Chicken and rice']],
    ['hi, 2 hot chips\n1 water', ['2 Hot chips', '1 Water']],
  ])('understands "%s"', (said, want) => { expect(run('hi', said).has).toEqual(want); });
  it('takes an order in the very first message', () => { expect(run('Hello can I have 2 hot chips').has).toEqual(['2 Hot chips']); });
  it('asks for a choice the kitchen needs, then carries on with the rest', () => {
    const a = run('hi', '2 chicken and chips, 1 water');
    expect(a.say).toContain('*Chicken and chips x2*: Heat');
    expect(a.say).toContain('3. Extra hot +R5');
    expect(a.has).toEqual([]);
    const b = run('hi', '2 chicken and chips, 1 water', '7');
    expect(b.say).toContain('I did not get that.');
    const c = run('hi', '2 chicken and chips, 1 water', 'extra hot');
    expect(c.has).toEqual(['2 Chicken and chips', '1 Water']);
    expect(c.say).toContain('2 x Chicken and chips (Extra hot), R120');
    expect(c.say).toContain('*Total R132*');
    expect(run('hi', '1', 'skip').has).toEqual([]);
  });
  it('asks which meal when more than one fits', () => {
    const a = run('hi', 'hot wings');
    expect(a.say).toContain('Which one did you mean?\n3. Six hot wings R75\n4. Twelve hot wings R139');
    expect(run('hi', 'hot wings', '4').has).toEqual(['1 Twelve hot wings']);
  });
  it('says what is sold out and what it did not understand', () => {
    expect(run('hi', 'coleslaw').say).toBe('Sorry, Coleslaw is sold out.');
    expect(run('hi', 'xylophone').say).toContain('Sorry, I did not understand that.');
    expect(run('hi', '2 water, xylophone').say).toContain('I did not understand part of that');
    expect(run('hi', '99').has).toEqual([]);
    expect(run('hi', '200 water').say).toContain('I can add 1 to 50 of a meal');
    expect(run('hi', '0 water').has).toEqual([]);
  });
  it('shows, changes and empties the order', () => {
    expect(run('hi', '2', '5', 'remove 1').has).toEqual(['1 Hot chips']);
    expect(run('hi', '2', '5', 'remove rice').has).toEqual(['1 Hot chips']);
    expect(run('hi', '2', '2').has).toEqual(['2 Chicken and rice']);
    expect(run('hi', '2', 'cancel').has).toEqual([]);
    expect(run('order').say).toContain('Your order is empty');
  });
  it('gives the link to pay, but not below the smallest order', () => {
    const low = run('hi', 'water', 'done');
    expect(low.done).toBeUndefined();
    expect(low.say).toContain('please add R28 or more');
    const ok = run('hi', '2', 'done');
    expect(ok.done).toBe(true);
    expect(ok.say).toContain('Choose delivery or collection and pay safely here:\nhttps://z.test/w/abc');
    expect(run('done').say).toContain('Your order is empty');
  });
  it('takes off what sold out before paying', () => {
    const { chat } = run('hi', '2', '5');
    const later = { ...shop, menu: menu.map((c) => ({ ...c, items: c.items.map((i) => (i.id === 'Chicken and rice' ? { ...i, available: false } : i)) })) };
    const a = answer('done', chat, later);
    expect(a.say).toContain('Chicken and rice just sold out, so I took it off.');
    expect(a.chat.lines.map((l) => l.itemId)).toEqual(['Hot chips']);
    // Number 5 is still what the customer saw as number 5.
    expect(answer('5', chat, later).chat.lines.find((l) => l.itemId === 'Hot chips')!.qty).toBe(2);
  });
  it('answers about hours, the order and people', () => {
    expect(run('are you open').say).toBe('Open now, until 21:00.\nWe are at 1 Road.');
    expect(run('where is my order').say).toContain('I cannot find an order');
    expect(answer('status', newChat(), { ...shop, order: '*Order 0001*' }).say).toBe('*Order 0001*');
    expect(run('human').say).toContain('please call 031 000 0000');
  });
  it('takes no order when the kitchen is not taking any', () => {
    const a = answer('2 water', newChat(), { ...shop, taking: false, open: 'The kitchen has paused orders for now.' });
    expect(a.chat.lines).toEqual([]);
    expect(a.say).toContain('The kitchen has paused orders for now.');
  });
  it('shows sections first when the menu is long', () => {
    const many = { ...shop, menu: [{ id: 'a', name: 'Burgers', items: Array.from({ length: 20 }, (_, i) => item(`Burger ${String.fromCharCode(65 + i)}`, 5000)) }, { id: 'b', name: 'Pizza', items: Array.from({ length: 20 }, (_, i) => item(`Pizza ${String.fromCharCode(65 + i)}`, 9000)) }] };
    const a = answer('hi', newChat(), many);
    expect(a.say).toContain('• Pizza (20)');
    const b = answer('pizza', a.chat, many);
    expect(b.say).toContain('21. Pizza A R90');
    expect(answer('21', b.chat, many).chat.lines[0]!.itemId).toBe('Pizza A');
  });
});
