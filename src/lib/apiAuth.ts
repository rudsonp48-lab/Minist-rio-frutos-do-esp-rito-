import { auth } from './firebase';

// Authorization header with the signed-in user's Firebase ID token,
// required by the app's AI/push API endpoints since version 2.0.
export async function authHeaders(): Promise<Record<string, string>> {
  try {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}
