import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token autentikasi kosong.' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    await getOrCreateUser(decodedToken.uid, decodedToken.email || '');
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token or syncing user:', error);
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('Database')) {
      res.status(503).json({ error: 'Layanan database sedang sibuk. Silakan coba lagi.' });
      return;
    }
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
  }
};
