// Helpers for the Cultos Ao Vivo page and its Admin controls.
// The live stream is a YouTube live/video configured by an admin in
// app_config/main (isLiveActive + liveVideoId + liveTitle). There is no
// default/placeholder video: without an explicit admin configuration the
// page must show an honest "fora do ar" state.

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Accepts a raw YouTube video id or any common YouTube URL shape
 * (watch?v=, youtu.be/, /live/, /embed/, /shorts/) and returns the
 * 11-character video id, or null when nothing valid is found.
 */
export function parseYouTubeVideoId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (!value) return null;
  if (VIDEO_ID_RE.test(value)) return value;

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0] || '';
      return VIDEO_ID_RE.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const fromQuery = url.searchParams.get('v') || '';
      if (VIDEO_ID_RE.test(fromQuery)) return fromQuery;
      const parts = url.pathname.split('/').filter(Boolean);
      const marker = parts.findIndex((p) => ['live', 'embed', 'shorts', 'v'].includes(p));
      if (marker >= 0 && VIDEO_ID_RE.test(parts[marker + 1] || '')) {
        return parts[marker + 1];
      }
    }
  } catch {
    // Not a URL — fall through to the loose match below.
  }

  const loose = value.match(/(?:v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  return loose ? loose[1] : null;
}

export interface LiveConfig {
  isLiveActive?: boolean;
  liveVideoId?: string;
  liveTitle?: string;
}

/** True only when an admin explicitly turned the live on with a valid video. */
export function resolveLive(config: LiveConfig | null | undefined) {
  const videoId = parseYouTubeVideoId(config?.liveVideoId);
  const isLive = config?.isLiveActive === true && !!videoId;
  return {
    isLive,
    videoId: isLive ? videoId : null,
    title: (config?.liveTitle || '').trim() || 'Culto & Celebração',
  };
}

// Regular service schedule (same times shown on the About page).
const SERVICES = [
  { day: 0, hour: 19, minute: 0, label: 'Culto de Celebração' }, // Domingo 19h
  { day: 3, hour: 19, minute: 30, label: 'Culto da Palavra & Oração' }, // Quarta 19h30
];

/** Next scheduled service from `from`, in the device's local timezone. */
export function nextService(from = new Date()) {
  let best: { date: Date; label: string } | null = null;
  for (const service of SERVICES) {
    for (let addDays = 0; addDays < 8; addDays++) {
      const candidate = new Date(from);
      candidate.setDate(from.getDate() + addDays);
      candidate.setHours(service.hour, service.minute, 0, 0);
      if (candidate.getDay() !== service.day) continue;
      if (candidate.getTime() <= from.getTime()) continue;
      if (!best || candidate.getTime() < best.date.getTime()) {
        best = { date: candidate, label: service.label };
      }
      break;
    }
  }
  return best;
}

export function formatServiceDate(date: Date) {
  const day = date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${day} às ${time}`;
}
