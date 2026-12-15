import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  AuthInputError,
  loginPasswordUser,
  registerPasswordUser,
  revokeLocalSessionToken,
} from './src/db/users.ts';
import {
  HttpNotFoundError,
  HttpValidationError,
  adjustMaterialStockRepo,
  createOrderRepo,
  deleteEmployeeRepo,
  deleteHppRecordRepo,
  deleteMaterialRepo,
  deleteOrderRepo,
  deletePayrollLogRepo,
  deleteProductRepo,
  deleteTransactionRepo,
  getWorkspaceData,
  importMaterialsFromReceiptRepo,
  markPayrollPaidAndLogCashRepo,
  recordOrderPaymentRepo,
  resetWorkspaceRepo,
  saveEmployeeRepo,
  saveHppRecordRepo,
  saveMaterialRepo,
  savePayrollLogRepo,
  saveProductRepo,
  saveTransactionRepo,
  seedSampleBusinessDataRepo,
  updateOrderProductionStatusRepo,
  updateOrderRepo,
  upsertShopProfile,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(__dirname, 'dist');
const distIndex = path.join(distDir, 'index.html');
const isProd =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start' ||
  (process.env.npm_lifecycle_event !== 'dev' && fs.existsSync(distIndex));

function handleApiError(res: Response, err: unknown, fallbackMessage: string) {
  if (err instanceof HttpValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof HttpNotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  console.error(fallbackMessage, err);
  const message = err instanceof Error && err.message ? err.message : fallbackMessage;
  res.status(500).json({ error: message });
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi di server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_CATEGORIES = new Set([
  'tinta',
  'kaos_kain',
  'kertas_media',
  'kimia_sablon',
  'finishing',
  'lainnya',
]);

const VALID_DIVISIONS = new Set(['percetakan', 'sablon']);

interface ExistingMaterialHint {
  id: string;
  name: string;
  unit: string;
  division: string;
  category: string;
}

const authAttemptsByIp = new Map<string, number[]>();

function isAuthRateLimited(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const recent = (authAttemptsByIp.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    authAttemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  authAttemptsByIp.set(ip, recent);
  return false;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '15mb' }));

  app.get(['/api/health', '/healthz'], (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // --- Authentication API (Email/Username + Password & Session Revocation) ---

  app.post('/api/auth/register', async (req, res) => {
    if (isAuthRateLimited(req)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit.' });
      return;
    }
    try {
      const { name, email, password } = req.body || {};
      const session = await registerPasswordUser(
        String(name || ''),
        String(email || ''),
        String(password || '')
      );
      res.status(201).json(session);
    } catch (err) {
      if (err instanceof AuthInputError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      handleApiError(res, err, 'Gagal mendaftarkan akun baru.');
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    if (isAuthRateLimited(req)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit.' });
      return;
    }
    try {
      const { email, password } = req.body || {};
      const session = await loginPasswordUser(String(email || ''), String(password || ''));
      res.json(session);
    } catch (err) {
      if (err instanceof AuthInputError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      handleApiError(res, err, 'Gagal masuk ke akun.');
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token.startsWith('ck_')) {
        await revokeLocalSessionToken(token);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({
      uid: req.user!.uid,
      email: req.user!.email || null,
      displayName: req.user!.name || null,
    });
  });

  // --- Authenticated Workspace API (Cloud SQL PostgreSQL) ---

  app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const displayName = typeof req.user?.name === 'string' ? req.user.name : undefined;
      const workspace = await getWorkspaceData(uid, displayName);
      res.json(workspace);
    } catch (err) {
      handleApiError(res, err, 'Gagal memuat data toko dari server.');
    }
  });

  app.put('/api/shop-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await upsertShopProfile(req.user!.uid, req.body || {});
      res.json(saved);
    } catch (err) {
      handleApiError(res, err, 'Gagal menyimpan identitas toko.');
    }
  });

  app.post('/api/products', requireAuth, async (req: AuthRequest, res) => {
    try {
      const created = await saveProductRepo(req.user!.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, 'Gagal menambahkan produk.');
    }
  });

  app.put('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await saveProductRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui produk.');
    }
  });

  app.delete('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteProductRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus produk.');
    }
  });

  app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { data, autoLogCash, hppOptions } = req.body || {};
      if (!data || typeof data !== 'object') {
        throw new HttpValidationError('Payload order tidak valid.');
      }
      const result = await createOrderRepo(
        req.user!.uid,
        data,
        Boolean(autoLogCash),
        hppOptions
      );
      res.status(201).json(result);
    } catch (err) {
      handleApiError(res, err, 'Gagal membuat order baru.');
    }
  });

  app.put('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { data, hppOptions } = req.body || {};
      if (!data || typeof data !== 'object') {
        throw new HttpValidationError('Payload perubahan order tidak valid.');
      }
      const updated = await updateOrderRepo(
        req.user!.uid,
        String(req.params.id),
        data,
        hppOptions
      );
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal menyimpan perubahan order.');
    }
  });

  app.post('/api/orders/:id/payment', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { addedPayment, method, paymentDate, autoLogCash } = req.body || {};
      const result = await recordOrderPaymentRepo(
        req.user!.uid,
        String(req.params.id),
        Number(addedPayment) || 0,
        method,
        paymentDate,
        Boolean(autoLogCash)
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, 'Gagal mencatat pembayaran order.');
    }
  });

  app.patch('/api/orders/:id/production-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { status } = req.body || {};
      const updated = await updateOrderProductionStatusRepo(
        req.user!.uid,
        String(req.params.id),
        status
      );
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui status produksi.');
    }
  });

  app.delete('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteOrderRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus order.');
    }
  });

  app.post('/api/hpp-records', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = await saveHppRecordRepo(req.user!.uid, req.body || {});
      res.status(201).json({ id });
    } catch (err) {
      handleApiError(res, err, 'Gagal menyimpan catatan HPP.');
    }
  });

  app.put('/api/hpp-records/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = await saveHppRecordRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json({ id });
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui catatan HPP.');
    }
  });

  app.delete('/api/hpp-records/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteHppRecordRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus catatan HPP.');
    }
  });

  app.post('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const created = await saveTransactionRepo(req.user!.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, 'Gagal mencatat transaksi kas.');
    }
  });

  app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await saveTransactionRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui transaksi kas.');
    }
  });

  app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteTransactionRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus transaksi kas.');
    }
  });

  app.post('/api/materials', requireAuth, async (req: AuthRequest, res) => {
    try {
      const created = await saveMaterialRepo(req.user!.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, 'Gagal menambahkan bahan baku.');
    }
  });

  app.put('/api/materials/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await saveMaterialRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui data bahan baku.');
    }
  });

  app.post('/api/materials/:id/adjust-stock', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { delta, unitBuyPrice, logExpense, paymentMethod, date } = req.body || {};
      const result = await adjustMaterialStockRepo(
        req.user!.uid,
        String(req.params.id),
        Number(delta) || 0,
        Number(unitBuyPrice) || 0,
        Boolean(logExpense),
        paymentMethod,
        date
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui stok bahan.');
    }
  });

  app.post('/api/materials/import-receipt', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await importMaterialsFromReceiptRepo(req.user!.uid, req.body || {});
      res.json(result);
    } catch (err) {
      handleApiError(res, err, 'Gagal mengimpor stok dari nota.');
    }
  });

  app.delete('/api/materials/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteMaterialRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus bahan baku.');
    }
  });

  app.post('/api/employees', requireAuth, async (req: AuthRequest, res) => {
    try {
      const created = await saveEmployeeRepo(req.user!.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, 'Gagal menambahkan karyawan.');
    }
  });

  app.put('/api/employees/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await saveEmployeeRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui data karyawan.');
    }
  });

  app.delete('/api/employees/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteEmployeeRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus data karyawan.');
    }
  });

  app.post('/api/payroll-logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const created = await savePayrollLogRepo(req.user!.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, 'Gagal mencatat upah kerja.');
    }
  });

  app.put('/api/payroll-logs/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await savePayrollLogRepo(req.user!.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, 'Gagal memperbarui catatan kerja.');
    }
  });

  app.delete('/api/payroll-logs/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deletePayrollLogRepo(req.user!.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal menghapus catatan kerja.');
    }
  });

  app.post('/api/payroll-logs/pay', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { logIds, employeeName, paymentMethod, paidDate, logToCash, kasbonDeduction } =
        req.body || {};
      const result = await markPayrollPaidAndLogCashRepo(
        req.user!.uid,
        Array.isArray(logIds) ? logIds : [],
        String(employeeName || ''),
        paymentMethod,
        paidDate,
        Boolean(logToCash),
        Number(kasbonDeduction) || 0
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, 'Gagal memproses pembayaran gaji.');
    }
  });

  app.post('/api/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      await seedSampleBusinessDataRepo(req.user!.uid);
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal memuat data contoh.');
    }
  });

  app.post('/api/workspace/reset', requireAuth, async (req: AuthRequest, res) => {
    try {
      await resetWorkspaceRepo(req.user!.uid);
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, 'Gagal mengosongkan data workspace.');
    }
  });

  // API: Scan supplier receipt photo or online order screenshot -> structured raw materials list
  app.post('/api/scan-stock-receipt', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { imageBase64, mimeType, existingMaterials } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        existingMaterials?: ExistingMaterialHint[];
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Gambar nota atau screenshot tidak ditemukan.' });
        return;
      }

      const safeMime =
        mimeType && /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(mimeType)
          ? mimeType
          : 'image/jpeg';

      // Strip data URL prefix if accidentally included
      const pureBase64 = imageBase64.includes(',')
        ? imageBase64.slice(imageBase64.indexOf(',') + 1)
        : imageBase64;

      const ai = getGeminiClient();

      const existingListText =
        Array.isArray(existingMaterials) && existingMaterials.length > 0
          ? existingMaterials
              .slice(0, 80)
              .map(
                (m) =>
                  `- id="${m.id}" | nama="${m.name}" | satuan="${m.unit}" | divisi="${m.division}" | kategori="${m.category}"`
              )
              .join('\n')
          : '(Belum ada daftar bahan baku tersimpan)';

      const promptText = `Anda adalah asisten administrasi gudang & keuangan untuk bisnis Percetakan Digital dan Sablon di Indonesia.
Tugas Anda: Baca gambar yang diberikan (bisa berupa foto nota/invoice kertas dari supplier, struk toko bahan, atau screenshot pesanan pembelian online seperti Shopee, Tokopedia, TikTok Shop, Lazada, Bukalapak, WhatsApp).

Ekstrak seluruh item barang / bahan baku yang dibeli untuk dimasukkan ke daftar Stok Bahan Baku.

Aturan penting:
1. Jangan masukkan ongkos kirim, biaya layanan, biaya penanganan, asuransi pengiriman, kode voucher, atau diskon sebagai item barang. Fokus hanya pada item produk/bahan baku yang dibeli.
2. Untuk setiap item:
   - "name": Nama bahan yang jelas dan ringkas (sertakan varian/warna/ukuran jika tertulis, misal "Kaos Polos Combed 30s Hitam L" atau "Tinta Plastisol Putih 1kg").
   - "qty": Jumlah barang yang dibeli (angka positif, misal 12, 2, 50). Jika tertulis "x2" atau "2 pcs", isi 2.
   - "unit": Satuan yang paling sesuai (misal "pcs", "lusin", "kg", "liter", "botol", "roll", "lembar", "rim", "pack", "meter"). Jika tidak tertulis, gunakan "pcs".
   - "unitPrice": Harga beli PER SATUAN dalam Rupiah (angka bulat tanpa titik/koma). Jika di nota hanya tertulis harga total baris untuk qty > 1, bagi total baris dengan qty agar mendapat harga satuan.
   - "division": Pilih "sablon" untuk kaos polos, kain, tinta plastisol/rubber/DTF, film PET DTF, powder DTF, obat afdruk, rakel, screen; pilih "percetakan" untuk banner flexi, stiker vinyl/chromo, kertas art paper/HVS/ivory, tinta solvent/sublim/art paper, laminasi, mata ayam.
   - "category": Pilih salah satu dari:
     * "tinta" (tinta cetak, tinta DTF, cat plastisol/rubber, toner)
     * "kaos_kain" (kaos polos, hoodie, totebag, kain)
     * "kertas_media" (kertas, stiker, banner flexi, vinyl, kanvas)
     * "kimia_sablon" (film DTF, powder, obat afdruk, pengencer, remover, lem meja)
     * "finishing" (plastik kemasan, mata ayam, lem banner, laminasi, hangtag)
     * "lainnya" (jika tidak masuk kategori di atas)
   - "matchedMaterialId": Cocokkan dengan Daftar Bahan Tersimpan di bawah ini. Jika item pada gambar JELAS merupakan bahan yang sama dengan salah satu item tersimpan (meski penulisan sedikit berbeda), isi dengan "id"-nya. Jika ini bahan baru atau ragu-ragu, isi string kosong "".
   - "notes": Info tambahan singkat jika ada (varian, catatan ukuran, dll) atau string kosong "".
3. "sourceType": Pilih "pembelian_online" jika gambar adalah screenshot aplikasi e-commerce/marketplace/chat, atau "nota_supplier" jika berupa foto nota/faktur/struk toko fisik.
4. "supplier": Nama toko/supplier/penjual yang terlihat di nota atau screenshot (kosongkan jika tidak terbaca).
5. "purchaseDate": Tanggal pembelian dalam format YYYY-MM-DD jika terlihat di gambar, atau string kosong "" jika tidak terlihat.
6. "invoiceRef": Nomor nota / nomor pesanan / invoice jika terlihat, atau string kosong "".

Daftar Bahan Tersimpan saat ini:
${existingListText}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: pureBase64,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sourceType: {
                type: Type.STRING,
                description: 'nota_supplier atau pembelian_online',
              },
              supplier: {
                type: Type.STRING,
                description: 'Nama toko atau supplier',
              },
              purchaseDate: {
                type: Type.STRING,
                description: 'Tanggal transaksi YYYY-MM-DD atau string kosong',
              },
              invoiceRef: {
                type: Type.STRING,
                description: 'Nomor nota atau nomor pesanan online',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    unitPrice: { type: Type.NUMBER },
                    division: { type: Type.STRING },
                    category: { type: Type.STRING },
                    matchedMaterialId: { type: Type.STRING },
                    notes: { type: Type.STRING },
                  },
                  required: ['name', 'qty', 'unit', 'unitPrice', 'division', 'category'],
                },
              },
            },
            required: ['sourceType', 'supplier', 'purchaseDate', 'invoiceRef', 'items'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Tidak ada data yang terbaca dari gambar. Pastikan tulisan nota terlihat jelas.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        sourceType?: string;
        supplier?: string;
        purchaseDate?: string;
        invoiceRef?: string;
        items?: Array<{
          name?: string;
          qty?: number;
          unit?: string;
          unitPrice?: number;
          division?: string;
          category?: string;
          matchedMaterialId?: string;
          notes?: string;
        }>;
      };

      const validIds = new Set(
        Array.isArray(existingMaterials) ? existingMaterials.map((m) => m.id) : []
      );

      const normalizedItems = (Array.isArray(parsed.items) ? parsed.items : [])
        .map((it) => {
          const name = String(it.name || '').trim().slice(0, 120);
          const qty = Math.max(0.1, Number(it.qty) || 1);
          const unit = String(it.unit || 'pcs').trim().slice(0, 30) || 'pcs';
          const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
          const division = VALID_DIVISIONS.has(String(it.division || ''))
            ? String(it.division)
            : 'sablon';
          const category = VALID_CATEGORIES.has(String(it.category || ''))
            ? String(it.category)
            : 'lainnya';
          const matchedMaterialId =
            it.matchedMaterialId && validIds.has(it.matchedMaterialId)
              ? it.matchedMaterialId
              : '';
          const notes = String(it.notes || '').trim().slice(0, 200);
          return {
            name,
            qty,
            unit,
            unitPrice,
            division,
            category,
            matchedMaterialId,
            notes,
          };
        })
        .filter((it) => it.name.length > 0);

      res.json({
        sourceType:
          parsed.sourceType === 'pembelian_online' ? 'pembelian_online' : 'nota_supplier',
        supplier: String(parsed.supplier || '').trim().slice(0, 120),
        purchaseDate: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.purchaseDate || ''))
          ? String(parsed.purchaseDate)
          : '',
        invoiceRef: String(parsed.invoiceRef || '').trim().slice(0, 60),
        items: normalizedItems,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses gambar nota.';
      console.error('Error in /api/scan-stock-receipt:', err);

      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error:
            'Kunci API Gemini tidak valid atau belum aktif. Silakan periksa panel Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error: 'Batas permintaan pemindaian sementara tercapai. Silakan coba lagi sebentar lagi.',
        });
        return;
      }

      res.status(500).json({ error: msg });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    let buildPromise: Promise<void> | null = null;
    const ensureDistBuilt = async () => {
      if (fs.existsSync(distIndex)) return;
      if (!buildPromise) {
        buildPromise = (async () => {
          const { build } = await import('vite');
          await build();
        })().finally(() => {
          buildPromise = null;
        });
      }
      await buildPromise;
    };

    app.use(async (req, _res, next) => {
      if (!fs.existsSync(distIndex) && req.path !== '/api/health' && req.path !== '/healthz') {
        try {
          await ensureDistBuilt();
        } catch (err) {
          console.error('Fallback Vite build failed:', err);
        }
      }
      next();
    });

    app.use(express.static(distDir));
    app.get('*', async (_req, res) => {
      try {
        await ensureDistBuilt();
      } catch (err) {
        console.error('Fallback Vite build failed:', err);
      }
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(503).send('Build output not ready.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`CetakKas server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (process.env.VERCEL !== '1') {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
