// Pure price rules, shared by the cart on screen and the server that charges.
// The server always recalculates; nothing the browser sends sets a price.
export type OptionData = { id: string; name: string; priceCents: number; available: boolean };
export type GroupData = { id: string; name: string; min: number; max: number; options: OptionData[] };
export type ItemData = { id: string; name: string; priceCents: number; available: boolean; groups: GroupData[] };
export type VoucherData = { code: string; kind: 'PERCENT' | 'AMOUNT'; value: number; minSpendCents: number };

/** An error whose message is safe and useful to show to a customer. */
export class UserError extends Error {}

export const MAX_QTY = 50;

export function priceLine(item: ItemData, optionIds: string[], qty: number) {
  if (!item.available) throw new UserError(`${item.name} is sold out. Remove it to continue.`);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new UserError(`Choose between 1 and ${MAX_QTY} of ${item.name}.`);
  const wanted = new Set(optionIds);
  if (wanted.size !== optionIds.length) throw new UserError(`Check the extras on ${item.name}.`);
  const options: { group: string; name: string; priceCents: number }[] = [];
  let unitCents = item.priceCents;
  for (const group of item.groups) {
    const picked = group.options.filter((o) => wanted.has(o.id));
    if (picked.length < group.min) throw new UserError(`Choose ${group.name.toLowerCase()} for ${item.name}.`);
    if (picked.length > group.max) throw new UserError(`Choose at most ${group.max} from ${group.name} for ${item.name}.`);
    for (const o of picked) {
      if (!o.available) throw new UserError(`${o.name} is sold out. Change ${item.name} to continue.`);
      wanted.delete(o.id);
      unitCents += o.priceCents;
      options.push({ group: group.name, name: o.name, priceCents: o.priceCents });
    }
  }
  if (wanted.size) throw new UserError(`The menu changed. Add ${item.name} again.`);
  return { unitCents, lineCents: unitCents * qty, options };
}

export function voucherDiscount(v: VoucherData | null, subtotalCents: number): number {
  if (!v || subtotalCents < v.minSpendCents) return 0;
  const raw = v.kind === 'PERCENT' ? Math.floor((subtotalCents * v.value) / 100) : v.value;
  return Math.min(raw, subtotalCents);
}

/** The free meal is the dearest one on the docket, up to the owner's limit. */
export const freeMealValue = (unitCents: number[], maxCents: number) => Math.min(Math.max(0, ...unitCents), maxCents);

export function orderTotals(input: {
  subtotalCents: number;
  voucher: VoucherData | null;
  points: number;
  pointValueCents: number;
  deliveryCents: number;
  vatRateBp: number;
  freeMealCents?: number;
}) {
  const freeMealCents = Math.min(input.freeMealCents ?? 0, input.subtotalCents);
  const discountCents = Math.min(voucherDiscount(input.voucher, input.subtotalCents), input.subtotalCents - freeMealCents);
  const left = input.subtotalCents - freeMealCents - discountCents;
  const usable = input.pointValueCents > 0 ? Math.min(Math.max(0, input.points), Math.floor(left / input.pointValueCents)) : 0;
  const loyaltyCents = usable * input.pointValueCents;
  const totalCents = left - loyaltyCents + input.deliveryCents;
  return {
    freeMealCents,
    discountCents,
    loyaltyCents,
    pointsRedeemed: usable,
    pointsEarned: Math.floor((left - loyaltyCents) / 100),
    totalCents,
    vatCents: Math.round((totalCents * input.vatRateBp) / (10000 + input.vatRateBp)),
  };
}
