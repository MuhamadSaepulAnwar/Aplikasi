import crypto from 'node:crypto';
import { and, eq, gt, ilike } from 'drizzle-orm';
import { db } from './index.ts';
import { shopProfiles, users, userSessions } from './schema.ts';
import { sanitizeString } from './sanitize.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../lib/password.ts';
import type { AppUser } from '../types.ts';

export class AuthInputError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const cleanName = sanitizeString(displayName, 100);
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(cleanName ? { displayName: cleanName } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Database user sync failed.', { cause: error });
  }
}

export async function registerPasswordUser(
  nameInput: string,
  identifierInput: string,
  passwordInput: string
): Promise<{ token: string; user: AppUser }> {
  const cleanName = sanitizeString(nameInput, 80);
  const identifier = sanitizeString(identifierInput, 120).toLowerCase();
  const password = String(passwordInput || '');

  if (cleanName.length < 2) {
    throw new AuthInputError('Nama pengguna minimal 2 karakter.', 400);
  }
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(identifier) && !/^[a-z0-9._-]{3,40}$/i.test(identifier)) {
    throw new AuthInputError('Masukkan email yang valid atau username (min 3 karakter, huruf/angka).', 400);
  }
  if (password.length < 6 || password.length > 128) {
    throw new AuthInputError('Kata sandi minimal 6 karakter.', 400);
  }

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ uid: users.uid })
        .from(users)
        .where(ilike(users.email, identifier));

      if (existing) {
        throw new AuthInputError('Email atau username sudah terdaftar. Silakan masuk atau gunakan yang lain.', 409);
      }

      const uid = `local_${crypto.randomUUID()}`;
      const passwordHash = hashPassword(password);
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

      await tx.insert(users).values({
        uid,
        email: identifier,
        displayName: cleanName,
        passwordHash,
      });

      await tx.insert(shopProfiles).values({
        ownerId: uid,
        shopName: 'CetakKas Studio',
        tagline: 'Percetakan Digital & Sablon Custom',
        address: 'Jl. Industri Kreatif No. 12, Indonesia',
        phone: '0812-0000-0000',
        ownerName: cleanName,
        bankInfo: 'BCA 1234567890 a.n. CetakKas Studio',
        invoiceFooter:
          'Terima kasih atas pesanan Anda. Barang yang sudah dicetak tidak dapat dibatalkan.',
        logoDataUrl: '',
        accentColor: '#0EA5E9',
        invoicePrefix: 'INV',
      });

      await tx.insert(userSessions).values({
        tokenHash,
        uid,
        expiresAt,
      });

      return {
        token: rawToken,
        user: {
          uid,
          email: identifier,
          displayName: cleanName,
          provider: 'password',
        },
      };
    });
  } catch (error) {
    if (error instanceof AuthInputError) throw error;
    console.error('Database query failed in registerPasswordUser:', error);
    throw new Error('Pendaftaran akun gagal. Silakan coba lagi.', { cause: error });
  }
}

export async function loginPasswordUser(
  identifierInput: string,
  passwordInput: string
): Promise<{ token: string; user: AppUser }> {
  const identifier = sanitizeString(identifierInput, 120).toLowerCase();
  const password = String(passwordInput || '');

  if (!identifier || !password) {
    throw new AuthInputError('Email/username dan kata sandi wajib diisi.', 400);
  }

  try {
    const [found] = await db
      .select()
      .from(users)
      .where(ilike(users.email, identifier));

    if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
      throw new AuthInputError('Email/username atau kata sandi salah.', 401);
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await db.insert(userSessions).values({
      tokenHash,
      uid: found.uid,
      expiresAt,
    });

    return {
      token: rawToken,
      user: {
        uid: found.uid,
        email: found.email,
        displayName: found.displayName || found.email,
        provider: 'password',
      },
    };
  } catch (error) {
    if (error instanceof AuthInputError) throw error;
    console.error('Database query failed in loginPasswordUser:', error);
    throw new Error('Proses masuk gagal. Silakan coba lagi.', { cause: error });
  }
}

export async function verifyLocalSessionToken(token: string): Promise<AppUser | null> {
  try {
    const tokenHash = hashSessionToken(token);
    const rows = await db
      .select({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        expiresAt: userSessions.expiresAt,
      })
      .from(userSessions)
      .innerJoin(users, eq(userSessions.uid, users.uid))
      .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, new Date())));

    const row = rows[0];
    if (!row) return null;

    return {
      uid: row.uid,
      email: row.email,
      displayName: row.displayName || row.email,
      provider: 'password',
    };
  } catch (error) {
    console.error('Database query failed in verifyLocalSessionToken:', error);
    throw new Error('Verifikasi sesi gagal.', { cause: error });
  }
}

export async function revokeLocalSessionToken(token: string): Promise<void> {
  try {
    const tokenHash = hashSessionToken(token);
    await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error('Database query failed in revokeLocalSessionToken:', error);
  }
}
