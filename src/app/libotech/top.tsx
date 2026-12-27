import Link from 'next/link';

export function Top({ children }: { children?: React.ReactNode }) {
  return (
    <header className="bg-hero text-onhero"><div className="mx-auto flex min-h-19 max-w-[1320px] items-center justify-between gap-x-3 px-5 py-2 sm:px-8">
      <Link href="/" className="title text-lg whitespace-nowrap max-[430px]:whitespace-normal max-[430px]:leading-tight [font-stretch:100%] sm:text-2xl">LiboTech Kitchens</Link>
      {children}
    </div></header>
  );
}
export function Foot() {
  return <footer className="bg-hero text-onhero"><div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8"><p>LiboTech Kitchens is made in South Africa by LiboTech.</p><nav aria-label="More" className="flex gap-6 font-bold"><a className="inline-flex min-h-11 items-center underline" href="https://libotech.ai">libotech.ai</a><Link className="inline-flex min-h-11 items-center underline" href="/control" prefetch={false}>LiboTech staff</Link></nav></div></footer>;
}
