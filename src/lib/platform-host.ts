export const platformHost = () => (process.env.PLATFORM_HOST ?? 'kitchens.localhost').toLowerCase();

/** Other addresses that show the same pages, so a move to a new address never leaves a gap. */
const otherHosts = () => (process.env.PLATFORM_OTHER_HOSTS ?? '').toLowerCase().split(',').map((h) => h.trim()).filter(Boolean);

/** Every branch of the test project has its own address, so there the platform pages show on that branch's address too. */
export function isPlatform(host: string) {
  const testPages = process.env.TEST_SITE === '1' && process.env.VERCEL_ENV === 'preview' ? [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL] : [];
  return [platformHost(), ...otherHosts(), ...testPages].includes(host.split(':')[0]!.toLowerCase());
}
