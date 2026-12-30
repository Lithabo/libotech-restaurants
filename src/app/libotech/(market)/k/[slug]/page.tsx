import type { Metadata } from 'next';
import { PhoneDocket, SideDocket } from '@/components/docket';
import { MenuList } from '@/components/menu-list';
import { withTenant } from '@/lib/db';
import { favourites as topMeals } from '@/lib/favourites';
import { rand } from '@/lib/format';
import { marketKitchen, marketKitchens } from '@/lib/market';
import { loadMenu } from '@/lib/menu';

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ meal?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await marketKitchen((await params).slug);
  return { title: t.name, description: t.heroText, openGraph: { title: `${t.name} on Takeaway Pro`, description: t.heroText, images: t.heroImageId ? [{ url: `/media/${t.heroImageId}?share`, width: 1200, height: 630 }] : [{ url: '/kitchens/share.jpg', width: 1200, height: 630 }] } };
}

export default async function KitchenPage({ params, searchParams }: P) {
  const t = await marketKitchen((await params).slug), { meal } = await searchParams;
  const [menu, all, favourites] = await Promise.all([loadMenu(t.id), marketKitchens(), withTenant(t.id, topMeals)]);
  const k = all.find((x) => x.slug === t.slug);
  if (!k) return <p className="mx-auto max-w-[1320px] px-5 py-20 text-lg sm:px-8">{t.name} has not added a menu yet.</p>;
  const canOrder = !t.paused && k.status !== 'Orders by phone';
  const docket = { delivery: t.deliveryEnabled, collection: t.collectionEnabled, fromFee: k.delivers ? k.zones[0]!.feeCents : null, openText: k.open ? `${k.status}.` : k.status === 'Closed now' ? 'Closed now. You can order for later.' : `${k.status}.`, canOrder, checkoutHref: `/k/${t.slug}/checkout` };
  return (
    <div className="mx-auto max-w-[1440px] lg:px-8">
      <section className="px-3 sm:px-6 lg:px-0"><div className="grid overflow-hidden rounded-[32px] bg-hero text-onhero lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:rounded-[44px]">
        <div className="flex flex-col justify-center gap-4 p-7 sm:p-10 lg:p-14">
          <h1 className="shout text-[clamp(36px,4.6vw,68px)]">{t.name}</h1>
          <p className="text-lg">{[k.kind, t.address].filter(Boolean).join(', ')}</p>
          <p className="flex items-center gap-2.5 text-lg font-semibold"><span aria-hidden className={`size-3 rounded-full ${k.open ? 'bg-[#5fd38d]' : 'bg-[#ffb199]'}`} />{k.status}</p>
          {k.delivers && <p className="text-lg">Delivers to {k.zones.map((z) => z.name).join(', ')}, from {rand(k.zones[0]!.feeCents)}</p>}
          {k.pay && <p className="text-lg">{k.pay}</p>}
          {!canOrder && <a href={`tel:${t.phone.replace(/\s/g, '')}`} className="btn self-start bg-accent text-onaccent">Call {t.phone}</a>}
        </div>
        {k.photo ? <img src={`/media/${k.photo}`} srcSet={`/media/${k.photo}?w=960 960w, /media/${k.photo} 2000w`} sizes="(max-width: 1024px) 100vw, 55vw" alt="" className="aspect-16/10 h-full w-full object-cover max-lg:order-first lg:max-h-[440px]" /> : null}
      </div></section>
      <div className="flex items-start pt-12"><div className="min-w-0 flex-1"><MenuList menu={menu} favourites={favourites} chat={null} first={meal} /></div><SideDocket {...docket} /></div>
      <PhoneDocket {...docket} />
    </div>
  );
}
