/**
 * Emails from Takeaway Pro itself: to its own team, or to a kitchen's owner about their plan. It has its own key,
 * so it can be on while emails to the kitchens' customers are still off. Returns false when it is not set up.
 */
export async function teamMail(m: { to?: string; subject: string; text: string; attachments?: { filename: string; content: string }[] }) {
  const { SIGNUP_ALERT_KEY: key, SIGNUP_ALERT_TO: team, SIGNUP_ALERT_FROM: from } = process.env;
  if (!key || !team || !from) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: `Takeaway Pro <${from}>`, to: m.to ?? team, reply_to: team, subject: m.subject, text: m.text, attachments: m.attachments }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Team email ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}
