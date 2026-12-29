import 'server-only';
import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Tx } from './db';
import { UserError } from './pricing';
import { firstWords, heroPhoto, sampleFor, samples, type Look } from './samples';

/** Fills an empty kitchen with a sample menu, photos, delivery areas and first words, so there is something to show and change. */
export async function fillStarter(tx: Tx, tenantId: string, kind: string, look: Look) {
  if (await tx.menuItem.count({ where: { archived: false } })) throw new UserError('This kitchen already has a menu, so nothing was changed.');
  const { meals, special, specialText, specialPhoto } = samples[sampleFor(kind)];
  const saved = new Map<string, string>();
  const photo = async (name: string) => {
    if (saved.has(name)) return saved.get(name)!;
    const bytes = await readFile(join(process.cwd(), 'assets/samples', `${name}.webp`));
    const { width = 0, height = 0 } = await sharp(bytes).metadata();
    const { id } = await tx.asset.create({ data: { tenantId, mime: 'image/webp', bytes: new Uint8Array(bytes), width, height } });
    saved.set(name, id);
    return id;
  };
  const sections = [...new Set(meals.map((x) => x.section))], cat = new Map<string, string>();
  for (const [sort, name] of sections.entries()) cat.set(name, (await tx.category.upsert({ where: { tenantId_name: { tenantId, name } }, create: { tenantId, name, sort }, update: { sort } })).id);
  let promoItemId = '';
  for (const [sort, x] of meals.entries()) {
    const made = await tx.menuItem.create({ data: {
      tenantId, categoryId: cat.get(x.section)!, name: x.name, description: x.text, priceCents: x.cents, sort, imageId: await photo(x.photo),
      groups: { create: x.choices.map(([name, min, max, options], g) => ({ tenantId, name, min, max, sort: g, options: { create: options.map(([o, priceCents], n) => ({ tenantId, name: o, priceCents, sort: n })) } })) },
    } });
    if (x.name === special) promoItemId = made.id;
  }
  if (!(await tx.deliveryZone.count())) await tx.deliveryZone.createMany({ data: [['Around the corner', 1500, 10], ['Town centre', 2500, 15], ['Across town', 3500, 25]].map(([name, feeCents, minutes]) => ({ tenantId, name: String(name), feeCents: Number(feeCents), minutes: Number(minutes) })) });
  const [heroTitle, heroText] = firstWords(kind, look), hero = heroPhoto(kind, look);
  await tx.tenant.update({ where: { id: tenantId }, data: { heroTitle, heroText, promoTitle: special, promoText: specialText, promoItemId, promoImageId: await photo(specialPhoto), ...(hero ? { heroImageId: await photo(hero) } : {}) } });
  return meals.length;
}

const words = 'amber apple april arrow autumn bacon baker basil beach berry bread breeze bridge bright butter candle canyon carrot cedar cherry chilli cinnamon citrus clover cobalt cocoa coffee copper coral cotton cricket crystal daisy desert dinner dolphin dragon eagle ember falcon feather fennel field finch flame forest garden garlic ginger golden granite grape guava harbour harvest hazel honey indigo island ivory jacket jasmine jungle kettle kitchen ladder lagoon lantern lemon lentil library lily lime lion lotus magnet mango maple marble meadow melon mint mirror morning mountain mustard nutmeg oasis ocean olive onion orange orchard oyster paper parsley peach pebble pepper pillow planet plum pocket pumpkin quartz rabbit rainbow raisin river rocket rooibos saffron sailor sesame shadow silver spinach spring summer sunset tiger toffee tomato tulip turtle umbrella valley vanilla velvet violet walnut water willow window winter yellow zebra'.split(' ');
/** A first password that is easy to read out and type: four words and two digits. */
export const easyPassword = () => `${Array.from({ length: 4 }, () => words[randomInt(words.length)]).join('-')}-${randomInt(10, 100)}`;
