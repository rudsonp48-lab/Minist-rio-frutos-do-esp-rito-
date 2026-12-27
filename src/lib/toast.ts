// Tiny toast system (v2.0) replacing browser showToast() popups.
export function showToast(message: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message } }));
}

let quotaToastShown = false;
// Firestore free-tier daily quota ran out once (2026-12-27) and the feed
// silently looked empty. Tell the member what happened, once per session.
export function showQuotaToastIfNeeded(error: unknown) {
  const code = (error as { code?: string })?.code || '';
  const message = error instanceof Error ? error.message : String(error || '');
  if (quotaToastShown) return;
  if (code.includes('resource-exhausted') || /quota/i.test(message)) {
    quotaToastShown = true;
    showToast('O limite diário gratuito do banco de dados acabou por hoje. As publicações voltam a aparecer quando o limite renovar (de madrugada).');
  }
}
