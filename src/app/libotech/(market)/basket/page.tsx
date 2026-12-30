import { Baskets } from '../../market-bits';

export const metadata = { title: 'Your basket', robots: { index: false } };
export default function Page() {
  return <div className="mx-auto max-w-3xl px-5 pt-32 sm:px-8 lg:pt-36"><h1 className="shout pb-8 text-[clamp(36px,4.6vw,64px)]">Your basket</h1><Baskets /></div>;
}
