import { describe, expect, it, vi } from 'vitest';
import { emailReset, readReset, resetCode } from '@/lib/reset';

const who = { id: 'cm1', email: 'boss@example.com', passwordHash: 'salt:hash' };
const find = (w: typeof who | null) => async (id: string) => (w && id === w.id ? w : null);

describe('forgot password', () => {
  it('knows its own link', async () => { expect(await readReset('k1', resetCode('k1', who), find(who))).toBe(who); });
  it('stops working once the password has changed, so it works once', async () => { expect(await readReset('k1', resetCode('k1', who), find({ ...who, passwordHash: 'salt:new' }))).toBeNull(); });
  it('stops working after an hour', async () => {
    const code = resetCode('k1', who, 1_800_000_000_000);
    expect(await readReset('k1', code, find(who), 1_800_000_000_000 + 3_599_000)).toBe(who);
    expect(await readReset('k1', code, find(who), 1_800_000_000_000 + 3_601_000)).toBeNull();
  });
  it('does not work at another kitchen, for another person, or with a changed date', async () => {
    const [id, until, seal] = resetCode('k1', who).split('.');
    expect(await readReset('k2', `${id}.${until}.${seal}`, find(who))).toBeNull();
    expect(await readReset('platform', `${id}.${until}.${seal}`, find(who))).toBeNull();
    expect(await readReset('k1', `cm2.${until}.${seal}`, find({ ...who, id: 'cm2' }))).toBeNull();
    expect(await readReset('k1', `${id}.${+until! + 1}.${seal}`, find(who))).toBeNull();
    for (const junk of ['', '.', 'a.b.c', `${id}.${until}`, `${id}.${until}.${seal}.x`]) expect(await readReset('k1', junk, find(who))).toBeNull();
  });
  it('uses the alert sender until the kitchens have their own', async () => {
    vi.stubEnv('RESEND_API_KEY', ''); vi.stubEnv('EMAIL_FROM', ''); vi.stubEnv('SIGNUP_ALERT_KEY', 'k'); vi.stubEnv('SIGNUP_ALERT_FROM', 'a@b.co');
    const sent = vi.fn(async (_u: string, _o: RequestInit) => new Response('{}')); vi.stubGlobal('fetch', sent);
    await emailReset('boss@example.com', 'Boss', 'Bun', 'https://bun.test/admin/reset?code=x');
    const body = JSON.parse(String(sent.mock.calls[0]![1].body));
    expect(body).toMatchObject({ from: 'Takeaway Pro <a@b.co>', to: 'boss@example.com' });
    expect(body.text).toContain('https://bun.test/admin/reset?code=x');
    vi.unstubAllGlobals(); vi.unstubAllEnvs();
  });
});
