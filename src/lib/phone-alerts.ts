// Runs in the browser: asks the person, then gets this phone's address for alerts.
import type { PhoneInput } from './push';

export const canAlert = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const same = (a: ArrayBuffer | null, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);

/** Null when the person said no, or the phone cannot do it. */
export async function askPhone(publicKey: string): Promise<PhoneInput | null> {
  if (!canAlert() || (await Notification.requestPermission()) !== 'granted') return null;
  await navigator.serviceWorker.register('/sw.js');
  const { pushManager } = await navigator.serviceWorker.ready, key = bytes(publicKey);
  let sub = await pushManager.getSubscription();
  // An address made with an older key would never work again.
  if (sub && !same(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
  sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return sub.toJSON() as PhoneInput;
}
/** This phone's address, if it already has one. */
export async function thisPhone(): Promise<string | null> {
  if (!canAlert() || Notification.permission !== 'granted') return null;
  return (await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription())?.endpoint ?? null;
}
