import { getStorage, ref, uploadString, getDownloadURL } from 'firebase/storage';
import { auth } from '../lib/firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { initializeApp, getApps } from 'firebase/app';

// Version 2.0: media (photos, reels, stories, voice notes) is uploaded to
// Firebase Storage and only the URL is saved in Firestore. Before, whole
// files were stored as base64 data-URLs inside documents, which broke the
// 1 MiB Firestore document limit for almost any phone video.
const app = getApps()[0] || initializeApp(firebaseConfig);
const storage = getStorage(app);

const MAX_FALLBACK_BYTES = 650 * 1024;

function extensionFor(dataUrl: string): string {
  const mime = dataUrl.slice(5, dataUrl.indexOf(';')) || '';
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('audio')) return 'webm';
  return 'jpg';
}

/**
 * If `value` is a data-URL, upload it to Storage and return the public URL.
 * Regular URLs pass through untouched. If Storage is unavailable and the
 * file is small enough, fall back to the data-URL so posting still works.
 */
export async function uploadMediaIfNeeded(
  value: string | null | undefined,
  folder: string
): Promise<string> {
  if (!value || !value.startsWith('data:')) return value || '';
  const uid = auth.currentUser?.uid || 'anonymous';
  const approxBytes = Math.floor((value.length * 3) / 4);
  try {
    const path = `users/${uid}/${folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}.${extensionFor(value)}`;
    const storageRef = ref(storage, path);
    await uploadString(storageRef, value, 'data_url');
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.warn('[MediaUpload] Storage upload failed:', err);
    if (approxBytes <= MAX_FALLBACK_BYTES) return value;
    throw new Error(
      'Não foi possível enviar o arquivo. Verifique a conexão e tente um arquivo menor.'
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
