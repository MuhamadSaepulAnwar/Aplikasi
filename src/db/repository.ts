import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  employees,
  hppRecords,
  materials,
  orders,
  payrollLogs,
  products,
  shopProfiles,
  transactions,
} from './schema.ts';
import {
  applyHppUnitToOrderItems,
  computeOrderTotals,
  sanitizeCashDivision,
  sanitizeDateISO,
  sanitizeDivision,
  sanitizeExpenseGroup,
  sanitizeHppComponents,
  sanitizeHppSourceType,
  sanitizeMaterialCategory,
  sanitizePayScheme,
  sanitizePaymentMethod,
  sanitizePayrollType,
  sanitizeProductionStatus,
  sanitizeReferenceType,
  sanitizeShirtSpec,
  sanitizeString,
  sanitizeTransactionType,
  todayISO,
} from './sanitize.ts';
import type {
  CashDivision,
  Division,
  Employee,
  ExpenseGroup,
  HppComponent,
  HppRecord,
  HppSourceType,
  Material,
  MaterialCategory,
  Order,
  OrderItem,
  PayScheme,
  PaymentMethod,
  PaymentStatus,
  PayrollLog,
  PayrollStatus,
  PayrollType,
  Product,
  ProductionStatus,
  ReferenceType,
  ShirtProductionSpec,
  ShopProfile,
  Transaction,
  TransactionType,
} from '../types.ts';

export class HttpNotFoundError extends Error {
  statusCode = 404;
}

export class HttpValidationError extends Error {
  statusCode = 400;
}

const DEFAULT_PROFILE_BASE = {
  shopName: 'CetakKas Studio',
  tagline: 'Percetakan Digital & Sablon Custom',
  address: 'Jl. Industri Kreatif No. 12, Indonesia',
  phone: '0812-0000-0000',
  ownerName: 'Pemilik Usaha',
  bankInfo: 'BCA 1234567890 a.n. CetakKas Studio',
  invoiceFooter:
    'Terima kasih atas pesanan Anda. Barang yang sudah dicetak tidak dapat dibatalkan.',
  logoDataUrl: '',
  accentColor: '#0EA5E9',
  invoicePrefix: 'INV',
};

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function wrapDbError(action: string, error: unknown): never {
  if (error instanceof HttpNotFoundError || error instanceof HttpValidationError) {
    throw error;
  }
  console.error(`Database error in ${action}:`, error);
  throw new Error('Operasi database gagal. Silakan coba lagi.', { cause: error });
}

function mapProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    division: row.division as Division,
    unit: row.unit,
    sellPrice: Number(row.sellPrice) || 0,
    hppUnit: Number(row.hppUnit) || 0,
    hppComponents: row.hppComponents || [],
    notes: row.notes,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapOrder(row: typeof orders.$inferSelect): Order {
  return {
    id: row.id,
    ownerId: row.ownerId,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    division: row.division as Division,
    orderDate: row.orderDate,
    deadlineDate: row.deadlineDate,
    items: row.items || [],
    discount: Number(row.discount) || 0,
    totalAmount: Number(row.totalAmount) || 0,
    totalHpp: Number(row.totalHpp) || 0,
    paidAmount: Number(row.paidAmount) || 0,
    remainingAmount: Number(row.remainingAmount) || 0,
    paymentStatus: row.paymentStatus as PaymentStatus,
    productionStatus: row.productionStatus as ProductionStatus,
    paymentMethod: row.paymentMethod as PaymentMethod,
    notes: row.notes,
    shirtSpec: row.shirtSpec ?? undefined,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapTransaction(row: typeof transactions.$inferSelect): Transaction {
  return {
    id: row.id,
    ownerId: row.ownerId,
    type: row.type as TransactionType,
    division: row.division as CashDivision,
    expenseGroup: row.expenseGroup as ExpenseGroup,
    category: row.category,
    description: row.description,
    amount: Number(row.amount) || 0,
    paymentMethod: row.paymentMethod as PaymentMethod,
    date: row.date,
    referenceType: row.referenceType as ReferenceType,
    referenceId: row.referenceId,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapMaterial(row: typeof materials.$inferSelect): Material {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    category: row.category as MaterialCategory,
    division: row.division as Division,
    stock: Number(row.stock) || 0,
    minStock: Number(row.minStock) || 0,
    unit: row.unit,
    lastBuyPrice: Number(row.lastBuyPrice) || 0,
    supplier: row.supplier,
    notes: row.notes,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapEmployee(row: typeof employees.$inferSelect): Employee {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    role: row.role,
    phone: row.phone,
    payScheme: row.payScheme as PayScheme,
    defaultRate: Number(row.defaultRate) || 0,
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapPayrollLog(row: typeof payrollLogs.$inferSelect): PayrollLog {
  return {
    id: row.id,
    ownerId: row.ownerId,
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    employeeRole: row.employeeRole,
    workDate: row.workDate,
    payType: row.payType as PayrollType,
    jobDescription: row.jobDescription,
    quantity: Number(row.quantity) || 1,
    unitLabel: row.unitLabel,
    rate: Number(row.rate) || 0,
    bonus: Number(row.bonus) || 0,
    deduction: Number(row.deduction) || 0,
    netAmount: Number(row.netAmount) || 0,
    status: row.status as PayrollStatus,
    paidDate: row.paidDate,
    notes: row.notes,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function mapHppRecord(row: typeof hppRecords.$inferSelect): HppRecord {
  return {
    id: row.id,
    ownerId: row.ownerId,
    sourceType: row.sourceType as HppSourceType,
    orderId: row.orderId,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    division: row.division as Division,
    recordDate: row.recordDate,
    itemName: row.itemName,
    qty: Number(row.qty) || 1,
    unit: row.unit,
    sellPriceTotal: Number(row.sellPriceTotal) || 0,
    hppUnit: Number(row.hppUnit) || 0,
    hppTotal: Number(row.hppTotal) || 0,
    boronganCost: Number(row.boronganCost) || 0,
    otherCost: Number(row.otherCost) || 0,
    grossProfit: Number(row.grossProfit) || 0,
    netProfit: Number(row.netProfit) || 0,
    hppComponents: row.hppComponents || [],
    syncToCash: Boolean(row.syncToCash),
    notes: row.notes,
    createdAt: row.createdAt ?? undefined,
    updatedAt: row.updatedAt ?? undefined,
  };
}

function buildSanitizedHppFields(data: {
  sourceType: HppSourceType;
  orderId: string;
  invoiceNumber: string;
  customerName: string;
  division: Division;
  recordDate: string;
  itemName: string;
  qty: number;
  unit: string;
  sellPriceTotal: number;
  hppUnit: number;
  hppTotal: number;
  boronganCost: number;
  otherCost: number;
  hppComponents: HppComponent[];
  syncToCash: boolean;
  notes: string;
}) {
  const qty = Math.max(1, Math.min(1_000_000, Math.round(Number(data.qty) || 1)));
  const sellPriceTotal = Math.max(0, Math.min(10_000_000_000, Math.round(Number(data.sellPriceTotal) || 0)));
  const hppTotal = Math.max(0, Math.min(10_000_000_000, Math.round(Number(data.hppTotal) || 0)));
  const hppUnit = Math.max(
    0,
    Math.min(1_000_000_000, Math.round(Number(data.hppUnit) || Math.round(hppTotal / qty)))
  );
  const boronganCost = Math.max(0, Math.min(10_000_000_000, Math.round(Number(data.boronganCost) || 0)));
  const otherCost = Math.max(0, Math.min(10_000_000_000, Math.round(Number(data.otherCost) || 0)));
  const grossProfit = Math.max(-10_000_000_000, Math.min(10_000_000_000, sellPriceTotal - hppTotal));
  const netProfit = Math.max(
    -10_000_000_000,
    Math.min(10_000_000_000, grossProfit - boronganCost - otherCost)
  );
  const cleanComponents = sanitizeHppComponents(data.hppComponents);
  const validDate = sanitizeDateISO(data.recordDate);

  return {
    sourceType: sanitizeHppSourceType(data.sourceType),
    orderId: data.sourceType === 'manual' ? '' : sanitizeString(data.orderId, 128),
    invoiceNumber: sanitizeString(data.invoiceNumber, 40),
    customerName: sanitizeString(data.customerName, 120),
    division: sanitizeDivision(data.division),
    recordDate: validDate,
    itemName: sanitizeString(data.itemName, 160) || 'Produksi Custom',
    qty,
    unit: sanitizeString(data.unit, 30) || 'pcs',
    sellPriceTotal,
    hppUnit,
    hppTotal,
    boronganCost,
    otherCost,
    grossProfit,
    netProfit,
    hppComponents: cleanComponents,
    syncToCash: Boolean(data.syncToCash),
    notes: sanitizeString(data.notes, 400),
  };
}

async function syncHppCashTransactionsTx(
  tx: DbTx,
  uid: string,
  hppId: string,
  params: {
    syncToCash: boolean;
    division: Division;
    date: string;
    label: string;
    hppTotal: number;
    boronganCost: number;
    otherCost: number;
    paymentMethod?: PaymentMethod;
  }
) {
  const validDate = sanitizeDateISO(params.date);
  const labelClean = sanitizeString(params.label, 140) || 'Produksi';

  const linked = await tx
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.ownerId, uid),
        eq(transactions.referenceType, 'hpp'),
        eq(transactions.referenceId, hppId)
      )
    );

  const slots: Array<{
    group: ExpenseGroup;
    amount: number;
    category: string;
    description: string;
  }> = [
    {
      group: 'bahan_baku',
      amount: Math.max(0, Math.min(10_000_000_000, Math.round(Number(params.hppTotal) || 0))),
      category: params.division === 'sablon' ? 'Modal HPP Sablon' : 'Modal HPP Percetakan',
      description: sanitizeString(`Modal HPP: ${labelClean}`, 250),
    },
    {
      group: 'gaji_karyawan',
      amount: Math.max(0, Math.min(10_000_000_000, Math.round(Number(params.boronganCost) || 0))),
      category: 'Gaji Borongan Produksi',
      description: sanitizeString(`Gaji Borongan: ${labelClean}`, 250),
    },
    {
      group: 'biaya_lain_lain',
      amount: Math.max(0, Math.min(10_000_000_000, Math.round(Number(params.otherCost) || 0))),
      category: 'Biaya Lain-Lain Produksi',
      description: sanitizeString(`Biaya Lain-Lain: ${labelClean}`, 250),
    },
  ];

  const matchedIds = new Set<string>();
  const now = new Date();

  for (const slot of slots) {
    const existingForSlot = linked.filter((t) => t.expenseGroup === slot.group);
    existingForSlot.forEach((t) => matchedIds.add(t.id));

    if (params.syncToCash && slot.amount > 0) {
      const primary = existingForSlot[0];
      if (primary) {
        const safeMethod = sanitizePaymentMethod(
          primary.paymentMethod || params.paymentMethod || 'tunai'
        );
        await tx
          .update(transactions)
          .set({
            type: 'pengeluaran',
            division: params.division,
            expenseGroup: slot.group,
            category: slot.category,
            description: slot.description,
            amount: slot.amount,
            paymentMethod: safeMethod,
            date: validDate,
            updatedAt: now,
          })
          .where(and(eq(transactions.id, primary.id), eq(transactions.ownerId, uid)));

        const extras = existingForSlot.slice(1).map((e) => e.id);
        if (extras.length > 0) {
          await tx
            .delete(transactions)
            .where(and(eq(transactions.ownerId, uid), inArray(transactions.id, extras)));
        }
      } else {
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: params.division,
          expenseGroup: slot.group,
          category: slot.category,
          description: slot.description,
          amount: slot.amount,
          paymentMethod: params.paymentMethod || 'tunai',
          date: validDate,
          referenceType: 'hpp',
          referenceId: hppId,
          createdAt: now,
          updatedAt: now,
        });
      }
    } else if (existingForSlot.length > 0) {
      await tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.ownerId, uid),
            inArray(
              transactions.id,
              existingForSlot.map((e) => e.id)
            )
          )
        );
    }
  }

  const orphanIds = linked.filter((t) => !matchedIds.has(t.id)).map((t) => t.id);
  if (orphanIds.length > 0) {
    await tx
      .delete(transactions)
      .where(and(eq(transactions.ownerId, uid), inArray(transactions.id, orphanIds)));
  }
}

export async function getWorkspaceData(uid: string, displayName?: string) {
  try {
    let [profile] = await db
      .select()
      .from(shopProfiles)
      .where(eq(shopProfiles.ownerId, uid));

    if (!profile) {
      const inserted = await db
        .insert(shopProfiles)
        .values({
          ownerId: uid,
          ...DEFAULT_PROFILE_BASE,
          ownerName: sanitizeString(displayName || DEFAULT_PROFILE_BASE.ownerName, 100),
        })
        .onConflictDoNothing({ target: shopProfiles.ownerId })
        .returning();

      if (inserted[0]) {
        profile = inserted[0];
      } else {
        const [fetched] = await db
          .select()
          .from(shopProfiles)
          .where(eq(shopProfiles.ownerId, uid));
        profile = fetched;
      }
    }

    const [
      productRows,
      orderRows,
      txRows,
      materialRows,
      employeeRows,
      payrollRows,
      hppRows,
    ] = await Promise.all([
      db.select().from(products).where(eq(products.ownerId, uid)).orderBy(asc(products.name)),
      db
        .select()
        .from(orders)
        .where(eq(orders.ownerId, uid))
        .orderBy(desc(orders.orderDate), desc(orders.invoiceNumber)),
      db
        .select()
        .from(transactions)
        .where(eq(transactions.ownerId, uid))
        .orderBy(desc(transactions.date), desc(transactions.createdAt)),
      db.select().from(materials).where(eq(materials.ownerId, uid)).orderBy(asc(materials.name)),
      db.select().from(employees).where(eq(employees.ownerId, uid)).orderBy(asc(employees.name)),
      db
        .select()
        .from(payrollLogs)
        .where(eq(payrollLogs.ownerId, uid))
        .orderBy(desc(payrollLogs.workDate), desc(payrollLogs.createdAt)),
      db
        .select()
        .from(hppRecords)
        .where(eq(hppRecords.ownerId, uid))
        .orderBy(desc(hppRecords.recordDate), desc(hppRecords.invoiceNumber)),
    ]);

    const mappedProfile: ShopProfile = profile
      ? {
          ownerId: profile.ownerId,
          shopName: profile.shopName,
          tagline: profile.tagline,
          address: profile.address,
          phone: profile.phone,
          ownerName: profile.ownerName,
          bankInfo: profile.bankInfo,
          invoiceFooter: profile.invoiceFooter,
          logoDataUrl: profile.logoDataUrl,
          accentColor: profile.accentColor,
          invoicePrefix: profile.invoicePrefix,
          createdAt: profile.createdAt ?? undefined,
          updatedAt: profile.updatedAt ?? undefined,
        }
      : { ownerId: uid, ...DEFAULT_PROFILE_BASE };

    return {
      shopProfile: mappedProfile,
      products: productRows.map(mapProduct),
      orders: orderRows.map(mapOrder),
      transactions: txRows.map(mapTransaction),
      materials: materialRows.map(mapMaterial),
      employees: employeeRows.map(mapEmployee),
      payrollLogs: payrollRows.map(mapPayrollLog),
      hppRecords: hppRows.map(mapHppRecord),
    };
  } catch (error) {
    wrapDbError('getWorkspaceData', error);
  }
}

export async function upsertShopProfile(
  uid: string,
  updates: Partial<Omit<ShopProfile, 'ownerId' | 'createdAt' | 'updatedAt'>>
) {
  try {
    const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(String(updates.accentColor || ''))
      ? String(updates.accentColor)
      : '#0EA5E9';
    const values = {
      ownerId: uid,
      shopName: sanitizeString(updates.shopName, 100) || 'Toko Percetakan',
      tagline: sanitizeString(updates.tagline, 140),
      address: sanitizeString(updates.address, 300),
      phone: sanitizeString(updates.phone, 40),
      ownerName: sanitizeString(updates.ownerName, 100),
      bankInfo: sanitizeString(updates.bankInfo, 300),
      invoiceFooter: sanitizeString(updates.invoiceFooter, 300),
      logoDataUrl: String(updates.logoDataUrl || '').slice(0, 150000),
      accentColor: cleanAccent,
      invoicePrefix: sanitizeString(updates.invoicePrefix, 16) || 'INV',
      updatedAt: new Date(),
    };

    const [saved] = await db
      .insert(shopProfiles)
      .values(values)
      .onConflictDoUpdate({
        target: shopProfiles.ownerId,
        set: {
          shopName: values.shopName,
          tagline: values.tagline,
          address: values.address,
          phone: values.phone,
          ownerName: values.ownerName,
          bankInfo: values.bankInfo,
          invoiceFooter: values.invoiceFooter,
          logoDataUrl: values.logoDataUrl,
          accentColor: values.accentColor,
          invoicePrefix: values.invoicePrefix,
          updatedAt: values.updatedAt,
        },
      })
      .returning();

    return saved;
  } catch (error) {
    wrapDbError('upsertShopProfile', error);
  }
}

export async function saveProductRepo(
  uid: string,
  data: {
    name: string;
    division: Division;
    unit: string;
    sellPrice: number;
    hppUnit: number;
    hppComponents: HppComponent[];
    notes: string;
  },
  editingId?: string
): Promise<Product> {
  try {
    const fields = {
      name: sanitizeString(data.name, 120) || 'Produk Baru',
      division: sanitizeDivision(data.division),
      unit: sanitizeString(data.unit, 30) || 'pcs',
      sellPrice: Math.max(0, Math.min(1_000_000_000, Math.round(Number(data.sellPrice) || 0))),
      hppUnit: Math.max(0, Math.min(1_000_000_000, Math.round(Number(data.hppUnit) || 0))),
      hppComponents: sanitizeHppComponents(data.hppComponents),
      notes: sanitizeString(data.notes, 300),
      updatedAt: new Date(),
    };

    if (editingId) {
      const [updated] = await db
        .update(products)
        .set(fields)
        .where(and(eq(products.id, editingId), eq(products.ownerId, uid)))
        .returning();
      if (!updated) throw new HttpNotFoundError('Produk tidak ditemukan.');
      return mapProduct(updated);
    }

    const [created] = await db
      .insert(products)
      .values({
        id: crypto.randomUUID(),
        ownerId: uid,
        ...fields,
      })
      .returning();
    return mapProduct(created);
  } catch (error) {
    wrapDbError('saveProductRepo', error);
  }
}

export async function deleteProductRepo(uid: string, id: string) {
  try {
    const [deleted] = await db
      .delete(products)
      .where(and(eq(products.id, id), eq(products.ownerId, uid)))
      .returning();
    if (!deleted) throw new HttpNotFoundError('Produk tidak ditemukan.');
  } catch (error) {
    wrapDbError('deleteProductRepo', error);
  }
}

export async function createOrderRepo(
  uid: string,
  data: {
    invoiceNumber: string;
    customerName: string;
    customerPhone: string;
    division: Division;
    orderDate: string;
    deadlineDate: string;
    items: OrderItem[];
    discount: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    productionStatus: ProductionStatus;
    notes: string;
    shirtSpec?: ShirtProductionSpec;
  },
  autoLogCash: boolean,
  hppOptions?: {
    boronganCost?: number;
    otherCost?: number;
    syncHppToCash?: boolean;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const {
        cleanItems,
        safeDiscount,
        totalAmount,
        totalHpp,
        safePaid,
        remainingAmount,
        paymentStatus,
      } = computeOrderTotals(data.items, data.discount, data.paidAmount);

      const orderDate = sanitizeDateISO(data.orderDate);
      const deadlineDate = sanitizeDateISO(data.deadlineDate, true);
      const cleanInvoice = sanitizeString(data.invoiceNumber, 40) || `INV-${Date.now()}`;
      const cleanCustomer = sanitizeString(data.customerName, 120) || 'Pelanggan Umum';
      const validDivision = sanitizeDivision(data.division);
      const validMethod = sanitizePaymentMethod(data.paymentMethod);
      const validStatus = sanitizeProductionStatus(data.productionStatus);
      const cleanShirtSpec =
        data.shirtSpec && data.shirtSpec.enabled ? sanitizeShirtSpec(data.shirtSpec) : null;

      const orderId = crypto.randomUUID();
      const now = new Date();

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          id: orderId,
          ownerId: uid,
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          customerPhone: sanitizeString(data.customerPhone, 40),
          division: validDivision,
          orderDate,
          deadlineDate,
          items: cleanItems,
          discount: safeDiscount,
          totalAmount,
          totalHpp,
          paidAmount: safePaid,
          remainingAmount,
          paymentStatus,
          productionStatus: validStatus,
          paymentMethod: validMethod,
          notes: sanitizeString(data.notes, 500),
          shirtSpec: cleanShirtSpec,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (autoLogCash && safePaid > 0) {
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pemasukan',
          division: validDivision,
          expenseGroup: 'penjualan',
          category: validDivision === 'sablon' ? 'Order Sablon' : 'Order Percetakan',
          description: sanitizeString(
            `${paymentStatus === 'lunas' ? 'Pelunasan' : 'DP'} ${cleanInvoice} — ${cleanCustomer}`,
            250
          ),
          amount: safePaid,
          paymentMethod: validMethod,
          date: orderDate,
          referenceType: 'order',
          referenceId: orderId,
          createdAt: now,
          updatedAt: now,
        });
      }

      const boronganCost = Math.max(0, Math.round(Number(hppOptions?.boronganCost) || 0));
      const otherCost = Math.max(0, Math.round(Number(hppOptions?.otherCost) || 0));
      const syncHppToCash = hppOptions?.syncHppToCash ?? true;
      const hasCostInput = totalHpp > 0 || boronganCost > 0 || otherCost > 0;

      if (hasCostInput) {
        const totalQty = Math.max(
          1,
          cleanItems.reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const itemSummary = cleanItems
          .map((it) => {
            const headName = it.name.split('\n')[0].trim() || it.name;
            return `${headName}${cleanItems.length > 1 ? ` (${it.qty} ${it.unit})` : ''}`;
          })
          .join(', ');

        const hppId = crypto.randomUUID();
        const hppFields = buildSanitizedHppFields({
          sourceType: 'order',
          orderId,
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          division: validDivision,
          recordDate: orderDate,
          itemName: itemSummary,
          qty: totalQty,
          unit: cleanItems.length === 1 ? cleanItems[0].unit : 'pcs',
          sellPriceTotal: totalAmount,
          hppUnit: Math.round(totalHpp / totalQty),
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          hppComponents: [],
          syncToCash: syncHppToCash,
          notes: sanitizeString(data.notes, 400),
        });

        await tx.insert(hppRecords).values({
          id: hppId,
          ownerId: uid,
          ...hppFields,
          createdAt: now,
          updatedAt: now,
        });

        if (syncHppToCash) {
          await syncHppCashTransactionsTx(tx, uid, hppId, {
            syncToCash: true,
            division: validDivision,
            date: orderDate,
            label: `${cleanInvoice} (${cleanCustomer}) — ${itemSummary}`,
            hppTotal: totalHpp,
            boronganCost,
            otherCost,
            paymentMethod: 'tunai',
          });
        }
      }

      return {
        order: mapOrder(createdOrder),
        hasCostInput,
        loggedCash: Boolean(autoLogCash && safePaid > 0),
      };
    });
  } catch (error) {
    wrapDbError('createOrderRepo', error);
  }
}

export async function updateOrderRepo(
  uid: string,
  orderId: string,
  data: {
    invoiceNumber?: string;
    customerName: string;
    customerPhone: string;
    division: Division;
    orderDate: string;
    deadlineDate: string;
    items: OrderItem[];
    discount: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    productionStatus: ProductionStatus;
    notes: string;
    shirtSpec?: ShirtProductionSpec;
  },
  hppOptions?: {
    boronganCost?: number;
    otherCost?: number;
    syncHppToCash?: boolean;
    logPaidIncreaseToCash?: boolean;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [existingOrder] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)));

      if (!existingOrder) {
        throw new HttpNotFoundError('Order tidak ditemukan.');
      }

      const {
        cleanItems,
        safeDiscount,
        totalAmount,
        totalHpp,
        safePaid,
        remainingAmount,
        paymentStatus,
      } = computeOrderTotals(data.items, data.discount, data.paidAmount);

      const orderDate = sanitizeDateISO(data.orderDate);
      const deadlineDate = sanitizeDateISO(data.deadlineDate, true);
      const cleanCustomer = sanitizeString(data.customerName, 120) || 'Pelanggan Umum';
      const cleanInvoice =
        sanitizeString(data.invoiceNumber ?? existingOrder.invoiceNumber, 40) ||
        existingOrder.invoiceNumber ||
        `INV-${Date.now()}`;
      const validDivision = sanitizeDivision(data.division);
      const validPaymentMethod = sanitizePaymentMethod(data.paymentMethod);
      const validProductionStatus = sanitizeProductionStatus(data.productionStatus);
      const cleanShirtSpec = data.shirtSpec ? sanitizeShirtSpec(data.shirtSpec) : null;
      const now = new Date();

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          customerPhone: sanitizeString(data.customerPhone, 40),
          division: validDivision,
          orderDate,
          deadlineDate,
          items: cleanItems,
          discount: safeDiscount,
          totalAmount,
          totalHpp,
          paidAmount: safePaid,
          remainingAmount,
          paymentStatus,
          productionStatus: validProductionStatus,
          paymentMethod: validPaymentMethod,
          notes: sanitizeString(data.notes, 500),
          shirtSpec: cleanShirtSpec,
          updatedAt: now,
        })
        .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)))
        .returning();

      const existingPaid = Math.round(Number(existingOrder.paidAmount) || 0);
      const paidDelta = Math.round(safePaid - existingPaid);

      if (hppOptions?.logPaidIncreaseToCash && paidDelta > 0) {
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pemasukan',
          division: validDivision,
          expenseGroup: 'penjualan',
          category: validDivision === 'sablon' ? 'Order Sablon' : 'Order Percetakan',
          description: sanitizeString(
            `${paymentStatus === 'lunas' ? 'Pelunasan' : 'Tambahan DP'} ${cleanInvoice} — ${cleanCustomer}`,
            250
          ),
          amount: paidDelta,
          paymentMethod: validPaymentMethod,
          date: orderDate,
          referenceType: 'order',
          referenceId: orderId,
          createdAt: now,
          updatedAt: now,
        });
      }

      const [existingHpp] = await tx
        .select()
        .from(hppRecords)
        .where(and(eq(hppRecords.ownerId, uid), eq(hppRecords.orderId, orderId)));

      const boronganCost =
        hppOptions?.boronganCost !== undefined
          ? Math.max(0, Math.round(Number(hppOptions.boronganCost) || 0))
          : Number(existingHpp?.boronganCost) || 0;
      const otherCost =
        hppOptions?.otherCost !== undefined
          ? Math.max(0, Math.round(Number(hppOptions.otherCost) || 0))
          : Number(existingHpp?.otherCost) || 0;
      const syncToCash =
        hppOptions?.syncHppToCash !== undefined
          ? hppOptions.syncHppToCash
          : existingHpp
            ? Boolean(existingHpp.syncToCash)
            : true;

      const shouldSyncHpp = Boolean(existingHpp || totalHpp > 0 || boronganCost > 0 || otherCost > 0);
      if (shouldSyncHpp) {
        const totalQty = Math.max(
          1,
          cleanItems.reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const itemSummary = cleanItems
          .map((it) => {
            const headName = it.name.split('\n')[0].trim() || it.name;
            return `${headName}${cleanItems.length > 1 ? ` (${it.qty} ${it.unit})` : ''}`;
          })
          .join(', ');

        const hppFields = buildSanitizedHppFields({
          sourceType: 'order',
          orderId,
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          division: validDivision,
          recordDate: orderDate,
          itemName: itemSummary,
          qty: totalQty,
          unit: cleanItems.length === 1 ? cleanItems[0].unit : 'pcs',
          sellPriceTotal: totalAmount,
          hppUnit: Math.round(totalHpp / totalQty),
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          hppComponents: existingHpp?.hppComponents || [],
          syncToCash,
          notes: existingHpp?.notes || sanitizeString(data.notes, 400),
        });

        let targetHppId: string;
        if (existingHpp) {
          targetHppId = existingHpp.id;
          await tx
            .update(hppRecords)
            .set({ ...hppFields, updatedAt: now })
            .where(and(eq(hppRecords.id, existingHpp.id), eq(hppRecords.ownerId, uid)));
        } else {
          targetHppId = crypto.randomUUID();
          await tx.insert(hppRecords).values({
            id: targetHppId,
            ownerId: uid,
            ...hppFields,
            createdAt: now,
            updatedAt: now,
          });
        }

        await syncHppCashTransactionsTx(tx, uid, targetHppId, {
          syncToCash,
          division: validDivision,
          date: orderDate,
          label: `${cleanInvoice} (${cleanCustomer}) — ${itemSummary}`,
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          paymentMethod: 'tunai',
        });
      }

      return mapOrder(updatedOrder);
    });
  } catch (error) {
    wrapDbError('updateOrderRepo', error);
  }
}

export async function recordOrderPaymentRepo(
  uid: string,
  orderId: string,
  addedPayment: number,
  method: PaymentMethod,
  paymentDate: string,
  autoLogCash: boolean
) {
  try {
    return await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)));

      if (!order) throw new HttpNotFoundError('Order tidak ditemukan.');

      const totalAmt = Math.max(0, Math.round(Number(order.totalAmount) || 0));
      const currentPaid = Math.max(0, Math.round(Number(order.paidAmount) || 0));
      const currentRem = Math.max(
        0,
        Math.round(Number(order.remainingAmount) || Math.max(0, totalAmt - currentPaid))
      );
      const pay = Math.max(0, Math.min(currentRem, Math.round(Number(addedPayment) || 0)));
      if (pay <= 0) {
        return { newStatus: order.paymentStatus as PaymentStatus, paid: 0 };
      }

      const newPaid = Math.min(totalAmt, currentPaid + pay);
      const newRemaining = Math.max(0, totalAmt - newPaid);
      const newStatus: PaymentStatus = newRemaining === 0 ? 'lunas' : 'dp';
      const validDate = sanitizeDateISO(paymentDate);
      const validMethod = sanitizePaymentMethod(method);
      const now = new Date();

      await tx
        .update(orders)
        .set({
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          paymentStatus: newStatus,
          paymentMethod: validMethod,
          updatedAt: now,
        })
        .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)));

      if (autoLogCash) {
        const validDiv = sanitizeDivision(order.division);
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pemasukan',
          division: validDiv,
          expenseGroup: 'penjualan',
          category: validDiv === 'sablon' ? 'Order Sablon' : 'Order Percetakan',
          description: sanitizeString(
            `${newStatus === 'lunas' ? 'Pelunasan' : 'Cicilan'} ${order.invoiceNumber} — ${order.customerName}`,
            250
          ),
          amount: pay,
          paymentMethod: validMethod,
          date: validDate,
          referenceType: 'order',
          referenceId: order.id,
          createdAt: now,
          updatedAt: now,
        });
      }

      return { newStatus, paid: pay, invoiceNumber: order.invoiceNumber };
    });
  } catch (error) {
    wrapDbError('recordOrderPaymentRepo', error);
  }
}

export async function updateOrderProductionStatusRepo(
  uid: string,
  orderId: string,
  status: ProductionStatus
) {
  try {
    const validStatus = sanitizeProductionStatus(status);
    const [updated] = await db
      .update(orders)
      .set({
        productionStatus: validStatus,
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)))
      .returning();

    if (!updated) throw new HttpNotFoundError('Order tidak ditemukan.');
    return mapOrder(updated);
  } catch (error) {
    wrapDbError('updateOrderProductionStatusRepo', error);
  }
}

export async function deleteOrderRepo(uid: string, orderId: string) {
  try {
    await db.transaction(async (tx) => {
      const [deletedOrder] = await tx
        .delete(orders)
        .where(and(eq(orders.id, orderId), eq(orders.ownerId, uid)))
        .returning();

      if (!deletedOrder) throw new HttpNotFoundError('Order tidak ditemukan.');

      await tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.ownerId, uid),
            eq(transactions.referenceType, 'order'),
            eq(transactions.referenceId, orderId)
          )
        );

      const linkedHpps = await tx
        .select({ id: hppRecords.id })
        .from(hppRecords)
        .where(and(eq(hppRecords.ownerId, uid), eq(hppRecords.orderId, orderId)));

      if (linkedHpps.length > 0) {
        const hppIds = linkedHpps.map((h) => h.id);
        await tx
          .delete(transactions)
          .where(
            and(
              eq(transactions.ownerId, uid),
              eq(transactions.referenceType, 'hpp'),
              inArray(transactions.referenceId, hppIds)
            )
          );
        await tx
          .delete(hppRecords)
          .where(and(eq(hppRecords.ownerId, uid), inArray(hppRecords.id, hppIds)));
      }
    });
  } catch (error) {
    wrapDbError('deleteOrderRepo', error);
  }
}

export async function saveHppRecordRepo(
  uid: string,
  data: {
    sourceType: HppSourceType;
    orderId?: string;
    invoiceNumber?: string;
    customerName?: string;
    division: Division;
    recordDate: string;
    itemName: string;
    qty: number;
    unit: string;
    sellPriceTotal: number;
    hppUnit: number;
    hppTotal: number;
    boronganCost: number;
    otherCost: number;
    hppComponents: HppComponent[];
    syncToCash: boolean;
    notes: string;
  },
  editingId?: string
): Promise<string> {
  try {
    return await db.transaction(async (tx) => {
      let linkedOrder: typeof orders.$inferSelect | undefined;
      if (data.sourceType === 'order' && data.orderId) {
        const [found] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, data.orderId), eq(orders.ownerId, uid)));
        linkedOrder = found;
      }

      const effectiveSourceType: HppSourceType = linkedOrder ? 'order' : 'manual';
      const fields = buildSanitizedHppFields({
        sourceType: effectiveSourceType,
        orderId: linkedOrder ? linkedOrder.id : '',
        invoiceNumber: linkedOrder ? linkedOrder.invoiceNumber : data.invoiceNumber || '',
        customerName: linkedOrder ? linkedOrder.customerName : data.customerName || '',
        division: data.division,
        recordDate: data.recordDate,
        itemName: data.itemName,
        qty: data.qty,
        unit: data.unit,
        sellPriceTotal: data.sellPriceTotal,
        hppUnit: data.hppUnit,
        hppTotal: data.hppTotal,
        boronganCost: data.boronganCost,
        otherCost: data.otherCost,
        hppComponents: data.hppComponents,
        syncToCash: data.syncToCash,
        notes: data.notes,
      });

      const now = new Date();
      let targetId: string;

      if (editingId) {
        const [updated] = await tx
          .update(hppRecords)
          .set({ ...fields, updatedAt: now })
          .where(and(eq(hppRecords.id, editingId), eq(hppRecords.ownerId, uid)))
          .returning();
        if (!updated) throw new HttpNotFoundError('Catatan HPP tidak ditemukan.');
        targetId = updated.id;
      } else {
        targetId = crypto.randomUUID();
        await tx.insert(hppRecords).values({
          id: targetId,
          ownerId: uid,
          ...fields,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (linkedOrder) {
        const orderQty = Math.max(
          1,
          (linkedOrder.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const unitHppForOrder = Math.round(fields.hppTotal / orderQty);
        const updatedItems = applyHppUnitToOrderItems(linkedOrder.items || [], unitHppForOrder);
        await tx
          .update(orders)
          .set({
            items: updatedItems,
            totalHpp: fields.hppTotal,
            updatedAt: now,
          })
          .where(and(eq(orders.id, linkedOrder.id), eq(orders.ownerId, uid)));
      }

      const label = fields.invoiceNumber
        ? `${fields.invoiceNumber}${fields.customerName ? ` (${fields.customerName})` : ''} — ${fields.itemName}`
        : `${fields.itemName}${fields.customerName ? ` (${fields.customerName})` : ''}`;

      await syncHppCashTransactionsTx(tx, uid, targetId, {
        syncToCash: fields.syncToCash,
        division: fields.division,
        date: fields.recordDate,
        label,
        hppTotal: fields.hppTotal,
        boronganCost: fields.boronganCost,
        otherCost: fields.otherCost,
        paymentMethod: 'tunai',
      });

      return targetId;
    });
  } catch (error) {
    wrapDbError('saveHppRecordRepo', error);
  }
}

export async function deleteHppRecordRepo(uid: string, hppId: string) {
  try {
    await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(hppRecords)
        .where(and(eq(hppRecords.id, hppId), eq(hppRecords.ownerId, uid)))
        .returning();

      if (!deleted) throw new HttpNotFoundError('Catatan HPP tidak ditemukan.');

      await tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.ownerId, uid),
            eq(transactions.referenceType, 'hpp'),
            eq(transactions.referenceId, hppId)
          )
        );

      if (deleted.sourceType === 'order' && deleted.orderId) {
        const [linkedOrder] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, deleted.orderId), eq(orders.ownerId, uid)));
        if (linkedOrder) {
          const updatedItems = applyHppUnitToOrderItems(linkedOrder.items || [], 0);
          await tx
            .update(orders)
            .set({
              items: updatedItems,
              totalHpp: 0,
              updatedAt: new Date(),
            })
            .where(and(eq(orders.id, linkedOrder.id), eq(orders.ownerId, uid)));
        }
      }
    });
  } catch (error) {
    wrapDbError('deleteHppRecordRepo', error);
  }
}

export async function saveTransactionRepo(
  uid: string,
  data: {
    type: TransactionType;
    division: CashDivision;
    expenseGroup: ExpenseGroup;
    category: string;
    description: string;
    amount: number;
    paymentMethod: PaymentMethod;
    date: string;
    referenceType?: ReferenceType;
    referenceId?: string;
  },
  editingId?: string
) {
  try {
    const validType = sanitizeTransactionType(data.type);
    const validDate = sanitizeDateISO(data.date);
    const safeAmount = Math.max(1, Math.min(10_000_000_000, Math.round(Number(data.amount) || 0)));
    const group = sanitizeExpenseGroup(data.expenseGroup, validType);
    const now = new Date();

    const editableFields = {
      type: validType,
      division: sanitizeCashDivision(data.division),
      expenseGroup: group,
      category: sanitizeString(data.category, 80) || 'Umum',
      description: sanitizeString(data.description, 250) || 'Transaksi',
      amount: safeAmount,
      paymentMethod: sanitizePaymentMethod(data.paymentMethod),
      date: validDate,
      updatedAt: now,
    };

    if (editingId) {
      const [updated] = await db
        .update(transactions)
        .set(editableFields)
        .where(and(eq(transactions.id, editingId), eq(transactions.ownerId, uid)))
        .returning();
      if (!updated) throw new HttpNotFoundError('Transaksi tidak ditemukan.');
      return mapTransaction(updated);
    }

    const [created] = await db
      .insert(transactions)
      .values({
        id: crypto.randomUUID(),
        ownerId: uid,
        ...editableFields,
        referenceType: sanitizeReferenceType(data.referenceType),
        referenceId: sanitizeString(data.referenceId, 128),
        createdAt: now,
      })
      .returning();
    return mapTransaction(created);
  } catch (error) {
    wrapDbError('saveTransactionRepo', error);
  }
}

export async function deleteTransactionRepo(uid: string, id: string) {
  try {
    const [deleted] = await db
      .delete(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.ownerId, uid)))
      .returning();
    if (!deleted) throw new HttpNotFoundError('Transaksi tidak ditemukan.');
  } catch (error) {
    wrapDbError('deleteTransactionRepo', error);
  }
}

export async function saveMaterialRepo(
  uid: string,
  data: {
    name: string;
    category: MaterialCategory;
    division: Division;
    stock: number;
    minStock: number;
    unit: string;
    lastBuyPrice: number;
    supplier: string;
    notes: string;
  },
  editingId?: string
) {
  try {
    const now = new Date();
    const fields = {
      name: sanitizeString(data.name, 120) || 'Bahan Baku',
      category: sanitizeMaterialCategory(data.category),
      division: sanitizeDivision(data.division),
      stock: Math.max(0, Math.min(10_000_000, Number(data.stock) || 0)),
      minStock: Math.max(0, Math.min(10_000_000, Number(data.minStock) || 0)),
      unit: sanitizeString(data.unit, 30) || 'pcs',
      lastBuyPrice: Math.max(0, Math.min(1_000_000_000, Math.round(Number(data.lastBuyPrice) || 0))),
      supplier: sanitizeString(data.supplier, 120),
      notes: sanitizeString(data.notes, 300),
      updatedAt: now,
    };

    if (editingId) {
      const [updated] = await db
        .update(materials)
        .set(fields)
        .where(and(eq(materials.id, editingId), eq(materials.ownerId, uid)))
        .returning();
      if (!updated) throw new HttpNotFoundError('Bahan baku tidak ditemukan.');
      return mapMaterial(updated);
    }

    const [created] = await db
      .insert(materials)
      .values({
        id: crypto.randomUUID(),
        ownerId: uid,
        ...fields,
        createdAt: now,
      })
      .returning();
    return mapMaterial(created);
  } catch (error) {
    wrapDbError('saveMaterialRepo', error);
  }
}

export async function adjustMaterialStockRepo(
  uid: string,
  materialId: string,
  delta: number,
  unitBuyPrice: number,
  logExpense: boolean,
  paymentMethod: PaymentMethod,
  date: string
) {
  try {
    return await db.transaction(async (tx) => {
      const [material] = await tx
        .select()
        .from(materials)
        .where(and(eq(materials.id, materialId), eq(materials.ownerId, uid)));

      if (!material) throw new HttpNotFoundError('Bahan baku tidak ditemukan.');

      const newStock = Math.max(0, Number(((Number(material.stock) || 0) + delta).toFixed(2)));
      const safePrice = Math.max(
        0,
        Math.round(Number(unitBuyPrice) || Number(material.lastBuyPrice) || 0)
      );
      const validDate = sanitizeDateISO(date);
      const now = new Date();

      await tx
        .update(materials)
        .set({
          stock: newStock,
          lastBuyPrice: delta > 0 ? safePrice : material.lastBuyPrice,
          updatedAt: now,
        })
        .where(and(eq(materials.id, materialId), eq(materials.ownerId, uid)));

      const totalCost = Math.round(delta * safePrice);
      if (delta > 0 && logExpense && totalCost > 0) {
        const div = sanitizeDivision(material.division);
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: div,
          expenseGroup: 'bahan_baku',
          category: div === 'sablon' ? 'Bahan Baku Sablon' : 'Bahan Baku Percetakan',
          description: sanitizeString(`Restok ${material.name} (${delta} ${material.unit})`, 250),
          amount: totalCost,
          paymentMethod: sanitizePaymentMethod(paymentMethod),
          date: validDate,
          referenceType: 'material',
          referenceId: material.id,
          createdAt: now,
          updatedAt: now,
        });
      }

      return { totalCost };
    });
  } catch (error) {
    wrapDbError('adjustMaterialStockRepo', error);
  }
}

export async function importMaterialsFromReceiptRepo(
  uid: string,
  data: {
    supplier: string;
    date: string;
    invoiceRef: string;
    sourceLabel: string;
    paymentMethod: PaymentMethod;
    logExpense: boolean;
    items: Array<{
      matchedMaterialId: string;
      name: string;
      category: MaterialCategory;
      division: Division;
      qty: number;
      unit: string;
      unitPrice: number;
      minStock: number;
      notes: string;
    }>;
  }
) {
  try {
    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new HttpValidationError('Daftar item import kosong.');
    }

    return await db.transaction(async (tx) => {
      const validDate = sanitizeDateISO(data.date);
      const safeSupplier = sanitizeString(data.supplier, 120);
      const safeRef = sanitizeString(data.invoiceRef, 60);
      const existingMats = await tx.select().from(materials).where(eq(materials.ownerId, uid));
      const existingMap = new Map(existingMats.map((m) => [m.id, m]));
      const runningStockMap = new Map<string, number>();

      let totalCost = 0;
      let addedCount = 0;
      let updatedCount = 0;
      const divisionsUsed = new Set<Division>();
      const summaryNames: string[] = [];
      const now = new Date();

      for (const item of data.items.slice(0, 100)) {
        const safeQty = Math.max(0.1, Math.min(10_000_000, Number(item.qty) || 0));
        const safePrice = Math.max(0, Math.min(1_000_000_000, Math.round(Number(item.unitPrice) || 0)));
        const safeName = sanitizeString(item.name, 120) || 'Bahan Baku';
        const safeUnit = sanitizeString(item.unit, 30) || 'pcs';
        const div = sanitizeDivision(item.division);
        const cat = sanitizeMaterialCategory(item.category);
        const safeNotes = sanitizeString(
          item.notes || (safeRef ? `Import ${data.sourceLabel} (${safeRef})` : `Import ${data.sourceLabel}`),
          300
        );

        divisionsUsed.add(div);
        totalCost += Math.round(safeQty * safePrice);
        summaryNames.push(`${safeName} (${safeQty} ${safeUnit})`);

        const existingMat = item.matchedMaterialId ? existingMap.get(item.matchedMaterialId) : undefined;
        if (existingMat) {
          const baseStock = runningStockMap.has(existingMat.id)
            ? runningStockMap.get(existingMat.id)!
            : Number(existingMat.stock) || 0;
          const nextStock = Math.min(10_000_000, Number((baseStock + safeQty).toFixed(2)));
          runningStockMap.set(existingMat.id, nextStock);

          await tx
            .update(materials)
            .set({
              stock: nextStock,
              lastBuyPrice: safePrice > 0 ? safePrice : existingMat.lastBuyPrice,
              supplier: safeSupplier || existingMat.supplier,
              updatedAt: now,
            })
            .where(and(eq(materials.id, existingMat.id), eq(materials.ownerId, uid)));
          updatedCount += 1;
        } else {
          await tx.insert(materials).values({
            id: crypto.randomUUID(),
            ownerId: uid,
            name: safeName,
            category: cat,
            division: div,
            stock: Number(safeQty.toFixed(2)),
            minStock: Math.max(0, Math.min(10_000_000, Number(item.minStock) || 5)),
            unit: safeUnit,
            lastBuyPrice: safePrice,
            supplier: safeSupplier,
            notes: safeNotes,
            createdAt: now,
            updatedAt: now,
          });
          addedCount += 1;
        }
      }

      if (data.logExpense && totalCost > 0) {
        const txDivision: CashDivision =
          divisionsUsed.size === 1 ? Array.from(divisionsUsed)[0] : 'umum';
        const txCategory =
          txDivision === 'sablon'
            ? 'Bahan Baku Sablon'
            : txDivision === 'percetakan'
              ? 'Bahan Baku Percetakan'
              : 'Belanja Bahan Baku';
        const supplierPart = safeSupplier ? ` — ${safeSupplier}` : '';
        const refPart = safeRef ? ` [${safeRef}]` : '';
        const desc = sanitizeString(
          `Belanja Bahan (${data.sourceLabel}${supplierPart}${refPart}): ${summaryNames.join(', ')}`,
          250
        );

        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: txDivision,
          expenseGroup: 'bahan_baku',
          category: txCategory,
          description: desc,
          amount: Math.min(10_000_000_000, totalCost),
          paymentMethod: sanitizePaymentMethod(data.paymentMethod),
          date: validDate,
          referenceType: 'material',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        });
      }

      return { addedCount, updatedCount, totalCost };
    });
  } catch (error) {
    wrapDbError('importMaterialsFromReceiptRepo', error);
  }
}

export async function deleteMaterialRepo(uid: string, id: string) {
  try {
    const [deleted] = await db
      .delete(materials)
      .where(and(eq(materials.id, id), eq(materials.ownerId, uid)))
      .returning();
    if (!deleted) throw new HttpNotFoundError('Bahan baku tidak ditemukan.');
  } catch (error) {
    wrapDbError('deleteMaterialRepo', error);
  }
}

export async function saveEmployeeRepo(
  uid: string,
  data: {
    name: string;
    role: string;
    phone: string;
    payScheme: PayScheme;
    defaultRate: number;
    isActive: boolean;
  },
  editingId?: string
) {
  try {
    const now = new Date();
    const fields = {
      name: sanitizeString(data.name, 120) || 'Karyawan',
      role: sanitizeString(data.role, 80) || 'Produksi',
      phone: sanitizeString(data.phone, 40),
      payScheme: sanitizePayScheme(data.payScheme),
      defaultRate: Math.max(0, Math.min(100_000_000, Math.round(Number(data.defaultRate) || 0))),
      isActive: Boolean(data.isActive),
      updatedAt: now,
    };

    if (editingId) {
      const [updated] = await db
        .update(employees)
        .set(fields)
        .where(and(eq(employees.id, editingId), eq(employees.ownerId, uid)))
        .returning();
      if (!updated) throw new HttpNotFoundError('Data karyawan tidak ditemukan.');
      return mapEmployee(updated);
    }

    const [created] = await db
      .insert(employees)
      .values({
        id: crypto.randomUUID(),
        ownerId: uid,
        ...fields,
        createdAt: now,
      })
      .returning();
    return mapEmployee(created);
  } catch (error) {
    wrapDbError('saveEmployeeRepo', error);
  }
}

export async function deleteEmployeeRepo(uid: string, id: string) {
  try {
    const [deleted] = await db
      .delete(employees)
      .where(and(eq(employees.id, id), eq(employees.ownerId, uid)))
      .returning();
    if (!deleted) throw new HttpNotFoundError('Data karyawan tidak ditemukan.');
  } catch (error) {
    wrapDbError('deleteEmployeeRepo', error);
  }
}

export async function savePayrollLogRepo(
  uid: string,
  data: {
    employeeId: string;
    employeeName: string;
    employeeRole: string;
    workDate: string;
    payType: PayrollType;
    jobDescription: string;
    quantity: number;
    unitLabel: string;
    rate: number;
    bonus: number;
    deduction: number;
    notes: string;
  },
  editingId?: string
) {
  try {
    const qty = Math.max(0.1, Math.min(1_000_000, Number(data.quantity) || 1));
    const rate = Math.max(0, Math.min(100_000_000, Math.round(Number(data.rate) || 0)));
    const bonus = Math.max(0, Math.min(100_000_000, Math.round(Number(data.bonus) || 0)));
    const deduction = Math.max(0, Math.min(100_000_000, Math.round(Number(data.deduction) || 0)));
    const netAmount = Math.max(0, Math.round(qty * rate + bonus - deduction));
    const validDate = sanitizeDateISO(data.workDate);
    const payType = sanitizePayrollType(data.payType);
    const now = new Date();

    const editableFields = {
      employeeName: sanitizeString(data.employeeName, 120) || 'Karyawan',
      employeeRole: sanitizeString(data.employeeRole, 80),
      workDate: validDate,
      payType,
      jobDescription: sanitizeString(data.jobDescription, 200) || 'Pekerjaan produksi',
      quantity: qty,
      unitLabel: sanitizeString(data.unitLabel, 30) || (payType === 'harian' ? 'hari' : 'pcs'),
      rate,
      bonus,
      deduction,
      netAmount,
      notes: sanitizeString(data.notes, 300),
      updatedAt: now,
    };

    if (editingId) {
      const [updated] = await db
        .update(payrollLogs)
        .set(editableFields)
        .where(and(eq(payrollLogs.id, editingId), eq(payrollLogs.ownerId, uid)))
        .returning();
      if (!updated) throw new HttpNotFoundError('Catatan kerja tidak ditemukan.');
      return mapPayrollLog(updated);
    }

    const [created] = await db
      .insert(payrollLogs)
      .values({
        id: crypto.randomUUID(),
        ownerId: uid,
        employeeId: sanitizeString(data.employeeId, 128),
        ...editableFields,
        status: 'belum_dibayar',
        paidDate: '',
        createdAt: now,
      })
      .returning();
    return mapPayrollLog(created);
  } catch (error) {
    wrapDbError('savePayrollLogRepo', error);
  }
}

export async function deletePayrollLogRepo(uid: string, id: string) {
  try {
    const [deleted] = await db
      .delete(payrollLogs)
      .where(and(eq(payrollLogs.id, id), eq(payrollLogs.ownerId, uid)))
      .returning();
    if (!deleted) throw new HttpNotFoundError('Catatan kerja tidak ditemukan.');
  } catch (error) {
    wrapDbError('deletePayrollLogRepo', error);
  }
}

export async function markPayrollPaidAndLogCashRepo(
  uid: string,
  logIds: string[],
  employeeName: string,
  paymentMethod: PaymentMethod,
  paidDate: string,
  logToCash: boolean,
  kasbonDeduction = 0
) {
  try {
    if (!Array.isArray(logIds) || logIds.length === 0) {
      return { paidCount: 0, cashPayout: 0 };
    }

    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(payrollLogs)
        .where(
          and(
            eq(payrollLogs.ownerId, uid),
            eq(payrollLogs.status, 'belum_dibayar'),
            inArray(payrollLogs.id, logIds)
          )
        );

      if (rows.length === 0) {
        return { paidCount: 0, cashPayout: 0 };
      }

      const validDate = sanitizeDateISO(paidDate);
      const grossUnpaid = rows.reduce((s, l) => s + (Number(l.netAmount) || 0), 0);
      const safeKasbon = Math.max(0, Math.round(Number(kasbonDeduction) || 0));
      const cashPayout = Math.max(0, grossUnpaid - safeKasbon);
      const now = new Date();

      await tx
        .update(payrollLogs)
        .set({
          status: 'dibayar',
          paidDate: validDate,
          updatedAt: now,
        })
        .where(
          and(
            eq(payrollLogs.ownerId, uid),
            inArray(
              payrollLogs.id,
              rows.map((r) => r.id)
            )
          )
        );

      if (logToCash && cashPayout > 0) {
        const formattedKasbon = new Intl.NumberFormat('id-ID').format(safeKasbon);
        await tx.insert(transactions).values({
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: 'umum',
          expenseGroup: 'gaji_karyawan',
          category: 'Gaji & Upah Karyawan',
          description: sanitizeString(
            safeKasbon > 0
              ? `Pelunasan Sisa Gaji ${employeeName} (${rows.length} kerja, potong kasbon Rp${formattedKasbon})`
              : `Pembayaran Gaji ${employeeName} (${rows.length} pekerjaan)`,
            250
          ),
          amount: cashPayout,
          paymentMethod: sanitizePaymentMethod(paymentMethod),
          date: validDate,
          referenceType: 'payroll',
          referenceId: rows[0].employeeId,
          createdAt: now,
          updatedAt: now,
        });
      }

      return { paidCount: rows.length, cashPayout, safeKasbon };
    });
  } catch (error) {
    wrapDbError('markPayrollPaidAndLogCashRepo', error);
  }
}

function monthsAgoISO(monthsAgo: number, day = 12): string {
  const d = new Date();
  const target = new Date(d.getFullYear(), d.getMonth() - monthsAgo, Math.min(day, 28));
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export async function seedSampleBusinessDataRepo(uid: string) {
  try {
    await db.transaction(async (tx) => {
      const now = new Date();

      const sampleProducts = [
        {
          id: crypto.randomUUID(),
          name: 'Kaos Combed 30s + Sablon Manual / DTF',
          division: 'sablon',
          unit: 'pcs',
          sellPrice: 78000,
          hppUnit: 55000,
          hppComponents: [
            { label: 'Kaos Polos Combed 30s (Supplier)', amount: 35000, mode: 'per_unit' as const },
            { label: 'Ongkos Cetak Sablon Manual / DTF', amount: 15000, mode: 'per_unit' as const },
            { label: 'Ongkos Pekerja / Operator', amount: 3000, mode: 'per_unit' as const },
            { label: 'Listrik, Press & Kemasan Plastik', amount: 2000, mode: 'per_unit' as const },
          ],
          notes: 'Best seller kaos komunitas & event minimal 12 pcs',
        },
        {
          id: crypto.randomUUID(),
          name: 'Spanduk / Banner Flexi 280gr Outdoor',
          division: 'percetakan',
          unit: 'm²',
          sellPrice: 28000,
          hppUnit: 14500,
          hppComponents: [
            { label: 'Bahan Flexi 280gr', amount: 8500, mode: 'per_unit' as const },
            { label: 'Tinta Solvent & Listrik Mesin', amount: 3500, mode: 'per_unit' as const },
            { label: 'Mata Ayam + Lem Finishing + Pekerja', amount: 2500, mode: 'per_unit' as const },
          ],
          notes: 'Termasuk mata ayam sudut standar',
        },
        {
          id: crypto.randomUUID(),
          name: 'Stiker Vinyl A3+ Kiss Cut (Anti Air)',
          division: 'percetakan',
          unit: 'lembar',
          sellPrice: 18000,
          hppUnit: 9200,
          hppComponents: [
            { label: 'Bahan Stiker Vinyl A3+', amount: 4500, mode: 'per_unit' as const },
            { label: 'Toner / Klik Mesin Print A3', amount: 2700, mode: 'per_unit' as const },
            { label: 'Cutting Plotter & Operator', amount: 2000, mode: 'per_unit' as const },
          ],
          notes: 'Cocok untuk label kemasan UMKM minuman/makanan',
        },
        {
          id: crypto.randomUUID(),
          name: 'Totebag Kanvas + Sablon DTF A4',
          division: 'sablon',
          unit: 'pcs',
          sellPrice: 45000,
          hppUnit: 29000,
          hppComponents: [
            { label: 'Totebag Kanvas Polos', amount: 16000, mode: 'per_unit' as const },
            { label: 'Print Film DTF + Powder', amount: 9000, mode: 'per_unit' as const },
            { label: 'Ongkos Press Pekerja', amount: 2500, mode: 'per_unit' as const },
            { label: 'Listrik & Kemasan', amount: 1500, mode: 'per_unit' as const },
          ],
          notes: 'Cocok untuk seminar & souvenir kantor',
        },
      ];

      await tx.insert(products).values(
        sampleProducts.map((p) => ({
          ...p,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
        }))
      );

      const sampleMaterials = [
        {
          id: crypto.randomUUID(),
          name: 'Kaos Polos Cotton Combed 30s Hitam (L)',
          category: 'kaos_kain',
          division: 'sablon',
          stock: 24,
          minStock: 30,
          unit: 'pcs',
          lastBuyPrice: 35000,
          supplier: 'Grosir Kaos Bandung Jaya',
          notes: 'Stok menipis, perlu restok sebelum akhir pekan',
        },
        {
          id: crypto.randomUUID(),
          name: 'Tinta Plastisol Putih Super White',
          category: 'tinta',
          division: 'sablon',
          stock: 3,
          minStock: 5,
          unit: 'kg',
          lastBuyPrice: 145000,
          supplier: 'Toko Sablon Nusantara',
          notes: 'Fast moving untuk sablon kaos gelap',
        },
        {
          id: crypto.randomUUID(),
          name: 'Roll Bahan Banner Flexi 280gr (3.2m x 70m)',
          category: 'kertas_media',
          division: 'percetakan',
          stock: 6,
          minStock: 2,
          unit: 'roll',
          lastBuyPrice: 1250000,
          supplier: 'PT Media Grafika',
          notes: 'Aman untuk produksi 3 minggu ke depan',
        },
        {
          id: crypto.randomUUID(),
          name: 'PET Film DTF 60cm (100m)',
          category: 'kimia_sablon',
          division: 'sablon',
          stock: 4,
          minStock: 2,
          unit: 'roll',
          lastBuyPrice: 780000,
          supplier: 'DTF Supply ID',
          notes: 'Cold & hot peel',
        },
      ];

      await tx.insert(materials).values(
        sampleMaterials.map((m) => ({
          ...m,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
        }))
      );

      const sampleOrders = [
        {
          id: crypto.randomUUID(),
          invoiceNumber: 'INV101',
          customerName: 'Komunitas Trail Merdeka',
          customerPhone: '081234567890',
          division: 'sablon',
          orderDate: monthsAgoISO(0, 6),
          deadlineDate: monthsAgoISO(0, 14),
          items: [
            {
              productId: sampleProducts[0].id,
              name: sampleProducts[0].name,
              qty: 50,
              unit: 'pcs',
              price: 78000,
              hppUnit: 55000,
              subtotal: 3900000,
            },
          ],
          discount: 0,
          totalAmount: 3900000,
          totalHpp: 2750000,
          paidAmount: 2000000,
          remainingAmount: 1900000,
          paymentStatus: 'dp',
          productionStatus: 'proses',
          paymentMethod: 'transfer',
          notes: 'DP 50% sudah masuk via BCA, pelunasan saat ambil barang',
        },
        {
          id: crypto.randomUUID(),
          invoiceNumber: 'INV102',
          customerName: 'Kopi Senja Roastery',
          customerPhone: '085611223344',
          division: 'percetakan',
          orderDate: monthsAgoISO(0, 10),
          deadlineDate: monthsAgoISO(0, 12),
          items: [
            {
              productId: sampleProducts[2].id,
              name: sampleProducts[2].name,
              qty: 80,
              unit: 'lembar',
              price: 18000,
              hppUnit: 9200,
              subtotal: 1440000,
            },
            {
              productId: sampleProducts[1].id,
              name: sampleProducts[1].name,
              qty: 18,
              unit: 'm²',
              price: 28000,
              hppUnit: 14500,
              subtotal: 504000,
            },
          ],
          discount: 44000,
          totalAmount: 1900000,
          totalHpp: 997000,
          paidAmount: 1900000,
          remainingAmount: 0,
          paymentStatus: 'lunas',
          productionStatus: 'selesai',
          paymentMethod: 'qris',
          notes: 'Siap diambil besok pagi',
        },
        {
          id: crypto.randomUUID(),
          invoiceNumber: 'INV103',
          customerName: 'Raka Pratama',
          customerPhone: '081277889900',
          division: 'sablon',
          orderDate: monthsAgoISO(0, 14),
          deadlineDate: monthsAgoISO(0, 19),
          items: [
            {
              productId: '',
              name: 'Kaos Hitam 24s L + Sablon',
              qty: 1,
              unit: 'pcs',
              price: 75000,
              hppUnit: 0,
              subtotal: 75000,
            },
          ],
          discount: 0,
          totalAmount: 75000,
          totalHpp: 0,
          paidAmount: 75000,
          remainingAmount: 0,
          paymentStatus: 'lunas',
          productionStatus: 'selesai',
          paymentMethod: 'transfer',
          notes: 'Order contoh yang HPP-nya belum dimasukkan (siap dipilih di Riwayat HPP)',
        },
        {
          id: crypto.randomUUID(),
          invoiceNumber: 'INV094',
          customerName: 'PT Sinar Karya Mandiri',
          customerPhone: '081398765432',
          division: 'sablon',
          orderDate: monthsAgoISO(1, 15),
          deadlineDate: monthsAgoISO(1, 22),
          items: [
            {
              productId: sampleProducts[3].id,
              name: sampleProducts[3].name,
              qty: 100,
              unit: 'pcs',
              price: 45000,
              hppUnit: 29000,
              subtotal: 4500000,
            },
          ],
          discount: 0,
          totalAmount: 4500000,
          totalHpp: 2900000,
          paidAmount: 4500000,
          remainingAmount: 0,
          paymentStatus: 'lunas',
          productionStatus: 'diambil',
          paymentMethod: 'transfer',
          notes: 'Event gathering kantor',
        },
      ];

      await tx.insert(orders).values(
        sampleOrders.map((o) => ({
          ...o,
          ownerId: uid,
          shirtSpec: null,
          createdAt: now,
          updatedAt: now,
        }))
      );

      const hppSeeds = sampleOrders
        .filter((o) => o.totalHpp > 0)
        .map((o) => {
          const totalQty = Math.max(1, o.items.reduce((s, it) => s + (Number(it.qty) || 0), 0));
          const boronganCost =
            o.invoiceNumber === 'INV101' ? 175000 : o.invoiceNumber === 'INV094' ? 250000 : 90000;
          const otherCost =
            o.invoiceNumber === 'INV101' ? 75000 : o.invoiceNumber === 'INV094' ? 150000 : 45000;
          const grossProfit = o.totalAmount - o.totalHpp;
          const netProfit = grossProfit - boronganCost - otherCost;
          return {
            id: crypto.randomUUID(),
            ownerId: uid,
            sourceType: 'order',
            orderId: o.id,
            invoiceNumber: o.invoiceNumber,
            customerName: o.customerName,
            division: o.division,
            recordDate: o.orderDate,
            itemName: o.items.map((it) => it.name).join(', ').slice(0, 160),
            qty: totalQty,
            unit: o.items[0]?.unit || 'pcs',
            sellPriceTotal: o.totalAmount,
            hppUnit: Math.round(o.totalHpp / totalQty),
            hppTotal: o.totalHpp,
            boronganCost,
            otherCost,
            grossProfit,
            netProfit,
            hppComponents: [],
            syncToCash: false,
            notes: o.notes,
            createdAt: now,
            updatedAt: now,
          };
        });

      if (hppSeeds.length > 0) {
        await tx.insert(hppRecords).values(hppSeeds);
      }

      const multiMonthSnapshots = [
        { mAgo: 5, cetak: 6200000, sablon: 8400000, bahan: 6400000, gaji: 2800000, lain: 1350000 },
        { mAgo: 4, cetak: 7100000, sablon: 9200000, bahan: 7100000, gaji: 3100000, lain: 1450000 },
        { mAgo: 3, cetak: 6800000, sablon: 10500000, bahan: 7800000, gaji: 3250000, lain: 1500000 },
        { mAgo: 2, cetak: 8300000, sablon: 11200000, bahan: 8400000, gaji: 3500000, lain: 1600000 },
        { mAgo: 1, cetak: 9100000, sablon: 12800000, bahan: 9200000, gaji: 3800000, lain: 1750000 },
        { mAgo: 0, cetak: 5400000, sablon: 8900000, bahan: 5800000, gaji: 2450000, lain: 1420000 },
      ];

      const txSeeds = multiMonthSnapshots.flatMap((snap) => [
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pemasukan',
          division: 'percetakan',
          expenseGroup: 'penjualan',
          category: 'Order Percetakan',
          description: 'Pembayaran order spanduk, stiker & brosur',
          amount: snap.cetak,
          paymentMethod: 'transfer',
          date: monthsAgoISO(snap.mAgo, 8),
          referenceType: 'manual',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pemasukan',
          division: 'sablon',
          expenseGroup: 'penjualan',
          category: 'Order Sablon',
          description: 'Pembayaran order kaos sablon manual & DTF',
          amount: snap.sablon,
          paymentMethod: 'transfer',
          date: monthsAgoISO(snap.mAgo, 11),
          referenceType: 'manual',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: 'sablon',
          expenseGroup: 'bahan_baku',
          category: 'Bahan Baku Kaos & Tinta',
          description: 'Belanja kaos polos supplier, tinta & film DTF',
          amount: snap.bahan,
          paymentMethod: 'transfer',
          date: monthsAgoISO(snap.mAgo, 9),
          referenceType: 'manual',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: 'umum',
          expenseGroup: 'gaji_karyawan',
          category: 'Gaji & Upah Karyawan',
          description: 'Pembayaran upah harian & borongan tim produksi',
          amount: snap.gaji,
          paymentMethod: 'tunai',
          date: monthsAgoISO(snap.mAgo, 15),
          referenceType: 'manual',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          type: 'pengeluaran',
          division: 'umum',
          expenseGroup: 'biaya_lain_lain',
          category: 'Listrik, Sewa & Operasional',
          description: 'Token listrik workshop, internet, perawatan mesin & konsumsi',
          amount: snap.lain,
          paymentMethod: 'qris',
          date: monthsAgoISO(snap.mAgo, 16),
          referenceType: 'manual',
          referenceId: '',
          createdAt: now,
          updatedAt: now,
        },
      ]);

      await tx.insert(transactions).values(txSeeds);

      const emp1Id = crypto.randomUUID();
      const emp2Id = crypto.randomUUID();

      await tx.insert(employees).values([
        {
          id: emp1Id,
          ownerId: uid,
          name: 'Budi Santoso',
          role: 'Tukang Sablon Manual & DTF',
          phone: '081299887766',
          payScheme: 'borongan',
          defaultRate: 3000,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: emp2Id,
          ownerId: uid,
          name: 'Rina Kusuma',
          role: 'Operator Cetak & Desainer',
          phone: '085744332211',
          payScheme: 'harian',
          defaultRate: 110000,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      ]);

      await tx.insert(payrollLogs).values([
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          employeeId: emp1Id,
          employeeName: 'Budi Santoso',
          employeeRole: 'Tukang Sablon Manual & DTF',
          workDate: monthsAgoISO(0, 12),
          payType: 'borongan',
          jobDescription: 'Sablon Manual Kaos Komunitas Trail (2 sisi)',
          quantity: 50,
          unitLabel: 'pcs',
          rate: 3000,
          bonus: 25000,
          deduction: 0,
          netAmount: 175000,
          status: 'belum_dibayar',
          paidDate: '',
          notes: 'Bonus lembur selesai tepat waktu',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          employeeId: emp1Id,
          employeeName: 'Budi Santoso',
          employeeRole: 'Tukang Sablon Manual & DTF',
          workDate: monthsAgoISO(0, 14),
          payType: 'borongan',
          jobDescription: 'Press Sablon DTF Totebag Kanvas',
          quantity: 60,
          unitLabel: 'pcs',
          rate: 2500,
          bonus: 0,
          deduction: 20000,
          netAmount: 130000,
          status: 'belum_dibayar',
          paidDate: '',
          notes: 'Potongan kasbon Rp20.000',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          ownerId: uid,
          employeeId: emp2Id,
          employeeName: 'Rina Kusuma',
          employeeRole: 'Operator Cetak & Desainer',
          workDate: monthsAgoISO(0, 15),
          payType: 'harian',
          jobDescription: 'Operator Cetak Banner, Stiker & Layout Desain',
          quantity: 6,
          unitLabel: 'hari',
          rate: 110000,
          bonus: 50000,
          deduction: 0,
          netAmount: 710000,
          status: 'belum_dibayar',
          paidDate: '',
          notes: 'Kerja Senin–Sabtu + bonus target',
          createdAt: now,
          updatedAt: now,
        },
      ]);
    });
  } catch (error) {
    wrapDbError('seedSampleBusinessDataRepo', error);
  }
}

export async function resetWorkspaceRepo(uid: string) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(hppRecords).where(eq(hppRecords.ownerId, uid));
      await tx.delete(payrollLogs).where(eq(payrollLogs.ownerId, uid));
      await tx.delete(employees).where(eq(employees.ownerId, uid));
      await tx.delete(materials).where(eq(materials.ownerId, uid));
      await tx.delete(transactions).where(eq(transactions.ownerId, uid));
      await tx.delete(orders).where(eq(orders.ownerId, uid));
      await tx.delete(products).where(eq(products.ownerId, uid));
    });
  } catch (error) {
    wrapDbError('resetWorkspaceRepo', error);
  }
}
