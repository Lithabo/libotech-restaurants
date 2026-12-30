import { afterEach, expect, test, vi } from 'vitest';
import { isPlatform, movedTo } from '../src/lib/platform-host';
import { alertTeam } from '../src/lib/signup-alert';

const kitchen = { name: 'Gogo\nKitchen', kind: 'Home kitchen', plan: 'one', address: 'Demo Town', owner: 'Gogo Test', phone: '082 123 4567', email: 'gogo@example.com' };
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test('a sign-up is emailed to the team only when the alert is set up', async () => {
  const send = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}'));
  vi.stubGlobal('fetch', send);
  expect(await alertTeam(kitchen)).toBe(false);
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv('SIGNUP_ALERT_KEY', 'test'); vi.stubEnv('SIGNUP_ALERT_TO', 'team@example.com'); vi.stubEnv('SIGNUP_ALERT_FROM', 'alerts@example.com');
  expect(await alertTeam(kitchen)).toBe(true);
  const mail = JSON.parse(String(send.mock.calls[0]![1].body));
  expect(mail).toMatchObject({ to: 'team@example.com', subject: 'New kitchen: Gogo Kitchen' });
  expect(mail.text).toContain('Phone: 082 123 4567');
  send.mockResolvedValueOnce(new Response('no', { status: 500 }));
  await expect(alertTeam(kitchen)).rejects.toThrow('Sign-up alert 500');
});

test("a branch's own address shows the platform only on test pages", () => {
  vi.stubEnv('PLATFORM_HOST', 'kitchens.example'); vi.stubEnv('VERCEL_BRANCH_URL', 'branch.example'); vi.stubEnv('VERCEL_ENV', 'preview');
  expect([isPlatform('Kitchens.example:3000'), isPlatform('branch.example')]).toEqual([true, false]);
  vi.stubEnv('TEST_SITE', '1');
  expect(isPlatform('branch.example')).toBe(true);
  vi.stubEnv('VERCEL_ENV', 'production');
  expect(isPlatform('branch.example')).toBe(false);
});

test('an older address keeps showing the platform, and a kitchen under it does not', () => {
  vi.stubEnv('PLATFORM_HOST', 'new.example'); vi.stubEnv('PLATFORM_OTHER_HOSTS', 'Old.example, www.new.example');
  expect(['new.example', 'old.example', 'www.new.example', 'mamas.old.example'].map(isPlatform)).toEqual([true, true, true, false]);
  vi.stubEnv('PLATFORM_OTHER_HOSTS', '');
  expect([isPlatform(''), isPlatform('old.example')]).toEqual([false, false]);
});

test('visitors on an old address go to the same page on the new one', () => {
  vi.stubEnv('PLATFORM_HOST', 'new.example'); vi.stubEnv('PLATFORM_OLD_HOSTS', 'old.example,new.example');
  expect(movedTo('Old.example', 'GET', '/start?plan=two')).toBe('https://new.example/start?plan=two');
  expect([movedTo('old.example', 'POST', '/start'), movedTo('new.example', 'GET', '/'), movedTo('mamas.old.example', 'GET', '/')]).toEqual([null, null, null]);
  expect(isPlatform('old.example')).toBe(true);
});

test('sends visitors of a kitchen to its new address, and leaves its own domain alone', () => {
  vi.stubEnv('PLATFORM_HOST', 'new.example'); vi.stubEnv('PLATFORM_OLD_HOSTS', 'kitchens.old.example'); vi.stubEnv('KITCHEN_BASE', 'new.example'); vi.stubEnv('KITCHEN_OLD_BASES', 'kitchens.old.example,new.example,example');
  expect(movedTo('Mamas.kitchens.old.example', 'GET', '/track/abc?x=1')).toBe('https://mamas.new.example/track/abc?x=1');
  expect(movedTo('kitchens.old.example', 'GET', '/start')).toBe('https://new.example/start');
  expect([movedTo('mamas.kitchens.old.example', 'POST', '/'), ...['mamas.new.example', 'mamas.old.example', 'a.b.kitchens.old.example', 'new.example'].map((h) => movedTo(h, 'GET', '/'))]).toEqual([null, null, null, null, null]);
});
