'use client';
import { ActionForm } from '@/components/admin';
import { findKitchen } from './actions';

export function FindKitchen() {
  return (
    <ActionForm action={findKitchen} button="Go to my sign-in page" className="gap-5">
      <label className="label">Your kitchen&apos;s web address or name<input name="kitchen" required maxLength={200} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="field" /><span className="font-normal text-muted">It is the address your customers use to order.</span></label>
    </ActionForm>
  );
}
