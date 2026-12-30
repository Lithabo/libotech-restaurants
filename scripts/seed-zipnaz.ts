// A practice copy of Zip-Naz Foods for the test version. Prices and delivery fees are samples, and no message or money ever leaves it.
import { owner as db } from './owner';

if (process.env.DEMO_MODE !== '1') throw new Error('Seeding is only allowed with DEMO_MODE=1');
const menu: Record<string, [name: string, text: string, rand: number, photo: string][]> = {
  Burgers: [['Tuesday special: two burgers', 'Two cheeseburgers with lettuce and our own sauce. Tuesdays only, no chips.', 60, 'special'], ['Burger and chips', 'Cheeseburger on a seeded bun with a pile of hot chips.', 65, 'burger-chips'], ['Burger and wings', 'Cheeseburger with sticky flame-grilled wings.', 85, 'burger-wings']],
  'Braai plates': [['Chicken, pap and salads', 'Sticky flame-grilled chicken with pap, slaw, tomato and cucumber.', 85, 'chicken-pap'], ['Beef, wors and pap', 'Beef and braai wors with pap, chakalaka and salads.', 60, 'wors-pap'], ['Chicken and wedges', 'Saucy chicken, potato wedges, beetroot slaw and salad.', 75, 'chicken-wedges'], ['Big chicken plate', 'A full plate of flame-grilled chicken with salad. Good for two.', 140, 'chicken-plate']],
  'Wraps and breakfast': [['Loaded chicken wrap', 'A toasted wrap piled with chicken, crunchy slaw and sauce.', 65, 'loaded-wrap'], ['Full breakfast', 'Eggs, toast, sausage, beans, mushrooms and chips, with a glass of juice.', 89, 'breakfast']],
  Platters: [['Wors and wings platter', 'A coil of wors, braaied wings and wraps on a bed of salad.', 380, 'wors-wings'], ['Braai platter and salad', 'Wors, wings and wraps with a full tray of green salad next to it.', 520, 'braai-platter'], ['Party platter', 'Sliders, chicken, kebabs and wraps around a bowl of dip.', 550, 'party-platter'], ['Sharing board', 'A whole board of braaied chicken with pap, slaw, salsa and salad.', 600, 'sharing-board']],
  'Salads and sweets': [['Avocado salad tray', 'Avocado, tomato, cucumber and crisp lettuce, made to share.', 180, 'avo-salad'], ['Dessert cup', 'A layered creamy pudding in a cup.', 35, 'dessert-cups'], ['Sweet treats tray', 'Lamingtons, snowballs and chocolate bites, a full tray.', 320, 'cake-tray']],
  Sides: [['Pap', 'Soft, fluffy and hot.', 15, 'pap'], ['Chips', 'Golden and salted.', 30, 'chips'], ['Potato wedges', 'Thick cut and soft inside.', 30, 'wedges'], ['Coleslaw', 'Creamy and crunchy.', 20, 'slaw']],
};
const t = await db.tenant.create({ data: { slug: 'zipnaz', name: 'Zip-Naz Foods', kind: 'Restaurant', theme: 'flame', heroTitle: 'Great food, great moments', heroText: 'Flame-grilled chicken, wors, burgers and platters in Umgababa.', address: 'Umgababa', phone: '000 000 0002', email: 'practice@zipnaz.example' } });
const tenantId = t.id;
await db.domain.create({ data: { host: 'zipnaz.localhost', tenantId } });
await db.tenantSecret.create({ data: { tenantId } });
await db.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId, weekday, opens: 0, closes: 1440 })) });
await db.deliveryZone.createMany({ data: [{ tenantId, name: 'Umgababa', feeCents: 2000, minutes: 15 }, { tenantId, name: 'Ilfracombe', feeCents: 3000, minutes: 20 }] });
// The photos ship with the site, and are read from there the first time someone looks.
await db.asset.createMany({ data: ['hero', 'mark', ...Object.values(menu).flat().map((m) => m[3])].map((p) => ({ id: `zn-${p}`, tenantId, mime: 'image/webp', bytes: new Uint8Array(), width: 1000, height: 1000 })) });
await db.tenant.update({ where: { id: tenantId }, data: { heroImageId: 'zn-hero', logoImageId: 'zn-mark' } });
for (const [i, [name, meals]] of Object.entries(menu).entries()) await db.category.create({ data: { tenantId, name, sort: i, items: { create: meals.map(([meal, description, rand, photo], j) => ({ tenantId, name: meal, description, priceCents: rand * 100, imageId: `zn-${photo}`, sort: i * 10 + j })) } } });
// Every practice kitchen lets people pay online or in person.
await db.tenant.updateMany({ data: { payAtCounter: true, payAtDoor: true } });
await db.$disconnect();
console.log('Zip-Naz Foods: practice copy added');
