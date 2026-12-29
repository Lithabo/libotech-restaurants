/** Sample menus with photos. New kitchens can start from one, and client previews use them. */
type Choice = [name: string, min: number, max: number, options: [string, number][]];
export type SampleMeal = { section: string; name: string; text: string; cents: number; photo: string; choices: Choice[] };
const drink: Choice = ['Add a drink', 0, 2, [['Cola 330 ml', 2200], ['Ginger beer 330 ml', 2400]]];
const burger: Choice[] = [
  ['Patty', 1, 1, [['Beef', 0], ['Chicken', 0], ['Plant-based', 1800]]],
  ['Toppings', 0, 4, [['Extra cheddar', 1200], ['Bacon', 2200], ['Fried egg', 1000], ['Jalapeños', 900]]],
  ['Leave out', 0, 2, [['No pickles', 0], ['No sauce', 0]]], drink,
];
const kota: Choice[] = [['Heat', 1, 1, [['Mild', 0], ['Hot', 0], ['Eish', 0]]], ['Add more', 0, 5, [['Cheese', 800], ['Fried egg', 900], ['Extra russian', 1800], ['Extra atchar', 500], ['Polony', 700]]], drink];
const m = (section: string, name: string, text: string, cents: number, photo: string, choices: Choice[] = []): SampleMeal => ({ section, name, text, cents, photo, choices });

const heat: Choice = ['Heat', 1, 1, [['Original', 0], ['Hot', 0], ['Extra hot', 0]]];
const extras: Choice = ['Add more', 0, 4, [['Extra piece of chicken', 2200], ['Extra chips', 1800], ['Slaw', 1500], ['Gravy', 1000]]];

export const samples = {
  chicken: {
    name: 'Fried chicken, wings, curry and chips', special: 'Family tray', specialText: 'Eight pieces of crunchy fried chicken, a mountain of chips and a bowl of slaw. Feeds four.', specialPhoto: 'promo-chicken', hero: 'hero-chicken',
    meals: [
      m('Fried chicken', 'Chicken and chips', 'Two pieces of golden, crunchy chicken with hot chips.', 5500, 'chicken-chips', [heat, extras, drink]),
      m('Fried chicken', 'Chicken and rice', 'Two pieces of crunchy chicken on fluffy rice, with gravy.', 5900, 'chicken-rice', [heat, extras, drink]),
      m('Fried chicken', 'Chicken and salad', 'Two pieces of crunchy chicken with a fresh green salad.', 6500, 'chicken-salad', [heat, extras, drink]),
      m('Fried chicken', 'Three piece box', 'Three pieces and a big helping of chips, boxed to go.', 7500, 'chicken-box', [heat, extras, drink]),
      m('Fried chicken', 'Family tray', 'Eight pieces, a mountain of chips and a bowl of slaw. Feeds four.', 21900, 'chicken-tray', [heat, extras]),
      m('Wings', 'Six hot wings', 'Crispy wings tossed in sticky chilli sauce.', 7500, 'hot-wings', [['Sauce', 1, 1, [['Hot', 0], ['Extra hot', 0], ['Honey and chilli', 0]]], extras, drink]),
      m('Wings', 'Twelve hot wings', 'Twice the wings, and enough sauce to share.', 13900, 'wings', [['Sauce', 1, 1, [['Hot', 0], ['Extra hot', 0], ['Honey and chilli', 0]]], drink]),
      m('Curry and rice', 'Chicken curry and rice', 'Tender chicken and potato in a rich gravy, over rice.', 8500, 'chicken-curry', [['Heat', 1, 1, [['Mild', 0], ['Medium', 0], ['Proper hot', 0]]], drink]),
      m('Curry and rice', 'Mutton curry and rice', 'Slow-cooked mutton on the bone, with sambals and rice.', 11000, 'mutton-curry', [['Heat', 1, 1, [['Mild', 0], ['Medium', 0], ['Proper hot', 0]]], drink]),
      m('Chips and sides', 'Hot chips', 'Thick-cut, golden, salted while they are hot.', 3000, 'hot-chips', [['Size', 1, 1, [['Regular', 0], ['Large', 1000]]], ['On top', 0, 2, [['Salt and vinegar', 0], ['Chicken spice', 0]]]]),
      m('Chips and sides', 'Slaw', 'Crunchy cabbage, carrot and lemon mayo.', 2000, 'slaw'),
      m('Drinks', 'Cola', 'Ice cold, 330 ml.', 2200, 'cola'), m('Drinks', 'Ginger beer', 'Cloudy and fiery, 330 ml.', 2400, 'ginger'),
    ],
  },
  grill: {
    name: 'Burgers, wings and sides', special: 'Wings for the table', specialText: 'Twenty-four flame-grilled wings in two flavours. Bring serviettes.', specialPhoto: 'promo-wings', hero: 'hero-grill',
    meals: [
      m('Burgers', 'Double smash', 'Two patties, cheddar, pickles and house sauce.', 11500, 'burger', burger), m('Burgers', 'Single smash', 'One patty, cheddar, pickles and house sauce.', 7900, 'single', burger),
      m('Wings', 'Peri-peri wings', 'Eight wings, flame-grilled and sticky.', 9800, 'wings', [['Heat', 1, 1, [['Mild', 0], ['Hot', 0], ['Extra hot', 0]]], drink]),
      m('Wings', 'Wings for the table', 'Twenty-four wings, up to two flavours.', 26500, 'platter', [['Flavours', 1, 2, [['Peri-peri', 0], ['Lemon and herb', 0], ['Smoky barbecue', 0]]]]),
      m('Sides', 'Loaded fries', 'Skin-on chips, cheddar, bacon and spring onion.', 7200, 'fries'), m('Sides', 'Slaw', 'Crunchy cabbage, carrot and lemon mayo.', 3200, 'slaw'),
      m('Drinks', 'Ginger beer', 'Cloudy and fiery, 330 ml.', 2400, 'ginger'), m('Drinks', 'Cola', 'Ice cold, 330 ml.', 2200, 'cola'),
    ],
  },
  kota: {
    name: 'Kotas, bunny chow and chips', special: 'The Full House', specialText: 'Chips, russian, cheese, egg and atchar in a quarter loaf. Grab it with both hands.', specialPhoto: 'promo-kota', hero: 'kota-cut',
    meals: [
      m('Kotas', 'The Starter', 'Chips, polony and atchar.', 4500, 'starter', kota), m('Kotas', 'The Full House', 'Chips, russian, cheese, egg and atchar.', 7500, 'kota', kota), m('Kotas', 'The Family Loaf', 'A whole loaf, four fillings, for sharing.', 16000, 'family', kota),
      m('Bunny chow', 'Mutton bunny', 'Mutton curry in a quarter loaf.', 9500, 'bunny', [['Heat', 1, 1, [['Mild', 0], ['Proper Durban hot', 0]]]]),
      m('Chips', 'Russian and chips', 'Big portion, vinegar, atchar on the side.', 6000, 'chips', [drink]),
    ],
  },
};
export type SampleId = keyof typeof samples;
export const sampleFor = (kind: string): SampleId => (kind === 'Kota or street food' ? 'kota' : kind === 'Chicken takeaway' ? 'chicken' : 'grill');
export type Look = 'docket' | 'wall' | 'crisp' | 'flame';
export const looks: [Look, string][] = [['docket', 'Deep green and gold'], ['wall', 'Bright yellow, blue and red'], ['crisp', 'Chilli red and golden yellow'], ['flame', 'Black with flame colours and lime']];
export const isLook = (x: string): x is Look => looks.some(([l]) => l === x);
/** The big photo at the top of a new ordering website. The painted wall shows words instead, unless it has the cut-out kota. */
export const heroPhoto = (kind: string, look: Look) => { const k = sampleFor(kind); return look === 'wall' && k !== 'kota' ? null : look !== 'wall' && k === 'kota' ? 'promo-kota' : samples[k].hero; };
/** The first words on a new ordering website, until the owner writes their own. */
export function firstWords(kind: string, look: Look): [title: string, text: string] {
  if (look === 'wall') return kind === 'Kota or street food' ? ['Kota', 'Built the way you say it, and ready when you are.'] : ['Hungry?', 'Order here, pay online, and we start cooking.'];
  return ({
    'Chicken takeaway': ['Crunchy, golden, gone in minutes', 'Fresh fried chicken, hot wings and proper curry. Order now and we start frying.'],
    Restaurant: ['Good food, your table or ours', 'Order online to collect, or let us bring it to your door.'],
    'Kota or street food': ['Big flavour in both hands', 'Built the way you say it, and ready when you are.'],
    'Home kitchen': ['Home-cooked, made for you', 'Order today and taste why the neighbours keep coming back.'],
    Caterer: ['Good food for every crowd', 'From one plate to a full hall. Order online in a minute.'],
    'Food truck': ['Hot off the truck', 'Order ahead, skip the queue, and collect it hot.'],
  } as Record<string, [string, string]>)[kind] ?? ['Made when you order', 'Order online, and we start cooking the moment it reaches our kitchen.'];
}
