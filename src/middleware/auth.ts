import type { Request, Response, NextFunction } from 'express';
import { getAdminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser, verifyLocalSessionToken } from '../db/users.ts';

export interface AuthPrincipal {
  uid: string;
  email?: string;
  name?: string;
}

export interface AuthRequest extends Request {
  user?: AuthPrincipal;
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
    if (token.startsWith('ck_')) {
      const localUser = await verifyLocalSessionToken(token);
      if (!localUser) {
        res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
        return;
      }
      req.user = {
        uid: localUser.uid,
        email: localUser.email || undefined,
        name: localUser.displayName || undefined,
      };
      next();
      return;
    }

    const adminAuth = await getAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(token);
    const displayName = typeof decodedToken.name === 'string' ? decodedToken.name : '';
    await getOrCreateUser(decodedToken.uid, decodedToken.email || '', displayName);
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: displayName || undefined,
    };
    next();
  } catch (error) {
    console.error('Error verifying auth token or syncing user:', error);
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('Database') || msg.includes('Verifikasi sesi gagal')) {
      res.status(503).json({ error: 'Layanan database sedang sibuk. Silakan coba lagi.' });
      return;
    }
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
  }
};
