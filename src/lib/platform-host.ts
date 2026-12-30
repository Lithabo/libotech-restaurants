export const platformHost = () => (process.env.PLATFORM_HOST ?? 'kitchens.localhost').toLowerCase();

/** Every branch of the test project has its own address, so there the platform pages show on that branch's address too. */
export function isPlatform(host: string) {
  const testPages = process.env.TEST_SITE === '1' && process.env.VERCEL_ENV === 'preview' ? [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL] : [];
  return [platformHost(), ...testPages].includes(host.split(':')[0]!.toLowerCase());
}
