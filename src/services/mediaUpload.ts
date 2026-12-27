import { upload } from '@vercel/blob/client';
import { auth } from '../lib/firebase';

// Media (stories, reels, posts, chat photos/voice) uploads straight to
// Vercel Blob and only the URL is saved in Firestore. (Firebase Storage was
// never enabled on this project — the bucket does not exist — so Blob is
// the app's media storage since v2.0.1.)
const MAX_FALLBACK_BYTES = 650 * 1024;

function extensionFor(dataUrl: string): string {
  const mime = dataUrl.slice(5, dataUrl.indexOf(';')) || '';
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('heic')) return 'heic';
  if (mime.includes('audio')) return 'webm';
  return 'jpg';
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * If `value` is a data-URL, upload it and return the public URL.
 * Regular URLs pass through untouched. If the upload fails and the file is
 * small enough, fall back to the data-URL so posting still works.
 */
export async function uploadMediaIfNeeded(
  value: string | null | undefined,
  folder: string
): Promise<string> {
  if (!value || !value.startsWith('data:')) return value || '';
  const uid = auth.currentUser?.uid || 'anonymous';
  const approxBytes = Math.floor((value.length * 3) / 4);
  try {
    const blob = await dataUrlToBlob(value);
    const idToken = await auth.currentUser?.getIdToken();
    const result = await upload(
      `users/${uid}/${folder}/${Date.now()}.${extensionFor(value)}`,
      blob,
      {
        access: 'public',
        handleUploadUrl: '/api/media/upload',
        clientPayload: JSON.stringify({ idToken }),
        contentType: blob.type || undefined,
      }
    );
    return result.url;
  } catch (err) {
    console.warn('[MediaUpload] Blob upload failed:', err);
    if (approxBytes <= MAX_FALLBACK_BYTES) return value;
    throw new Error(
      'Não foi possível enviar o arquivo. Verifique a conexão e tente novamente.'
    );
  }
}

export async function uploadMediaListIfNeeded(
  values: string[] | undefined,
  folder: string
): Promise<string[]> {
  if (!values || values.length === 0) return [];
  return Promise.all(values.map((v) => uploadMediaIfNeeded(v, folder)));
}
