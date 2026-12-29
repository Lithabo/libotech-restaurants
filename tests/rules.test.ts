import { instagramName, isWhatsapp, whatsapp } from '@/lib/social';
import { describe, expect, it } from 'vitest';
import { orderTotals, priceLine, voucherDiscount, type ItemData } from '@/lib/pricing';
import { openUntil, slots, type Hours } from '@/lib/hours';
import { signatureOk } from '@/lib/paystack';
import { decrypt, encrypt, hmac512, checkPassword, hashPassword } from '@/lib/crypto';
import { parseRand, rand } from '@/lib/format';

const opt = (id: string, priceCents = 0, available = true) => ({ id, name: id, priceCents, available });
const burger: ItemData = {
  id: 'b', name: 'Burger', priceCents: 7900, available: true,
  groups: [
    { id: 'p', name: 'Patty', min: 1, max: 1, options: [opt('beef'), opt('plant', 1800)] },
    { id: 't', name: 'Toppings', min: 0, max: 2, options: [opt('egg', 1000), opt('bacon', 2200), opt('cheese', 1200), opt('chilli', 900, false)] },
  ],
};

describe('meal prices', () => {
  it('adds toppings and multiplies by quantity', () => {
    expect(priceLine(burger, ['plant', 'egg'], 3)).toMatchObject({ unitCents: 10700, lineCents: 32100 });
  });
  it.each([
    ['a missing required choice', [], 1, /Choose patty/],
    ['two choices where one is allowed', ['beef', 'plant'], 1, /at most 1/],
    ['too many toppings', ['beef', 'egg', 'bacon', 'cheese'], 1, /at most 2/],
    ['a sold-out topping', ['beef', 'chilli'], 1, /sold out/],
    ['an option from another meal', ['beef', 'stranger'], 1, /menu changed/],
    ['the same option twice', ['beef', 'egg', 'egg'], 1, /Check the extras/],
    ['zero of a meal', ['beef'], 0, /between 1 and 50/],
    ['a negative quantity', ['beef'], -2, /between 1 and 50/],
    ['half a meal', ['beef'], 1.5, /between 1 and 50/],
  ])('refuses %s', (_n, ids, qty, msg) => expect(() => priceLine(burger, ids as string[], qty as number)).toThrow(msg as RegExp));
  it('refuses a sold-out meal', () => expect(() => priceLine({ ...burger, available: false }, ['beef'], 1)).toThrow(/sold out/));
});

describe('order totals', () => {
  const base = { voucher: null, points: 0, pointValueCents: 5, deliveryCents: 2500, vatRateBp: 1500 };
  it('shows the VAT already inside the price', () => {
    expect(orderTotals({ ...base, subtotalCents: 32800 })).toMatchObject({ totalCents: 35300, vatCents: 4604, pointsEarned: 328 });
  });
  it('applies the voucher to meals, never to delivery', () => {
    const v = { code: 'X', kind: 'AMOUNT' as const, value: 50000, minSpendCents: 0 };
    expect(orderTotals({ ...base, subtotalCents: 10000, voucher: v })).toMatchObject({ discountCents: 10000, totalCents: 2500 });
  });
  it('uses only as many points as the order needs', () => {
    expect(orderTotals({ ...base, subtotalCents: 1000, points: 9999 })).toMatchObject({ pointsRedeemed: 200, loyaltyCents: 1000, totalCents: 2500 });
  });
  it('respects the minimum spend', () => expect(voucherDiscount({ code: 'X', kind: 'PERCENT', value: 10, minSpendCents: 5000 }, 4999)).toBe(0));
});

describe('opening hours', () => {
  const week: Hours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: 600, closes: weekday === 5 ? 1500 : 1260, closed: weekday === 1 }));
  const sa = (s: string) => new Date(`${s}+02:00`);
  it('opens and closes on South African time', () => {
    expect(openUntil(sa('2026-12-23T09:59'), week, [])).toBeNull();
    expect(openUntil(sa('2026-12-23T10:00'), week, [])).toEqual(sa('2026-12-23T21:00'));
    expect(openUntil(sa('2026-12-23T21:00'), week, [])).toBeNull();
  });
  it('stays open past midnight on Friday', () => {
    expect(openUntil(sa('2026-12-26T00:30'), week, [])).toEqual(sa('2026-12-26T01:00'));
    expect(openUntil(sa('2026-12-26T01:00'), week, [])).toBeNull();
  });
  it('honours a holiday closure', () => {
    const xmas = [{ date: '2026-12-25', closed: true, opens: 0, closes: 0 }];
    expect(openUntil(sa('2026-12-25T12:00'), week, xmas)).toBeNull();
    expect(slots(sa('2026-12-24T20:50'), week, xmas, 20).every((d) => d >= sa('2026-12-26T10:00'))).toBe(true);
  });
  it('offers times only after the kitchen is ready', () => {
    expect(slots(sa('2026-12-23T12:03'), week, [], 20)[0]).toEqual(sa('2026-12-23T12:30'));
    expect(slots(sa('2026-12-23T06:00'), week, [], 20)[0]).toEqual(sa('2026-12-23T10:30'));
  });
});

describe('Paystack signatures', () => {
  const raw = '{"event":"charge.success"}';
  const keys = { secret: 'sk', webhook: 'whsec_x' };
  const now = 1_800_000_000_000;
  const modern = (t: number, body = raw) => new Headers({ 'paystack-signature': `t=${t},v1=whk_old:${'0'.repeat(128)},v1=whk_1:${hmac512('whsec_x', `${t}.${body}`)}` });
  it('accepts both header styles', () => {
    expect(signatureOk(raw, modern(now / 1000), keys, now)).toBe(true);
    expect(signatureOk(raw, new Headers({ 'x-paystack-signature': hmac512('sk', raw) }), keys)).toBe(true);
  });
  it('rejects changed, old, missing and wrongly signed messages', () => {
    expect(signatureOk(raw + ' ', modern(now / 1000), keys, now)).toBe(false);
    expect(signatureOk(raw, modern(now / 1000 - 301), keys, now)).toBe(false);
    expect(signatureOk(raw, new Headers(), keys)).toBe(false);
    expect(signatureOk(raw, new Headers({ 'x-paystack-signature': hmac512('other', raw) }), keys)).toBe(false);
  });
});

it('reads and writes rand', () => {
  expect([rand(35300), rand(4604), rand(123456700)]).toEqual(['R353', 'R46.04', 'R1\u00a0234\u00a0567']);
  expect([parseRand('R 45,50'), parseRand('45.5'), parseRand('1 200'), parseRand('-5'), parseRand('abc')]).toEqual([4550, 4550, 120000, null, null]);
});

it('protects secrets and passwords', async () => {
  expect(decrypt(encrypt('sk_test'))).toBe('sk_test');
  const h = await hashPassword('right');
  expect([await checkPassword('right', h), await checkPassword('wrong', h)]).toEqual([true, false]);
});

describe('WhatsApp and Instagram', () => {
  it('turns local numbers into WhatsApp links', () => {
    expect(whatsapp('082 123 4567')).toBe('https://wa.me/27821234567');
    expect(whatsapp('+27 82 123 4567')).toBe('https://wa.me/27821234567');
    expect(isWhatsapp('082 123')).toBe(false);
  });
  it('reads an Instagram name however it is pasted', () => {
    for (const x of ['@Zip.Nuz_za', 'zip.nuz_za', 'https://www.instagram.com/zip.nuz_za/?hl=en', 'instagram.com/zip.nuz_za']) expect(instagramName(x)).toBe('zip.nuz_za');
    expect(instagramName('Zip Nuz')).toBeNull();
    expect(instagramName('javascript:alert(1)')).toBeNull();
  });
});
