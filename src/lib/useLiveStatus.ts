import { useEffect, useRef, useState } from 'react';
import {
  fetchLiveStatus,
  OFFLINE_LIVE_STATUS,
  type ChannelLiveStatus,
} from '../services/youtube';
import { authHeaders } from './apiAuth';

/**
 * Polls the automatic YouTube live detection while the member has the app
 * open. When a live is detected (or an upcoming live starts within
 * 30 minutes), the first app to notice asks the server to broadcast the
 * push alert; the server re-verifies on YouTube and dedupes, so members
 * get one "culto ao vivo" / "vai começar" notification per live.
 */
export function useLiveStatus(pollMs = 60_000): ChannelLiveStatus {
  const [status, setStatus] = useState<ChannelLiveStatus>(OFFLINE_LIVE_STATUS);
  const notifyAttemptedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;

    const maybeNotify = async (current: ChannelLiveStatus) => {
      if (current.status === 'offline' || !current.videoId) return;
      if (current.status === 'upcoming') {
        const startMs = current.scheduledStartTime
          ? Date.parse(current.scheduledStartTime)
          : NaN;
        if (!Number.isFinite(startMs) || startMs - Date.now() > 30 * 60_000) return;
      }
      const key = `${current.videoId}:${current.status}`;
      if (notifyAttemptedRef.current.has(key)) return;
      notifyAttemptedRef.current.add(key);
      try {
        const { resolveTargetSubscriptionsFromFirestore } = await import(
          '../services/notificationService'
        );
        const subscriptions = await resolveTargetSubscriptionsFromFirestore('all');
        await fetch('/api/live/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ subscriptions }),
        });
      } catch {
        // Best effort: another member's app may trigger the alert instead.
      }
    };

    const check = async () => {
      const current = await fetchLiveStatus();
      if (cancelled) return;
      setStatus(current);
      void maybeNotify(current);
    };

    void check();
    const interval = window.setInterval(check, pollMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [pollMs]);

  return status;
}
