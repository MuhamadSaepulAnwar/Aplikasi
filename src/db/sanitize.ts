import type {
  CashDivision,
  DesignPlacement,
  Division,
  ExpenseGroup,
  GarmentStyle,
  HppComponent,
  HppSourceType,
  MaterialCategory,
  OrderItem,
  PayScheme,
  PaymentMethod,
  PaymentStatus,
  PayrollType,
  ProductionStatus,
  ReferenceType,
  ShirtPola,
  ShirtProductionSpec,
  ShirtSizeRow,
  TransactionType,
} from '../types.ts';

const utf8Encoder = new TextEncoder();

export function sanitizeString(val: unknown, maxLen: number): string {
  let out = String(val ?? '').trim();
  if (maxLen <= 0 || out.length === 0) return '';
  if (out.length > maxLen) {
    out = out.slice(0, maxLen);
  }
  if (utf8Encoder.encode(out).length > maxLen) {
    while (out.length > 0 && utf8Encoder.encode(out).length > maxLen) {
      out = out.slice(0, -1);
    }
  }
  return out;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function sanitizeDateISO(val: unknown, allowEmpty = false): string {
  const str = String(val ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return allowEmpty ? '' : todayISO();
}

export function sanitizeDivision(val: unknown, fallback: Division = 'sablon'): Division {
  if (val === 'percetakan' || val === 'sablon') return val;
  return fallback;
}

export function sanitizeCashDivision(val: unknown, fallback: CashDivision = 'umum'): CashDivision {
  if (val === 'percetakan' || val === 'sablon' || val === 'umum') return val;
  return fallback;
}

export function sanitizePaymentMethod(val: unknown): PaymentMethod {
  if (val === 'tunai' || val === 'qris' || val === 'transfer') return val;
  return 'transfer';
}

export function sanitizeProductionStatus(val: unknown): ProductionStatus {
  if (val === 'antrean' || val === 'proses' || val === 'selesai' || val === 'diambil') return val;
  return 'antrean';
}

export function sanitizeTransactionType(val: unknown): TransactionType {
  return val === 'pemasukan' ? 'pemasukan' : 'pengeluaran';
}

export function sanitizeExpenseGroup(val: unknown, txType: TransactionType): ExpenseGroup {
  if (txType === 'pemasukan') return 'penjualan';
  if (val === 'bahan_baku' || val === 'gaji_karyawan' || val === 'biaya_lain_lain') return val;
  return 'biaya_lain_lain';
}

export function sanitizeReferenceType(val: unknown): ReferenceType {
  if (
    val === 'manual' ||
    val === 'order' ||
    val === 'material' ||
    val === 'payroll' ||
    val === 'hpp'
  ) {
    return val;
  }
  return 'manual';
}

export function sanitizeHppSourceType(val: unknown): HppSourceType {
  return val === 'order' ? 'order' : 'manual';
}

export function sanitizeMaterialCategory(val: unknown): MaterialCategory {
  if (
    val === 'tinta' ||
    val === 'kaos_kain' ||
    val === 'kertas_media' ||
    val === 'kimia_sablon' ||
    val === 'finishing' ||
    val === 'lainnya'
  ) {
    return val;
  }
  return 'lainnya';
}

export function sanitizePayScheme(val: unknown): PayScheme {
  if (val === 'harian' || val === 'borongan' || val === 'campuran') return val;
  return 'harian';
}

export function sanitizePayrollType(val: unknown): PayrollType {
  return val === 'borongan' ? 'borongan' : 'harian';
}

export function sanitizeHppComponents(list: unknown): HppComponent[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).map((c) => {
    const obj = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
    return {
      label: sanitizeString(obj.label, 80) || 'Komponen',
      amount: Math.max(0, Math.min(1_000_000_000, Math.round(Number(obj.amount) || 0))),
      mode: obj.mode === 'fixed' ? 'fixed' : 'per_unit',
    };
  });
}

export function computeOrderTotals(
  items: unknown,
  discount: unknown,
  paidAmount: unknown
): {
  cleanItems: OrderItem[];
  safeDiscount: number;
  totalAmount: number;
  totalHpp: number;
  safePaid: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
} {
  const rawList = Array.isArray(items) && items.length > 0
    ? items
    : [{ productId: '', name: 'Item', notes: '', qty: 1, unit: 'pcs', price: 0, hppUnit: 0, subtotal: 0 }];

  const cleanItems: OrderItem[] = rawList.slice(0, 30).map((it) => {
    const obj = (it && typeof it === 'object' ? it : {}) as Record<string, unknown>;
    const qty = Math.max(1, Math.min(1_000_000, Math.round(Number(obj.qty) || 1)));
    const price = Math.max(0, Math.min(1_000_000_000, Math.round(Number(obj.price) || 0)));
    const hppUnit = Math.max(0, Math.min(1_000_000_000, Math.round(Number(obj.hppUnit) || 0)));
    return {
      productId: sanitizeString(obj.productId, 128),
      name: sanitizeString(obj.name, 200) || 'Item',
      notes: sanitizeString(obj.notes, 300),
      qty,
      unit: sanitizeString(obj.unit, 30) || 'pcs',
      price,
      hppUnit,
      subtotal: Math.max(0, Math.min(10_000_000_000, Math.round(qty * price))),
    };
  });

  const gross = cleanItems.reduce((sum, it) => sum + it.subtotal, 0);
  const totalHpp = Math.max(
    0,
    Math.min(10_000_000_000, cleanItems.reduce((sum, it) => sum + Math.round(it.qty * it.hppUnit), 0))
  );
  const safeDiscount = Math.max(
    0,
    Math.min(1_000_000_000, Math.min(gross, Math.round(Number(discount) || 0)))
  );
  const totalAmount = Math.max(0, Math.min(10_000_000_000, gross - safeDiscount));
  const safePaid = Math.max(0, Math.min(totalAmount, Math.round(Number(paidAmount) || 0)));
  const remainingAmount = Math.max(0, totalAmount - safePaid);
  const paymentStatus: PaymentStatus =
    safePaid <= 0 ? 'belum_bayar' : remainingAmount === 0 ? 'lunas' : 'dp';

  return { cleanItems, safeDiscount, totalAmount, totalHpp, safePaid, remainingAmount, paymentStatus };
}

const SHIRT_SIZE_LABELS = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'] as const;
const SHIRT_POLA_OPTIONS: ShirtPola[] = ['T-SHIRT', 'RAGLAN', '3/4', 'B', 'C'];
const GARMENT_STYLES: GarmentStyle[] = ['pendek', 'panjang', 'raglan', 'oversize', 'hoodie', 'polo'];
const DEFAULT_FRONT_PLACEMENT: DesignPlacement = { x: 50, y: 42, scale: 38 };
const DEFAULT_BACK_PLACEMENT: DesignPlacement = { x: 50, y: 40, scale: 40 };

function sanitizePlacement(
  p: unknown,
  fallback: DesignPlacement
): DesignPlacement {
  if (!p || typeof p !== 'object') return { ...fallback };
  const obj = p as Record<string, unknown>;
  const x = Number.isFinite(Number(obj.x))
    ? Math.max(5, Math.min(95, Math.round(Number(obj.x))))
    : fallback.x;
  const y = Number.isFinite(Number(obj.y))
    ? Math.max(5, Math.min(95, Math.round(Number(obj.y))))
    : fallback.y;
  const scale = Number.isFinite(Number(obj.scale))
    ? Math.max(10, Math.min(100, Math.round(Number(obj.scale))))
    : fallback.scale;
  return { x, y, scale };
}

export function sanitizeShirtSpec(spec?: unknown): ShirtProductionSpec | null {
  if (!spec || typeof spec !== 'object') return null;
  const raw = spec as Partial<ShirtProductionSpec>;
  const validPola: ShirtPola = SHIRT_POLA_OPTIONS.includes(raw.pola as ShirtPola)
    ? (raw.pola as ShirtPola)
    : 'T-SHIRT';
  const validGarment: GarmentStyle = GARMENT_STYLES.includes(raw.garmentStyle as GarmentStyle)
    ? (raw.garmentStyle as GarmentStyle)
    : 'pendek';
  const validHex = /^#[0-9a-fA-F]{6}$/.test(String(raw.shirtColorHex || ''))
    ? String(raw.shirtColorHex)
    : '#94A3B8';
  const validSleeveHex = /^#[0-9a-fA-F]{6}$/.test(String(raw.sleeveColorHex || ''))
    ? String(raw.sleeveColorHex)
    : '#1E293B';
  const validMode =
    raw.mockupDisplayMode === 'uploaded_mockup' ? 'uploaded_mockup' : 'template_overlay';

  const cleanSwatches = Array.isArray(raw.swatchColors)
    ? raw.swatchColors
        .slice(0, 20)
        .map((c) => (/^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? String(c) : '#FFFFFF'))
    : [];

  const rowMap = new Map<string, ShirtSizeRow>();
  if (Array.isArray(raw.sizeMatrix)) {
    for (const row of raw.sizeMatrix) {
      if (!row || typeof row !== 'object') continue;
      const r = row as unknown as Record<string, unknown>;
      const key = sanitizeString(r.size, 10).toUpperCase();
      if (!key) continue;
      rowMap.set(key, {
        size: key,
        pendek: Math.max(0, Math.min(100000, Math.round(Number(r.pendek) || 0))),
        panjang: Math.max(0, Math.min(100000, Math.round(Number(r.panjang) || 0))),
        tigaPerempat: Math.max(0, Math.min(100000, Math.round(Number(r.tigaPerempat) || 0))),
        oversize: Math.max(0, Math.min(100000, Math.round(Number(r.oversize) || 0))),
      });
    }
  }

  const cleanMatrix: ShirtSizeRow[] = SHIRT_SIZE_LABELS.map(
    (lbl) =>
      rowMap.get(lbl) || {
        size: lbl,
        pendek: 0,
        panjang: 0,
        tigaPerempat: 0,
        oversize: 0,
      }
  );

  return {
    enabled: Boolean(raw.enabled),
    orderTitle: sanitizeString(raw.orderTitle, 100),
    material: sanitizeString(raw.material, 80),
    shirtColor: sanitizeString(raw.shirtColor, 80),
    shirtColorHex: validHex,
    sleeveColorHex: validSleeveHex,
    garmentStyle: validGarment,
    inkType: sanitizeString(raw.inkType, 80),
    pola: validPola,
    frontDesignSize: sanitizeString(raw.frontDesignSize, 60),
    backDesignSize: sanitizeString(raw.backDesignSize, 60),
    frontPlacement: sanitizePlacement(raw.frontPlacement, DEFAULT_FRONT_PLACEMENT),
    backPlacement: sanitizePlacement(raw.backPlacement, DEFAULT_BACK_PLACEMENT),
    mockupDisplayMode: validMode,
    frontMockupDataUrl: String(raw.frontMockupDataUrl || '').slice(0, 329000),
    backMockupDataUrl: String(raw.backMockupDataUrl || '').slice(0, 329000),
    swatchColors: cleanSwatches.length > 0 ? cleanSwatches : ['#FFFFFF', '#0284C7'],
    sizeMatrix: cleanMatrix,
    sablonNotes: sanitizeString(raw.sablonNotes, 600),
    sewingNotes: sanitizeString(raw.sewingNotes, 300),
    finishingNotes: sanitizeString(raw.finishingNotes, 300),
  };
}

export function applyHppUnitToOrderItems(items: OrderItem[], hppUnit: number): OrderItem[] {
  const safeHppUnit = Math.max(0, Math.round(Number(hppUnit) || 0));
  return (items || []).map((it) => ({
    ...it,
    hppUnit: safeHppUnit,
  }));
}
