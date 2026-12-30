export const platformHost = () => (process.env.PLATFORM_HOST ?? 'kitchens.localhost').toLowerCase();

/** Other addresses that show the same pages, so a move to a new address never leaves a gap. */
const list = (v?: string) => (v ?? '').toLowerCase().split(',').map((h) => h.trim()).filter(Boolean);
const otherHosts = () => [...list(process.env.PLATFORM_OTHER_HOSTS), ...oldHosts()];
/** Addresses we have moved away from. Visitors there are sent to the same page on PLATFORM_HOST. */
const oldHosts = () => list(process.env.PLATFORM_OLD_HOSTS).filter((h) => h !== platformHost());

/** New kitchens get an address under this, such as mamas.example.co.za. */
export const kitchenBase = () => (process.env.KITCHEN_BASE ?? 'localhost').toLowerCase();

/** mamas.old.example is now mamas.new.example. A kitchen's own domain, which is not under an old base, never moves. */
export function newKitchenHost(host: string) {
  const h = host.split(':')[0]!.toLowerCase(), [, name, base] = /^([a-z0-9-]+)\.(.+)$/.exec(h) ?? [];
  return name && h !== platformHost() && base !== kitchenBase() && list(process.env.KITCHEN_OLD_BASES).includes(base!) ? `${name}.${kitchenBase()}` : null;
}

/** Where a visitor on an old address should go. Only page visits move, so a form that is already open can still be sent. */
export function movedTo(host: string, method: string, path: string) {
  if (!['GET', 'HEAD'].includes(method)) return null;
  const to = oldHosts().includes(host.split(':')[0]!.toLowerCase()) ? platformHost() : newKitchenHost(host);
  return to && `https://${to}${path}`;
}

/** Every branch of the test project has its own address, so there the platform pages show on that branch's address too. */
export function isPlatform(host: string) {
  const testPages = process.env.TEST_SITE === '1' && process.env.VERCEL_ENV === 'preview' ? [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL] : [];
  return [platformHost(), ...otherHosts(), ...testPages].includes(host.split(':')[0]!.toLowerCase());
}
