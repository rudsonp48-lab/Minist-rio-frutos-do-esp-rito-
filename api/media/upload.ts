import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { verifyFirebaseIdToken, checkRateLimit } from '../../lib/firebaseAuthVerify.js';

// Direct-to-Blob uploads for stories/reels/posts/chat media (v2.0.1).
// The browser uploads straight to Vercel Blob (no function size limit);
// this endpoint only authorizes signed-in church members.
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        const token = (() => {
          try {
            return JSON.parse(clientPayload || '{}').idToken as string | undefined;
          } catch {
            return undefined;
          }
        })();
        const user = await verifyFirebaseIdToken(
          token ? `Bearer ${token}` : undefined
        );
        if (!user) {
          throw new Error('Faça login para publicar mídia.');
        }
        if (!checkRateLimit(`media-upload:${user.uid}`, 30)) {
          throw new Error('Muitos envios seguidos. Aguarde um instante.');
        }
        return {
          allowedContentTypes: [
            'image/jpeg', 'image/png', 'image/webp', 'image/gif',
            'image/heic', 'image/heif', 'image/avif',
            'video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v',
            'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg',
          ],
          maximumSizeInBytes: 100 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ uid: user.uid }),
        };
      },
      onUploadCompleted: async () => {
        // Nothing to persist here: the client saves the returned URL in Firestore.
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (error) {
    return res.status(400).json({
      error: error instanceof Error ? error.message : 'Falha no envio da mídia.',
    });
  }
}
