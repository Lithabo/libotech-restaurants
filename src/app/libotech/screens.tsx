/** Small pictures of the real screens, drawn in HTML so they stay sharp. Everything in them is made up. */
type Slip = { no: string; ago: string; who: string; paper: string; meals: [string, string][]; go: string };
const lanes: { name: string; slips: Slip[] }[] = [
  { name: 'New', slips: [{ no: '0412', ago: 'just now', who: 'Naledi, delivery', paper: 'bg-[#f8c6cf]', meals: [['2 The Full House', 'Hot, extra atchar'], ['1 Russian and chips', '']], go: 'Accept order' }] },
  { name: 'Cooking', slips: [{ no: '0411', ago: '6 min', who: 'Table 4', paper: 'bg-[#c6e6d1]', meals: [['1 Double smash', 'Beef, bacon, no pickles'], ['1 Peri-peri wings', 'Extra hot'], ['2 Ginger beer', '']], go: 'Mark ready' }] },
  { name: 'Ready', slips: [{ no: '0410', ago: '11 min', who: 'Kabelo, collection', paper: 'bg-[#fbe38c]', meals: [['1 Mutton bunny', 'Proper Durban hot']], go: 'Hand over' }] },
];

/** The kitchen board on a tablet, rising out of the bottom of the hero with a burger in front of it. */
export function PassScreen() {
  return (
    <div aria-hidden className="relative mx-auto mt-14 max-w-[1120px] lg:mt-20">
      <div className="rounded-t-[30px] bg-[#04150f] p-2.5 pb-0 shadow-[0_-10px_80px_-10px_rgb(0_0_0/0.45)] sm:rounded-t-[44px] sm:p-4 sm:pb-0">
        <div className="h-[430px] overflow-hidden rounded-t-[22px] bg-soft px-4 pt-5 text-ink sm:h-[480px] sm:rounded-t-[30px] sm:px-7 sm:pt-7">
          <p className="title pb-5 text-2xl sm:text-3xl">3 orders on the pass</p>
          <div className="flex gap-4 sm:gap-5">{lanes.map((l, i) => (
            <div key={l.name} className="w-[232px] shrink-0 sm:w-auto sm:min-w-0 sm:flex-1">
              <p className="flex justify-between px-1 pb-3 font-semibold"><span>{l.name}</span><span className="tab-nums text-muted">{l.slips.length}</span></p>
              {l.slips.map((d) => (
                <div key={d.no} className={`${d.paper} ${i ? '' : 'lands'} flex flex-col gap-3 rounded-[20px] p-4 lg:p-5`}>
                  <div><p className="flex items-baseline justify-between gap-2"><span className="title tab-nums text-3xl">{d.no}</span><span className="text-sm font-semibold">{d.ago}</span></p><p>{d.who}</p></div>
                  <div className="flex flex-col gap-2 border-t border-ink/20 pt-3">{d.meals.map(([a, b]) => <div key={a}><p className="text-lg leading-tight font-bold">{a}</p>{b && <p className="text-[15px]">{b}</p>}</div>)}</div>
                  <span className="rounded-full bg-ink py-2.5 text-center font-semibold text-surface">{d.go}</span>
                </div>
              ))}
            </div>
          ))}</div>
        </div>
      </div>
      <img src={`/kitchens/burger-cut.webp`} alt="" width={551} height={421} fetchPriority="high" className="absolute -right-6 -bottom-7 h-auto w-[170px] drop-shadow-[0_24px_24px_rgb(4_21_15/0.45)] sm:-right-8 sm:-bottom-10 sm:w-[230px] lg:-right-20 lg:-bottom-12 lg:w-[310px] xl:-right-24" />
    </div>
  );
}

const card = 'rounded-[24px] bg-surface p-5 text-ink shadow-[0_24px_50px_-28px_rgb(12_53_41/0.55)] sm:p-7';

export function Counter() {
  const rows: [string, string][] = [['1 Double smash', 'R115'], ['1 Loaded fries', 'R72'], ['1 Ginger beer', 'R24']];
  return (
    <div aria-hidden className="grid min-h-[440px] place-items-center px-5 py-12 sm:px-12 lg:min-h-[560px]">
      <div className={`${card} tab-nums w-full max-w-[400px]`}>
        <p className="flex justify-between pb-4 text-muted"><span>Table 2</span><span>Lindiwe on the till</span></p>
        {rows.map(([a, b]) => <p key={a} className="flex justify-between border-t border-line py-3 text-lg font-semibold"><span>{a}</span><span>{b}</span></p>)}
        <p className="flex items-baseline justify-between border-t border-ink pt-4"><span className="text-lg font-semibold">To pay</span><span className="title text-4xl">R211</span></p>
        <div className="mt-5 grid grid-cols-2 gap-2 text-center font-semibold"><span className="rounded-full bg-hero py-3 text-onhero">Cash</span><span className="rounded-full bg-soft py-3">Card</span></div>
        <p className="mt-4 flex justify-between rounded-2xl bg-[#c6e6d1] px-4 py-3 font-semibold"><span>Change from R220</span><span>R9</span></p>
      </div>
    </div>
  );
}

export function Stock() {
  const rows: [string, string, string, boolean][] = [['Bread', '18 left', '36%', false], ['Russians', '42 left', '70%', false], ['Chips', '21 kg', '84%', false], ['Cheddar', '1.8 kg', '14%', true]];
  return (
    <div aria-hidden className="relative flex min-h-[520px] items-start px-5 pt-10 pb-56 sm:px-12 lg:min-h-[560px] lg:items-center lg:py-12">
      <div className={`${card} w-full max-w-[360px]`}>
        <p className="title pb-4 text-2xl">Stock</p>
        <div className="flex flex-col gap-5">{rows.map(([a, b, w, low]) => <div key={a}><p className="flex justify-between pb-2 text-lg"><span className="font-semibold">{a}</span><span className={`tab-nums ${low ? 'font-bold text-[#a82b16]' : ''}`}>{low ? `Low, ${b}` : b}</span></p><span className="block h-2.5 rounded-full bg-soft"><span className={`block h-full rounded-full ${low ? 'bg-[#c8321a]' : 'bg-action'}`} style={{ width: w }} /></span></div>)}</div>
      </div>
      <img src={`/kitchens/kota-cut.webp`} alt="" width={558} height={597} loading="lazy" className="absolute right-2 -bottom-3 h-auto w-[230px] drop-shadow-[0_24px_22px_rgb(80_20_30/0.35)] sm:right-8 sm:w-[300px] lg:-right-8 lg:-bottom-12 lg:w-[380px]" />
    </div>
  );
}

export function Kitchens() {
  const rows: [string, string, string, string][] = [['Halfpast Grill', '14 orders today', 'R4 123', 'burger'], ['Halfpast Harbour', '11 orders today', 'R2 987', 'wings'], ['Bafo Kota', '16 orders today', 'R3 260', 'kota']];
  return (
    <div aria-hidden className="grid min-h-[440px] place-items-center px-5 py-12 sm:px-12 lg:min-h-[560px]">
      <div className="flex w-full max-w-[520px] flex-col gap-3">
        <p className="title pb-2 text-2xl">My kitchens</p>
        {rows.map(([name, n, sum, photo]) => (
          <div key={name} className="flex items-center gap-4 rounded-[24px] bg-surface p-3 pr-5 shadow-[0_18px_40px_-28px_rgb(12_53_41/0.6)] sm:pr-7">
            <img src={`/kitchens/${photo}.webp`} alt="" width={72} height={72} loading="lazy" className="size-16 shrink-0 rounded-2xl object-cover sm:size-18" />
            <div className="min-w-0 flex-1"><p className="text-lg leading-snug font-bold">{name}</p><p className="text-muted">{n}</p></div>
            <p className="title tab-nums text-xl whitespace-nowrap">{sum}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
