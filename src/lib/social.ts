/** South African numbers are written 082 123 4567 but WhatsApp needs 27821234567. */
export const intl = (phone: string) => phone.replace(/\D/g, '').replace(/^0(?!0)/, '27').replace(/^00/, '');
export const whatsapp = (phone: string, words = '') => `https://wa.me/${intl(phone)}${words ? `?text=${encodeURIComponent(words)}` : ''}`;
/** The Takeaway Pro team's own number, as on libotech.ai. */
export const TEAM_WHATSAPP = '0764746836';
export const isWhatsapp = (phone: string) => /^[1-9]\d{9,14}$/.test(intl(phone));
/** Takes "@zipnuz", "zipnuz" or a pasted Instagram link and gives the plain name, or null when it is none of those. */
export function instagramName(text: string): string | null {
  const name = text.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return /^[\w.]{1,30}$/.test(name) ? name.toLowerCase() : null;
}
