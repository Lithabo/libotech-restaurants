import type { Tenant } from '@/lib/tenant';

/** The restaurant's own logo beside its name. Without one, its first letter stands in. */
export function Logo({ t, big, bar }: { t: Tenant; big?: boolean; bar?: boolean }) {
  const words = t.name.split(' ');
  const size = big ? 'size-20' : bar ? 'size-[74px]' : 'size-12 max-[359px]:size-10';
  return (
    <span className={`flex min-w-0 items-center ${bar ? 'gap-4' : 'gap-3 max-[359px]:gap-2'}`}>
      {t.logoImageId ? <img src={`/media/${t.logoImageId}`} alt="" width="56" height="56" className={`${size} shrink-0`} /> : <span aria-hidden className={`${size} title grid shrink-0 place-items-center rounded-full bg-accent text-2xl text-onaccent`}>{t.name[0]}</span>}
      <span className={`shout min-w-0 ${big ? 'text-5xl' : bar ? 'text-[length:var(--name)]' : 'text-[26px] max-[359px]:text-[21px]'}`}>
        {words.length === 2 ? <>{words[0]}{' '}<br />{words[1]}</> : t.name}
      </span>
    </span>
  );
}
