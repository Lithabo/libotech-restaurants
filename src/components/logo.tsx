import type { Tenant } from '@/lib/tenant';

/** The restaurant's own logo beside its name. Without one, its first letter stands in. */
export function Logo({ t, big }: { t: Tenant; big?: boolean }) {
  const words = t.name.split(' ');
  const size = big ? 'size-20' : 'size-12 lg:size-14';
  return (
    <span className="flex min-w-0 items-center gap-3">
      {t.logoImageId ? <img src={`/media/${t.logoImageId}`} alt="" width="56" height="56" className={`${size} shrink-0`} /> : <span aria-hidden className={`${size} title grid shrink-0 place-items-center rounded-full bg-accent text-2xl text-onaccent`}>{t.name[0]}</span>}
      <span className={`shout min-w-0 ${big ? 'text-5xl' : 'text-[26px] lg:text-[32px]'}`}>
        {words.length === 2 ? <>{words[0]}{' '}<br />{words[1]}</> : t.name}
      </span>
    </span>
  );
}

/** The round sign that hangs from the middle of the header on wide screens. */
export function Sign({ t }: { t: Tenant }) {
  const words = t.name.split(' ');
  return (
    <span className="sign">
      {t.logoImageId && <img src={`/media/${t.logoImageId}`} alt="" width="66" height="66" className="size-[66px]" />}
      <span className="shout text-center text-[27px]">{words.length === 2 ? <>{words[0]}{' '}<br />{words[1]}</> : t.name}</span>
    </span>
  );
}
