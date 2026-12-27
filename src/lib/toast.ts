// Tiny toast system (v2.0) replacing browser showToast() popups.
export function showToast(message: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message } }));
}
