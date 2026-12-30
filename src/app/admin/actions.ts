'use server';
import { looks } from '@/lib/samples';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import sharp from 'sharp';
import { z } from 'zod';
import { requireStaff, signInStaff, signOut, staysIn, visitorIp } from '@/lib/auth';
import { checkPassword, encrypt, hashPassword } from '@/lib/crypto';
import { allow, audit, forgive, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { parseRand } from '@/lib/format';
import { paystackKeys } from '@/lib/keys';
import { advanceOrder, declineOrder } from '@/lib/orders';
import { keyMode, refundPayment, testKey } from '@/lib/paystack';
import { UserError } from '@/lib/pricing';
import { addressOf } from '@/lib/platform';
import { canEmailReset, emailReset, resetCode } from '@/lib/reset';
import { findReset } from '@/lib/staff-reset';
import { sendSoon } from '@/lib/after-order';
import { instagramName, isWhatsapp } from '@/lib/social';
import { findPlace } from '@/lib/places';
import { canSignIn, demoMode, getTenant } from '@/lib/tenant';
import type { OrderStatus } from '@/generated/prisma/enums';

export type { Result };
const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
const on = (f: FormData, k: string) => f.get(k) === 'on';
const duplicate = (e: unknown) => (e as { code?: string }).code === 'P2002';
const money = (f: FormData, k: string, name: string) => { const c = parseRand(text(f, k)); if (c === null) throw new UserError(`${name} must be a price like 45 or 45.50.`); return c; };
const minutes = (s: string, name: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s); if (!m || +m[1]! > 24 || +m[2]! > 59) throw new UserError(`${name}: use a time like 18:30.`); return +m[1]! * 60 + +m[2]!; };

export async function login(_: Result, f: FormData): Promise<Result> {
  const t = await getTenant();
  const email = text(f, 'email').toLowerCase();
  const limits = [`login:${t.id}:${email}`, `login-ip:${await visitorIp()}`] as const;
  if (!(await allow(limits[0], 8, 900)) || !(await allow(limits[1], 40, 900))) return { error: 'Too many wrong tries, so sign-in is paused. Wait 15 minutes and try again.' };
  const staff = await withTenant(t.id, (tx) => tx.staffUser.findFirst({ where: { email } }));
  // Checking a dummy hash keeps the timing the same for unknown emails.
  const ok = await checkPassword(String(f.get('password') ?? ''), staff?.passwordHash ?? DUMMY);
  if (!staff || !ok || !staff.active) return { error: 'That email or password is not right. Tap Show to check what you typed.', link: { href: '/admin/forgot', name: 'Forgot password?' } };
  await forgive(...limits);
  await signInStaff(t.id, staff.id, on(f, 'stay'));
  redirect('/admin');
}

export async function forgot(_: Result, f: FormData): Promise<Result> {
  const t = await getTenant();
  const email = text(f, 'email').toLowerCase();
  if (!canEmailReset() && !demoMode()) return { error: 'We cannot send emails right now. Ask the Takeaway Pro team to help you.' };
  if (!(await allow(`forgot:${t.id}:${email}`, 4, 3600)) || !(await allow(`forgot-ip:${await visitorIp()}`, 20, 3600))) return { error: 'Too many tries. Wait an hour and try again.' };
  const staff = await withTenant(t.id, (tx) => tx.staffUser.findFirst({ where: { email, active: true } }));
  // getTenant only accepts addresses we know, so this link can only lead to the kitchen's own site.
  const url = staff && `${await addressOf(((await headers()).get('host') ?? '').split(':')[0]!.toLowerCase())}/admin/reset?code=${resetCode(t.id, staff)}`;
  if (url && !demoMode()) after(() => emailReset(email, staff.name, t.name, url).catch((e) => console.error('The password email was not sent', e)));
  // The answer is the same for unknown emails, so nobody can find out who works here.
  return { ok: 'If that email is used to sign in here, a link is on its way. Check your spam folder too.', ...(url && demoMode() && { link: { href: url, name: 'Practice site: open the link' } }) };
}
export async function reset(_: Result, f: FormData): Promise<Result> {
  const t = await getTenant();
  const r = await form(async () => {
    if (!(await allow(`reset-ip:${await visitorIp()}`, 20, 900))) throw new UserError('Too many tries. Wait 15 minutes and try again.');
    const staff = await findReset(t.id, text(f, 'code'));
    if (!staff) throw new UserError('This link has been used already or is older than an hour. Ask for a new one.');
    const next = z.string().min(12, 'Use at least 12 characters. Three random words work well.').max(200).parse(String(f.get('next') ?? ''));
    const passwordHash = await hashPassword(next);
    await withTenant(t.id, async (tx) => {
      // Matching the old password too means a link that is sent twice only works once.
      const { count } = await tx.staffUser.updateMany({ where: { id: staff.id, active: true, passwordHash: staff.passwordHash }, data: { passwordHash } });
      if (!count) throw new UserError('This link has been used already. Ask for a new one.');
      await tx.staffSession.deleteMany({ where: { staffId: staff.id } });
      await audit(tx, t.id, staff.name, 'Chose a new password from an email link');
    });
    await forgive(`login:${t.id}:${staff.email}`);
    await signInStaff(t.id, staff.id);
    return '';
  }, false);
  if (!r.error) redirect('/admin');
  return r;
}
export async function logout() { await signOut('staff'); redirect('/admin/login'); }

export async function moveOrder(id: string, from: OrderStatus): Promise<Result> {
  const { tenant, staff } = await requireStaff();
  return form(async () => {
    // Drivers only move deliveries, and only from the moment the food is ready.
    if (staff.role === 'DRIVER' && (!['READY', 'ON_THE_ROAD'].includes(from) || !(await withTenant(tenant.id, (tx) => tx.order.count({ where: { id, type: 'DELIVERY' } }))))) throw new UserError('Only the kitchen can move that order.');
    await advanceOrder(tenant.id, id, from, staff.name); sendSoon(tenant.id); return ''; });
}

async function refund(tenantId: string, orderId: string, by: string): Promise<string> {
  const p = await withTenant(tenantId, (tx) => tx.payment.findUnique({ where: { orderId } }));
  if (!p || p.status !== 'REFUND_PENDING') throw new UserError('There is no refund waiting for this order.');
  if (p.provider === 'paystack') {
    const keys = await paystackKeys(tenantId);
    if (!keys) throw new UserError('Paystack is not connected, so refund this order from your Paystack dashboard.');
    try { await refundPayment(keys.secret, p.reference); } catch (e) { console.error(e); throw new UserError('Declined, but Paystack did not accept the refund yet. Tap Retry refund.'); }
  }
  await withTenant(tenantId, async (tx) => {
    await tx.payment.update({ where: { orderId }, data: { status: 'REFUNDED' } });
    await tx.order.update({ where: { id: orderId }, data: { updatedAt: new Date() } });
    await audit(tx, tenantId, by, 'Refunded an order', p.reference);
  });
  return 'Declined and refunded';
}
export async function decline(id: string, reason: string): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const p = await declineOrder(tenant.id, id, reason.slice(0, 200) || 'No reason given', staff.name);
    sendSoon(tenant.id);
    return p.status === 'REFUND_PENDING' ? refund(tenant.id, id, staff.name) : 'Declined';
  });
}
export async function retryRefund(id: string): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(() => refund(tenant.id, id, staff.name));
}
export async function setPaused(paused: boolean): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'KITCHEN');
  return form(async () => { await withTenant(tenant.id, async (tx) => { await tx.tenant.update({ where: { id: tenant.id }, data: { paused } }); await audit(tx, tenant.id, staff.name, paused ? 'Paused orders' : 'Resumed orders'); }); return ''; });
}

export async function setAvailable(id: string, available: boolean): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'KITCHEN');
  return form(async () => { await withTenant(tenant.id, async (tx) => { const m = await tx.menuItem.update({ where: { id }, data: { available } }); await audit(tx, tenant.id, staff.name, available ? 'Put back on the menu' : 'Marked sold out', m.name); }); return ''; });
}

const Groups = z.array(z.object({
  id: z.string().max(40).optional(), name: z.string().trim().min(1, 'Name every option group.').max(60), min: z.number().int().min(0).max(20), max: z.number().int().min(1).max(20),
  options: z.array(z.object({ id: z.string().max(40).optional(), name: z.string().trim().min(1, 'Name every option.').max(60), price: z.string(), available: z.boolean() })).min(1, 'Each option group needs at least one option.').max(40),
})).max(12);

async function savePhoto(tenantId: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return undefined;
  if (file.size > 8 * 1024 * 1024) throw new UserError('That photo is over 8 MB. Choose a smaller one.');
  try {
    // Re-encoding checks the real content and drops location data from phone photos.
    const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    return (await withTenant(tenantId, (tx) => tx.asset.create({ data: { tenantId, mime: 'image/webp', bytes: new Uint8Array(data), width: info.width, height: info.height } }))).id;
  } catch { throw new UserError('That file is not a photo we can read. Use a JPG, PNG or WebP.'); }
}

export async function saveMeal(id: string | null, _: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  let made = '';
  const r = await form(async () => {
    const name = z.string().min(2, 'Name the meal.').max(80).parse(text(f, 'name'));
    const priceCents = money(f, 'price', 'Price');
    const groups = Groups.parse(JSON.parse(text(f, 'groups') || '[]')).map((g) => {
      if (g.min > g.max) throw new UserError(`${g.name}: the smallest number of choices is larger than the most allowed.`);
      if (g.min > g.options.length) throw new UserError(`${g.name} needs at least ${g.min} options.`);
      return { ...g, options: g.options.map((o) => { const c = parseRand(o.price || '0'); if (c === null) throw new UserError(`${o.name}: use a price like 8 or 8.50.`); return { ...o, priceCents: c }; }) };
    });
    const catName = z.string().min(2, 'Choose or name a section.').max(40).parse(text(f, 'newCategory') || text(f, 'category'));
    const imageId = await savePhoto(tenant.id, f.get('photo'));
    await withTenant(tenant.id, async (tx) => {
      const tenantId = tenant.id;
      const last = await tx.category.aggregate({ _max: { sort: true } });
      const cat = await tx.category.upsert({ where: { tenantId_name: { tenantId, name: catName } }, create: { tenantId, name: catName, sort: (last._max.sort ?? 0) + 1 }, update: {} });
      const data = { name, description: text(f, 'description').slice(0, 300), priceCents, categoryId: cat.id, available: on(f, 'available'), ...(imageId ? { imageId } : {}) };
      const before = id ? await tx.menuItem.findUniqueOrThrow({ where: { id }, include: { groups: { include: { options: true } } } }) : null;
      const item = before ? await tx.menuItem.update({ where: { id: before.id }, data }) : await tx.menuItem.create({ data: { ...data, tenantId, sort: 999 } });
      made = item.id;
      // Existing options keep their identity, so meals already in customers' dockets still work.
      const oldGroups = new Set(before?.groups.map((g) => g.id));
      const oldOptions = new Set(before?.groups.flatMap((g) => g.options.map((o) => o.id)));
      const keepG = new Set(groups.flatMap((g) => (g.id && oldGroups.has(g.id) ? g.id : [])));
      const keepO = new Set(groups.flatMap((g) => g.options.flatMap((o) => (o.id && oldOptions.has(o.id) ? o.id : []))));
      await tx.option.deleteMany({ where: { id: { in: [...oldOptions].filter((x) => !keepO.has(x)) } } });
      await tx.optionGroup.deleteMany({ where: { id: { in: [...oldGroups].filter((x) => !keepG.has(x)) } } });
      for (const [sort, g] of groups.entries()) {
        const gd = { name: g.name, min: g.min, max: g.max, sort };
        const saved = g.id && keepG.has(g.id) ? await tx.optionGroup.update({ where: { id: g.id }, data: gd }) : await tx.optionGroup.create({ data: { ...gd, tenantId, itemId: item.id } });
        for (const [j, o] of g.options.entries()) {
          const od = { name: o.name, priceCents: o.priceCents, available: o.available, sort: j, groupId: saved.id };
          if (o.id && keepO.has(o.id)) await tx.option.update({ where: { id: o.id }, data: od });
          else await tx.option.create({ data: { ...od, tenantId } });
        }
      }
      await audit(tx, tenantId, staff.name, before ? 'Changed a meal' : 'Added a meal', before && before.priceCents !== priceCents ? `${name}: price ${before.priceCents / 100} to ${priceCents / 100}` : name);
    });
    return 'Meal saved';
  });
  if (r.ok && !id) redirect(`/admin/menu/${made}?added=1`);
  return r;
}
export async function removeMeal(id: string) {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  await withTenant(tenant.id, async (tx) => { const m = await tx.menuItem.update({ where: { id }, data: { archived: true } }); await audit(tx, tenant.id, staff.name, 'Removed a meal', m.name); });
  revalidatePath('/', 'layout');
  redirect('/admin/menu');
}

export async function saveVoucher(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const code = z.string().regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters and numbers for the code, with no spaces.').parse(text(f, 'code').toUpperCase());
    const kind = text(f, 'kind') === 'PERCENT' ? ('PERCENT' as const) : ('AMOUNT' as const);
    const value = kind === 'PERCENT' ? z.coerce.number('Enter a percentage.').int().min(1, 'Enter a percentage from 1 to 100.').max(100, 'Enter a percentage from 1 to 100.').parse(text(f, 'value')) : money(f, 'value', 'Amount off');
    if (!value) throw new UserError('The discount must be more than zero.');
    const maxUses = text(f, 'maxUses') ? z.coerce.number('Enter a number of uses.').int().min(1, 'Allow at least one use.').parse(text(f, 'maxUses')) : null;
    const ends = text(f, 'ends');
    try {
      await withTenant(tenant.id, async (tx) => {
        await tx.voucher.create({ data: { tenantId: tenant.id, code, kind, value, maxUses, minSpendCents: text(f, 'min') ? money(f, 'min', 'Smallest spend') : 0, oncePerPerson: on(f, 'once'), endsAt: ends ? new Date(`${ends}T23:59:59+02:00`) : null } });
        await audit(tx, tenant.id, staff.name, 'Added a promo code', code);
      });
    } catch (e) { if (duplicate(e)) throw new UserError(`${code} already exists. Choose another code.`); throw e; }
    return `${code} is live`;
  });
}
export async function setVoucher(id: string, active: boolean): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => { await withTenant(tenant.id, async (tx) => { const v = await tx.voucher.update({ where: { id }, data: { active } }); await audit(tx, tenant.id, staff.name, active ? 'Switched on a voucher' : 'Switched off a voucher', v.code); }); return ''; });
}

export async function saveHours(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const rows = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
      const closed = !on(f, `open-${weekday}`);
      const opens = minutes(text(f, `from-${weekday}`) || '09:00', 'Opening time');
      let closes = minutes(text(f, `to-${weekday}`) || '17:00', 'Closing time');
      if (closes <= opens) closes += 1440; // runs past midnight
      return { weekday, closed, opens, closes };
    });
    await withTenant(tenant.id, async (tx) => {
      for (const r of rows) await tx.openingHours.upsert({ where: { tenantId_weekday: { tenantId: tenant.id, weekday: r.weekday } }, create: { tenantId: tenant.id, ...r }, update: r });
      await audit(tx, tenant.id, staff.name, 'Changed opening hours');
    });
    return 'Hours saved';
  });
}
export async function saveSpecial(_: Result, f: FormData): Promise<Result> {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const date = z.iso.date('Choose a date.').parse(text(f, 'date'));
    const closed = text(f, 'what') === 'closed';
    const opens = closed ? 0 : minutes(text(f, 'from'), 'Opening time');
    let closes = closed ? 0 : minutes(text(f, 'to'), 'Closing time');
    if (!closed && closes <= opens) closes += 1440;
    const data = { closed, opens, closes, note: text(f, 'note').slice(0, 60) };
    await withTenant(tenant.id, (tx) => tx.specialHours.upsert({ where: { tenantId_date: { tenantId: tenant.id, date } }, create: { tenantId: tenant.id, date, ...data }, update: data }));
    return 'Special day saved';
  });
}
export async function removeSpecial(id: string) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  await withTenant(tenant.id, (tx) => tx.specialHours.deleteMany({ where: { id } }));
  revalidatePath('/', 'layout');
}
export async function saveCatering(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const cateringText = z.string().max(240, 'Keep the words under 240 letters.').parse(text(f, 'words')), cateringEnabled = on(f, 'on');
    const photo = await savePhoto(tenant.id, f.get('photo'));
    await withTenant(tenant.id, async (tx) => { await tx.tenant.update({ where: { id: tenant.id }, data: { cateringText, cateringEnabled, ...(photo ? { cateringImageId: photo } : {}) } }); await audit(tx, tenant.id, staff.name, cateringEnabled ? 'Changed catering' : 'Switched off catering'); });
    return cateringEnabled ? 'Saved. Catering is on your website.' : 'Saved. Catering is off.';
  });
}
export async function setCateringDone(id: string, done: boolean) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  await withTenant(tenant.id, (tx) => tx.cateringRequest.updateMany({ where: { id }, data: { done } }));
  revalidatePath('/', 'layout');
}
export async function removeCatering(id: string) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  await withTenant(tenant.id, (tx) => tx.cateringRequest.deleteMany({ where: { id, done: true } }));
  revalidatePath('/', 'layout');
}
export async function saveFreeMeal(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const start = on(f, 'on');
    if (start && !canSignIn()) throw new UserError('Customers cannot sign in yet, so we cannot count their orders. Ask the Takeaway Pro team to connect email first.');
    const every = z.coerce.number('Enter which order is free.').int().min(3, 'Make it the 3rd order or later.').max(30, 'Make it the 30th order or sooner.').parse(text(f, 'every')), max = money(f, 'max', 'The most you give');
    if (!max) throw new UserError('The free meal must be worth more than zero.');
    const was = tenant.freeMealEvery > 1;
    await withTenant(tenant.id, async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { freeMealEvery: start ? every : 0, freeMealMaxCents: max, ...(start && !was ? { freeMealFrom: new Date() } : {}) } });
      await audit(tx, tenant.id, staff.name, start ? 'Switched on free meals' : 'Switched off free meals', start ? `Every ${every}th order, up to R${max / 100}` : '');
    });
    return start ? 'Free meals are on' : 'Free meals are off';
  });
}
/** Puts the kitchen and its areas on the map. Anything the owner already placed stays where it is. */
export async function findAreas(): Promise<Result> {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    if (!(await allow(`places:${tenant.id}`, 10, 3600))) throw new UserError('Too many tries. Wait an hour and try again.');
    const zones = await withTenant(tenant.id, (tx) => tx.deliveryZone.findMany({ where: { lat: null }, take: 15 }));
    let shop = tenant.lat !== null && tenant.lng !== null ? { lat: tenant.lat, lng: tenant.lng } : null;
    if (!shop && tenant.address) { shop = await findPlace(tenant.address); if (shop) await withTenant(tenant.id, (tx) => tx.tenant.update({ where: { id: tenant.id }, data: shop! })); }
    const lost: string[] = [];
    for (const z of zones) {
      await pause();
      const at = await findPlace(z.name, shop);
      if (at) await withTenant(tenant.id, (tx) => tx.deliveryZone.update({ where: { id: z.id }, data: at })); else lost.push(z.name);
    }
    if (lost.length) throw new UserError(`We could not find ${lost.join(', ')}. Use the full name of the area, with the nearest town.`);
    return 'Your areas are on the map';
  });
}
/** The map service allows one question a second. */
const pause = () => (demoMode() ? Promise.resolve() : new Promise((r) => setTimeout(r, 1100)));
export async function movePin(id: string, lat: number, lng: number): Promise<Result> {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const at = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse({ lat, lng });
    await withTenant(tenant.id, async (tx) => { if (id === 'shop') await tx.tenant.update({ where: { id: tenant.id }, data: at }); else await tx.deliveryZone.updateMany({ where: { id }, data: at }); });
    return '';
  });
}
export async function saveZone(_: Result, f: FormData): Promise<Result> {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => {
    const name = z.string().min(2, 'Name the area.').max(60).parse(text(f, 'name'));
    const data = { feeCents: money(f, 'fee', 'Delivery fee'), minutes: z.coerce.number('Enter driving minutes.').int().min(0).max(240, 'Driving time must be under 240 minutes.').parse(text(f, 'minutes')) };
    await withTenant(tenant.id, (tx) => tx.deliveryZone.upsert({ where: { tenantId_name: { tenantId: tenant.id, name } }, create: { tenantId: tenant.id, name, ...data }, update: data }));
    return `${name} saved`;
  });
}
export async function removeZone(id: string) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  await withTenant(tenant.id, (tx) => tx.deliveryZone.deleteMany({ where: { id } }));
  revalidatePath('/', 'layout');
}

export async function saveShop(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const p = z.object({
      name: z.string().min(2, 'Enter the restaurant name.').max(60), heroTitle: z.string().min(1, 'Enter a headline.').max(60), heroText: z.string().max(200), promoTitle: z.string().max(40, 'Keep the special headline under 40 letters.'), promoText: z.string().max(160), promoItemId: z.string().max(40), menuNote: z.string().max(160), address: z.string().max(160), phone: z.string().max(30), whatsapp: z.string().max(30).refine((s) => !s || isWhatsapp(s), 'Enter the WhatsApp number like 082 123 4567.'),
      instagram: z.string().max(120).transform((s) => (s ? instagramName(s) : '')).refine((s) => s !== null, 'Enter the Instagram name like @yourkitchen.').transform((s) => s ?? ''),
      email: z.email('Enter an email address.'), vatNumber: z.string().regex(/^(\d{10})?$/, 'A VAT number has 10 digits.'), theme: z.enum(looks.map(([id]) => id)), prep: z.coerce.number('Enter kitchen minutes.').int().min(5, 'Allow at least 5 kitchen minutes.').max(240),
    }).parse(Object.fromEntries([...f].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v).trim()])));
    const heroImageId = await savePhoto(tenant.id, f.get('photo'));
    const logoImageId = await savePhoto(tenant.id, f.get('logo')), wordmarkImageId = await savePhoto(tenant.id, f.get('wordmark')), promoImageId = await savePhoto(tenant.id, f.get('promoPhoto'));
    const { prep, vatNumber, promoItemId, ...rest } = p;
    const delivery = on(f, 'delivery'), collection = on(f, 'collection');
    if (!delivery && !collection) throw new UserError('Keep delivery or collection on. To stop orders, pause them instead.');
    await withTenant(tenant.id, async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { ...rest, vatNumber: vatNumber || null, prepMinutes: prep, minOrderCents: money(f, 'min', 'Smallest order'), pointValueCents: money(f, 'point', 'Point value'), deliveryEnabled: delivery, collectionEnabled: collection, promoItemId: promoItemId || null, ...(heroImageId ? { heroImageId } : {}), ...(logoImageId ? { logoImageId } : {}), ...(wordmarkImageId ? { wordmarkImageId } : on(f, 'noWordmark') ? { wordmarkImageId: null } : {}), ...(promoImageId ? { promoImageId } : {}) } });
      await audit(tx, tenant.id, staff.name, 'Changed restaurant details');
    });
    return 'Details saved';
  });
}
export async function saveAbout(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const aboutText = z.string().max(700, 'Keep your story under 700 letters.').parse(text(f, 'about').replace(/\r/g, ''));
    const photo = await savePhoto(tenant.id, f.get('photo'));
    await withTenant(tenant.id, async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { aboutText, ...(photo ? { aboutImageId: photo } : on(f, 'remove') ? { aboutImageId: null } : {}) } });
      await audit(tx, tenant.id, staff.name, 'Changed About us');
    });
    return 'About us saved';
  });
}
export async function savePerson(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const name = z.string().min(2, 'Enter a name.').max(60).parse(text(f, 'name'));
    const role = z.string().max(60).parse(text(f, 'role')), imageId = await savePhoto(tenant.id, f.get('photo'));
    await withTenant(tenant.id, async (tx) => {
      const sort = await tx.person.count();
      await tx.person.upsert({ where: { tenantId_name: { tenantId: tenant.id, name } }, create: { tenantId: tenant.id, name, role, imageId, sort }, update: { role, ...(imageId ? { imageId } : {}) } });
      await audit(tx, tenant.id, staff.name, 'Changed a photo or person on the website', name);
    });
    return `${name} saved`;
  });
}
export async function removePerson(id: string) {
  const { tenant, staff } = await requireStaff('OWNER');
  await withTenant(tenant.id, async (tx) => { const p = await tx.person.findUnique({ where: { id } }); if (!p) return; await tx.person.delete({ where: { id } }); await audit(tx, tenant.id, staff.name, 'Removed a photo or person from the website', p.name); });
  revalidatePath('/', 'layout');
}
export async function savePaystack(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const secret = text(f, 'paystack'), hook = text(f, 'webhook');
    if (/^pk_/.test(secret)) throw new UserError('That is the public key. Copy the secret key, which starts with sk_live_ or sk_test_.');
    if (secret && !/^sk_(test|live)_\w{20,}$/.test(secret)) throw new UserError('A Paystack secret key starts with sk_test_ or sk_live_. Copy the whole key.');
    if (hook && !hook.startsWith('whsec_')) throw new UserError('A webhook signing secret starts with whsec_.');
    if (!secret && !hook) throw new UserError('Paste your Paystack secret key first.');
    if (!(await allow(`paystack:${tenant.id}`, 20, 900))) throw new UserError('Too many tries. Wait 15 minutes.');
    if (!secret && !(await paystackKeys(tenant.id))) throw new UserError('Paste your Paystack secret key as well.');
    const check = secret && !demoMode() ? await testKey(secret) : 'ok';
    if (check === 'refused') throw new UserError('Paystack does not accept that key. Copy it again, the whole line.');
    // Test and live mode have their own signing secrets, so an old one must not stay behind with a new key.
    const data = { ...(secret ? { paystackSecretEnc: encrypt(secret), paystackWebhookEnc: null } : {}), ...(hook ? { paystackWebhookEnc: encrypt(hook) } : {}) };
    await withTenant(tenant.id, async (tx) => { await tx.tenantSecret.upsert({ where: { tenantId: tenant.id }, create: { tenantId: tenant.id, ...data }, update: data }); await audit(tx, tenant.id, staff.name, 'Connected Paystack', !secret ? 'Signing secret' : keyMode(secret) === 'live' ? 'Live key' : 'Test key'); });
    return check === 'unsure' ? 'Key saved, but we could not reach Paystack to check it' : 'Key saved and encrypted';
  });
}
export async function checkPaystack(): Promise<Result> {
  const { tenant } = await requireStaff('OWNER');
  return form(async () => {
    const keys = await paystackKeys(tenant.id);
    if (!keys) throw new UserError('Paystack is not connected.');
    if (!(await allow(`paystack:${tenant.id}`, 20, 900))) throw new UserError('Too many tries. Wait 15 minutes.');
    const check = demoMode() ? 'ok' : await testKey(keys.secret);
    if (check !== 'ok') throw new UserError(check === 'refused' ? 'Paystack does not accept this key any more.' : 'We could not reach Paystack. Try again in a few minutes.');
    return 'Working. Paystack accepts your key.';
  });
}
export async function disconnectPaystack(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    if (!on(f, 'sure')) throw new UserError('Tick the box first.');
    await withTenant(tenant.id, async (tx) => { await tx.tenantSecret.update({ where: { tenantId: tenant.id }, data: { paystackSecretEnc: null, paystackWebhookEnc: null } }); await audit(tx, tenant.id, staff.name, 'Disconnected Paystack', ''); });
    return 'Paystack is disconnected';
  });
}
export async function setStaff(id: string, active: boolean): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    if (id === staff.id) throw new UserError('You cannot switch off your own access.');
    await withTenant(tenant.id, async (tx) => { const s = await tx.staffUser.update({ where: { id }, data: { active } }); if (!active) await tx.staffSession.deleteMany({ where: { staffId: id } }); await audit(tx, tenant.id, staff.name, active ? 'Restored staff access' : 'Removed staff access', s.name); });
    return '';
  });
}
export async function changePassword(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff();
  return form(async () => {
    if (!(await allow(`password:${staff.id}`, 8, 900))) throw new UserError('Too many tries. Wait 15 minutes.');
    if (!(await checkPassword(String(f.get('now') ?? ''), staff.passwordHash ?? DUMMY))) throw new UserError('Your current password is not right.');
    const next = String(f.get('next') ?? '');
    if (next.length < 12) throw new UserError('Use at least 12 characters. Three random words work well.');
    const passwordHash = await hashPassword(next);
    const stay = await staysIn(tenant.id);
    await withTenant(tenant.id, async (tx) => { await tx.staffUser.update({ where: { id: staff.id }, data: { passwordHash } }); await tx.staffSession.deleteMany({ where: { staffId: staff.id } }); });
    await signInStaff(tenant.id, staff.id, stay);
    return 'Password changed. Other devices are signed out.';
  });
}
