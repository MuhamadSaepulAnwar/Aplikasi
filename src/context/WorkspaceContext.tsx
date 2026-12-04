import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { applyHppUnitToOrderItems, formatRp, sanitizeShirtSpec, sanitizeString, todayISO } from '../lib/format';
import {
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
  PaymentMethod,
  PaymentStatus,
  PayrollLog,
  PayrollType,
  PayScheme,
  Product,
  ProductionStatus,
  ReferenceType,
  ShirtProductionSpec,
  ShopProfile,
  Transaction,
  TransactionType,
} from '../types';
import { ToastContainer, ToastMessage } from '../components/Toast';

const DEFAULT_PROFILE_BASE: Omit<ShopProfile, 'ownerId'> = {
  shopName: 'CetakKas Studio',
  tagline: 'Percetakan Digital & Sablon Custom',
  address: 'Jl. Industri Kreatif No. 12, Indonesia',
  phone: '0812-0000-0000',
  ownerName: 'Pemilik Usaha',
  bankInfo: 'BCA 1234567890 a.n. CetakKas Studio',
  invoiceFooter: 'Terima kasih atas pesanan Anda. Barang yang sudah dicetak tidak dapat dibatalkan.',
  logoDataUrl: '',
  accentColor: '#0EA5E9',
  invoicePrefix: 'INV',
};

interface WorkspaceContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  shopProfile: ShopProfile;
  products: Product[];
  orders: Order[];
  transactions: Transaction[];
  materials: Material[];
  employees: Employee[];
  payrollLogs: PayrollLog[];
  hppRecords: HppRecord[];
  notify: (text: string, type?: 'success' | 'error') => void;
  saveShopProfile: (updates: Omit<ShopProfile, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  saveProduct: (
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
  ) => Promise<string>;
  deleteProduct: (id: string) => Promise<void>;
  createOrder: (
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
  ) => Promise<string>;
  updateOrder: (
    id: string,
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
  ) => Promise<void>;
  recordOrderPayment: (
    order: Order,
    addedPayment: number,
    method: PaymentMethod,
    paymentDate: string,
    autoLogCash: boolean
  ) => Promise<void>;
  updateOrderProductionStatus: (orderId: string, status: ProductionStatus) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  saveHppRecord: (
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
  ) => Promise<string>;
  deleteHppRecord: (record: HppRecord) => Promise<void>;
  saveTransaction: (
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
  ) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveMaterial: (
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
  ) => Promise<void>;
  adjustMaterialStock: (
    material: Material,
    delta: number,
    unitBuyPrice: number,
    logExpense: boolean,
    paymentMethod: PaymentMethod,
    date: string
  ) => Promise<void>;
  importMaterialsFromReceipt: (data: {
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
  }) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  saveEmployee: (
    data: {
      name: string;
      role: string;
      phone: string;
      payScheme: PayScheme;
      defaultRate: number;
      isActive: boolean;
    },
    editingId?: string
  ) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  savePayrollLog: (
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
  ) => Promise<void>;
  deletePayrollLog: (id: string) => Promise<void>;
  markPayrollPaidAndLogCash: (
    logs: PayrollLog[],
    employeeName: string,
    paymentMethod: PaymentMethod,
    paidDate: string,
    logToCash: boolean,
    kasbonDeduction?: number
  ) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [shopProfile, setShopProfile] = useState<ShopProfile>({
    ownerId: '',
    ...DEFAULT_PROFILE_BASE,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [payrollLogs, setPayrollLogs] = useState<PayrollLog[]>([]);
  const [hppRecords, setHppRecords] = useState<HppRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const rawOrderKeysRef = useRef<Map<string, Set<string>>>(new Map());
  const rawHppKeysRef = useRef<Map<string, Set<string>>>(new Map());
  const rawTxKeysRef = useRef<Map<string, Set<string>>>(new Map());

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        rawOrderKeysRef.current.clear();
        rawHppKeysRef.current.clear();
        rawTxKeysRef.current.clear();
        setProducts([]);
        setOrders([]);
        setTransactions([]);
        setMaterials([]);
        setEmployees([]);
        setPayrollLogs([]);
        setHppRecords([]);
        setShopProfile({ ownerId: '', ...DEFAULT_PROFILE_BASE });
        setLoadingData(false);
      }
    });
    return () => unsub();
  }, []);

  // Apply dynamic white-label branding to document title & CSS accent variable
  useEffect(() => {
    const accent = /^#[0-9a-fA-F]{6}$/.test(shopProfile.accentColor)
      ? shopProfile.accentColor
      : '#0EA5E9';
    document.documentElement.style.setProperty('--shop-accent', accent);
    document.title = shopProfile.shopName
      ? `${shopProfile.shopName} — Keuangan Percetakan & Sablon`
      : 'CetakKas — Keuangan & Operasional Percetakan & Sablon';
  }, [shopProfile.shopName, shopProfile.accentColor]);

  // Real-time Firestore listeners once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingData(true);
    const uid = user.uid;

    const profileRef = doc(db, 'shopProfiles', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      async (snap) => {
        if (snap.exists()) {
          setShopProfile(snap.data() as ShopProfile);
        } else {
          // Initialize clean white-label shop profile on first sign-in
          const initial: ShopProfile = {
            ownerId: uid,
            ...DEFAULT_PROFILE_BASE,
            ownerName: sanitizeString(user.displayName || 'Pemilik Usaha', 100),
          };
          setShopProfile(initial);
          try {
            await setDoc(profileRef, {
              ...initial,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `shopProfiles/${uid}`);
          }
        }
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `shopProfiles/${uid}`)
    );

    const qProducts = query(collection(db, 'products'), where('ownerId', '==', uid));
    const unsubProducts = onSnapshot(
      qProducts,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Product, 'id'>), id: d.id }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setProducts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const qOrders = query(collection(db, 'orders'), where('ownerId', '==', uid));
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => {
        const keyMap = new Map<string, Set<string>>();
        const list = snap.docs.map((d) => {
          const data = d.data() as Omit<Order, 'id'>;
          keyMap.set(d.id, new Set(Object.keys(data)));
          return { ...data, id: d.id };
        });
        rawOrderKeysRef.current = keyMap;
        list.sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || '') || b.invoiceNumber.localeCompare(a.invoiceNumber));
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const qTx = query(collection(db, 'transactions'), where('ownerId', '==', uid));
    const unsubTx = onSnapshot(
      qTx,
      (snap) => {
        const keyMap = new Map<string, Set<string>>();
        const list = snap.docs.map((d) => {
          const data = d.data() as Omit<Transaction, 'id'>;
          keyMap.set(d.id, new Set(Object.keys(data)));
          return { ...data, id: d.id };
        });
        rawTxKeysRef.current = keyMap;
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );

    const qMaterials = query(collection(db, 'materials'), where('ownerId', '==', uid));
    const unsubMaterials = onSnapshot(
      qMaterials,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Material, 'id'>), id: d.id }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setMaterials(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    );

    const qEmployees = query(collection(db, 'employees'), where('ownerId', '==', uid));
    const unsubEmployees = onSnapshot(
      qEmployees,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Employee, 'id'>), id: d.id }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setEmployees(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
    );

    const qPayroll = query(collection(db, 'payrollLogs'), where('ownerId', '==', uid));
    const unsubPayroll = onSnapshot(
      qPayroll,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<PayrollLog, 'id'>), id: d.id }));
        list.sort((a, b) => (b.workDate || '').localeCompare(a.workDate || ''));
        setPayrollLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payrollLogs')
    );

    const qHpp = query(collection(db, 'hppRecords'), where('ownerId', '==', uid));
    const unsubHpp = onSnapshot(
      qHpp,
      (snap) => {
        const keyMap = new Map<string, Set<string>>();
        const list = snap.docs.map((d) => {
          const data = d.data() as Omit<HppRecord, 'id'>;
          keyMap.set(d.id, new Set(Object.keys(data)));
          return { ...data, id: d.id };
        });
        rawHppKeysRef.current = keyMap;
        list.sort(
          (a, b) =>
            (b.recordDate || '').localeCompare(a.recordDate || '') ||
            (b.invoiceNumber || '').localeCompare(a.invoiceNumber || '')
        );
        setHppRecords(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'hppRecords')
    );

    return () => {
      unsubProfile();
      unsubProducts();
      unsubOrders();
      unsubTx();
      unsubMaterials();
      unsubEmployees();
      unsubPayroll();
      unsubHpp();
    };
  }, [authReady, user]);

  // --- Mutations ---

  const saveShopProfile = async (
    updates: Omit<ShopProfile, 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const ref = doc(db, 'shopProfiles', user.uid);
    const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(updates.accentColor)
      ? updates.accentColor
      : '#0EA5E9';
    const payload = {
      shopName: sanitizeString(updates.shopName, 100) || 'Toko Percetakan',
      tagline: sanitizeString(updates.tagline, 140),
      address: sanitizeString(updates.address, 300),
      phone: sanitizeString(updates.phone, 40),
      ownerName: sanitizeString(updates.ownerName, 100),
      bankInfo: sanitizeString(updates.bankInfo, 300),
      invoiceFooter: sanitizeString(updates.invoiceFooter, 300),
      logoDataUrl: (updates.logoDataUrl || '').slice(0, 150000),
      accentColor: cleanAccent,
      invoicePrefix: sanitizeString(updates.invoicePrefix, 16) || 'INV',
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, payload);
      notify('Identitas toko berhasil disimpan & diterapkan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shopProfiles/${user.uid}`);
    }
  };

  const saveProduct = async (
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
  ): Promise<string> => {
    if (!user) return '';
    const cleanComponents = (data.hppComponents || []).slice(0, 20).map((c) => ({
      label: sanitizeString(c.label, 80) || 'Komponen',
      amount: Math.max(0, Number(c.amount) || 0),
      mode: c.mode === 'fixed' ? 'fixed' : 'per_unit',
    }));

    const base = {
      name: sanitizeString(data.name, 120) || 'Produk Baru',
      division: data.division,
      unit: sanitizeString(data.unit, 30) || 'pcs',
      sellPrice: Math.max(0, Math.min(1_000_000_000, Number(data.sellPrice) || 0)),
      hppUnit: Math.max(0, Math.min(1_000_000_000, Number(data.hppUnit) || 0)),
      hppComponents: cleanComponents,
      notes: sanitizeString(data.notes, 300),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'products', editingId), base);
        notify('Produk berhasil diperbarui.');
        return editingId;
      } else {
        const ref = await addDoc(collection(db, 'products'), {
          ownerId: user.uid,
          ...base,
          createdAt: serverTimestamp(),
        });
        notify('Produk berhasil ditambahkan ke katalog.');
        return ref.id;
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `products/${editingId}` : 'products'
      );
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      notify('Produk dihapus dari katalog.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const computeOrderTotals = (items: OrderItem[], discount: number, paidAmount: number) => {
    const sourceItems = items && items.length > 0
      ? items
      : [{ productId: '', name: 'Item', notes: '', qty: 1, unit: 'pcs', price: 0, hppUnit: 0, subtotal: 0 }];
    const cleanItems = sourceItems.slice(0, 30).map((it) => {
      const qty = Math.max(1, Number(it.qty) || 1);
      const price = Math.max(0, Math.min(1_000_000_000, Number(it.price) || 0));
      const hppUnit = Math.max(0, Math.min(1_000_000_000, Number(it.hppUnit) || 0));
      return {
        productId: sanitizeString(it.productId || '', 128),
        name: sanitizeString(it.name, 200) || 'Item',
        notes: sanitizeString(it.notes || '', 300),
        qty,
        unit: sanitizeString(it.unit, 30) || 'pcs',
        price,
        hppUnit,
        subtotal: Math.round(qty * price),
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
  };

  const ALLOWED_TX_DOC_KEYS = new Set([
    'ownerId', 'type', 'division', 'expenseGroup', 'category', 'description',
    'amount', 'paymentMethod', 'date', 'referenceType', 'referenceId',
    'createdAt', 'updatedAt',
  ]);

  const syncHppCashTransactions = (
    batch: ReturnType<typeof writeBatch>,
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
    },
    serverTxSnapshots?: Map<string, Record<string, unknown> | null>
  ) => {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayISO();
    const linked = transactions.filter(
      (t) => t.referenceType === 'hpp' && t.referenceId === hppId
    );
    const labelClean = sanitizeString(params.label, 140) || 'Produksi';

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

    const createTxInBatch = (slot: (typeof slots)[number], method: PaymentMethod) => {
      const txRef = doc(collection(db, 'transactions'));
      batch.set(txRef, {
        ownerId: uid,
        type: 'pengeluaran',
        division: params.division,
        expenseGroup: slot.group,
        category: slot.category,
        description: slot.description,
        amount: slot.amount,
        paymentMethod: method,
        date: validDate,
        referenceType: 'hpp',
        referenceId: hppId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    };

    const matchedIds = new Set<string>();
    for (const slot of slots) {
      const existingForSlot = linked.filter((t) => t.expenseGroup === slot.group);
      existingForSlot.forEach((t) => matchedIds.add(t.id));

      if (params.syncToCash && slot.amount > 0) {
        const primary = existingForSlot[0];
        if (primary) {
          const safePrimaryMethod: PaymentMethod =
            primary.paymentMethod === 'tunai' || primary.paymentMethod === 'qris'
              ? primary.paymentMethod
              : primary.paymentMethod === 'transfer'
                ? 'transfer'
                : params.paymentMethod || 'tunai';

          if (serverTxSnapshots && serverTxSnapshots.has(primary.id)) {
            const serverData = serverTxSnapshots.get(primary.id);
            if (!serverData || serverData.ownerId !== uid) {
              createTxInBatch(slot, safePrimaryMethod);
            } else if (
              ('referenceType' in serverData && serverData.referenceType !== 'hpp') ||
              ('referenceId' in serverData && serverData.referenceId !== hppId)
            ) {
              batch.delete(doc(db, 'transactions', primary.id));
              createTxInBatch(slot, safePrimaryMethod);
            } else {
              const txCleanup: Record<string, unknown> = {};
              for (const k of Object.keys(serverData)) {
                if (!ALLOWED_TX_DOC_KEYS.has(k)) {
                  txCleanup[k] = deleteField();
                }
              }
              const txUpdatePayload: Record<string, unknown> = {
                type: 'pengeluaran',
                division: params.division,
                expenseGroup: slot.group,
                category: slot.category,
                description: slot.description,
                amount: slot.amount,
                paymentMethod: safePrimaryMethod,
                date: validDate,
                ...txCleanup,
                updatedAt: serverTimestamp(),
              };
              if (!('referenceType' in serverData)) txUpdatePayload.referenceType = 'hpp';
              if (!('referenceId' in serverData)) txUpdatePayload.referenceId = hppId;
              if (!hasValidFirestoreTimestamp(serverData.createdAt)) {
                txUpdatePayload.createdAt = serverTimestamp();
              }
              batch.update(doc(db, 'transactions', primary.id), txUpdatePayload);
            }
          } else {
            const primaryRaw = primary as unknown as Record<string, unknown>;
            const rawTxKeys = rawTxKeysRef.current.get(primary.id);
            const hasValidCreated = Boolean(
              hasValidFirestoreTimestamp(primaryRaw.createdAt) || primaryRaw.createdAt === null
            );
            const txCleanup: Record<string, unknown> = {};
            for (const k of rawTxKeys ? Array.from(rawTxKeys) : Object.keys(primaryRaw)) {
              if (!ALLOWED_TX_DOC_KEYS.has(k) && (rawTxKeys || k !== 'id')) {
                txCleanup[k] = deleteField();
              }
            }
            batch.update(doc(db, 'transactions', primary.id), {
              type: 'pengeluaran',
              division: params.division,
              expenseGroup: slot.group,
              category: slot.category,
              description: slot.description,
              amount: slot.amount,
              paymentMethod: safePrimaryMethod,
              date: validDate,
              ...txCleanup,
              ...(hasValidCreated ? {} : { createdAt: serverTimestamp() }),
              updatedAt: serverTimestamp(),
            });
          }

          for (const extra of existingForSlot.slice(1)) {
            if (!serverTxSnapshots || serverTxSnapshots.get(extra.id)) {
              batch.delete(doc(db, 'transactions', extra.id));
            }
          }
        } else {
          createTxInBatch(slot, params.paymentMethod || 'tunai');
        }
      } else {
        for (const t of existingForSlot) {
          if (!serverTxSnapshots || serverTxSnapshots.get(t.id)) {
            batch.delete(doc(db, 'transactions', t.id));
          }
        }
      }
    }

    // Remove any orphaned hpp transactions for this record outside the 3 groups
    for (const t of linked) {
      if (!matchedIds.has(t.id) && (!serverTxSnapshots || serverTxSnapshots.get(t.id))) {
        batch.delete(doc(db, 'transactions', t.id));
      }
    }
  };

  const buildSanitizedHppFields = (
    data: {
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
    }
  ) => {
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
    const cleanComponents = (data.hppComponents || []).slice(0, 20).map((c) => ({
      label: sanitizeString(c.label, 80) || 'Komponen',
      amount: Math.max(0, Math.min(1_000_000_000, Math.round(Number(c.amount) || 0))),
      mode: c.mode === 'fixed' ? ('fixed' as const) : ('per_unit' as const),
    }));
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(data.recordDate) ? data.recordDate : todayISO();

    return {
      sourceType: data.sourceType,
      orderId: data.sourceType === 'manual' ? '' : sanitizeString(data.orderId, 128),
      invoiceNumber: sanitizeString(data.invoiceNumber, 40),
      customerName: sanitizeString(data.customerName, 120),
      division: data.division,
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
      updatedAt: serverTimestamp(),
    };
  };

  const createOrder = async (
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
  ): Promise<string> => {
    if (!user) return '';
    const {
      cleanItems,
      safeDiscount,
      totalAmount,
      totalHpp,
      safePaid,
      remainingAmount,
      paymentStatus,
    } = computeOrderTotals(data.items, data.discount, data.paidAmount);

    const orderDate = /^\d{4}-\d{2}-\d{2}$/.test(data.orderDate) ? data.orderDate : todayISO();
    const deadlineDate = /^\d{4}-\d{2}-\d{2}$/.test(data.deadlineDate) ? data.deadlineDate : '';
    const cleanInvoice = sanitizeString(data.invoiceNumber, 40) || `INV-${Date.now()}`;
    const cleanCustomer = sanitizeString(data.customerName, 120) || 'Pelanggan Umum';

    const orderRef = doc(collection(db, 'orders'));
    const batch = writeBatch(db);

    const orderPayload: Record<string, unknown> = {
      ownerId: user.uid,
      invoiceNumber: cleanInvoice,
      customerName: cleanCustomer,
      customerPhone: sanitizeString(data.customerPhone, 40),
      division: data.division,
      orderDate,
      deadlineDate,
      items: cleanItems,
      discount: safeDiscount,
      totalAmount,
      totalHpp,
      paidAmount: safePaid,
      remainingAmount,
      paymentStatus,
      productionStatus: data.productionStatus,
      paymentMethod: data.paymentMethod,
      notes: sanitizeString(data.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (data.shirtSpec && data.shirtSpec.enabled) {
      orderPayload.shirtSpec = sanitizeShirtSpec(data.shirtSpec);
    }

    batch.set(orderRef, orderPayload);

    if (autoLogCash && safePaid > 0) {
      const txRef = doc(collection(db, 'transactions'));
      batch.set(txRef, {
        ownerId: user.uid,
        type: 'pemasukan',
        division: data.division,
        expenseGroup: 'penjualan',
        category: data.division === 'sablon' ? 'Order Sablon' : 'Order Percetakan',
        description: sanitizeString(
          `${paymentStatus === 'lunas' ? 'Pelunasan' : 'DP'} ${cleanInvoice} — ${cleanCustomer}`,
          250
        ),
        amount: safePaid,
        paymentMethod: data.paymentMethod,
        date: orderDate,
        referenceType: 'order',
        referenceId: orderRef.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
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
      const hppRef = doc(collection(db, 'hppRecords'));
      const hppFields = buildSanitizedHppFields({
        sourceType: 'order',
        orderId: orderRef.id,
        invoiceNumber: cleanInvoice,
        customerName: cleanCustomer,
        division: data.division,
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

      batch.set(hppRef, {
        ownerId: user.uid,
        ...hppFields,
        createdAt: serverTimestamp(),
      });

      if (syncHppToCash) {
        syncHppCashTransactions(batch, user.uid, hppRef.id, {
          syncToCash: true,
          division: data.division,
          date: orderDate,
          label: `${cleanInvoice} (${cleanCustomer}) — ${itemSummary}`,
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          paymentMethod: 'tunai',
        });
      }
    }

    try {
      await batch.commit();
      notify(
        hasCostInput
          ? 'Order disimpan & otomatis masuk ke Riwayat HPP + Buku Kas.'
          : autoLogCash && safePaid > 0
            ? 'Order disimpan & pembayaran otomatis dicatat ke Buku Kas.'
            : 'Order baru berhasil disimpan (HPP bisa dilengkapi di Riwayat HPP).'
      );
      return orderRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderRef.id}`);
    }
  };

  const updateOrder = async (
    id: string,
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
  ) => {
    if (!user) return;
    const existingOrder = orders.find((o) => o.id === id);
    const {
      cleanItems,
      safeDiscount,
      totalAmount,
      totalHpp,
      safePaid,
      remainingAmount,
      paymentStatus,
    } = computeOrderTotals(data.items, data.discount, data.paidAmount);

    const orderDate = /^\d{4}-\d{2}-\d{2}$/.test(data.orderDate) ? data.orderDate : todayISO();
    const deadlineDate = /^\d{4}-\d{2}-\d{2}$/.test(data.deadlineDate) ? data.deadlineDate : '';
    const cleanCustomer = sanitizeString(data.customerName, 120) || 'Pelanggan Umum';
    const cleanInvoice =
      sanitizeString(data.invoiceNumber ?? existingOrder?.invoiceNumber ?? '', 40) ||
      sanitizeString(existingOrder?.invoiceNumber || '', 40) ||
      `INV-${Date.now()}`;
    const validDivision: Division = data.division === 'percetakan' ? 'percetakan' : 'sablon';
    const validPaymentMethod: PaymentMethod =
      data.paymentMethod === 'tunai' || data.paymentMethod === 'qris' ? data.paymentMethod : 'transfer';
    const validProductionStatus: ProductionStatus =
      data.productionStatus === 'proses' ||
      data.productionStatus === 'selesai' ||
      data.productionStatus === 'diambil'
        ? data.productionStatus
        : 'antrean';

    const updatePayload: Record<string, unknown> = {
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
      updatedAt: serverTimestamp(),
    };

    const rawKeys = rawOrderKeysRef.current.get(id);
    if (data.shirtSpec) {
      updatePayload.shirtSpec = sanitizeShirtSpec(data.shirtSpec);
    } else if (rawKeys?.has('shirtSpec') || existingOrder?.shirtSpec !== undefined) {
      updatePayload.shirtSpec = deleteField();
    }

    if (rawKeys) {
      for (const k of rawKeys) {
        if (!ALLOWED_ORDER_DOC_KEYS.has(k)) {
          updatePayload[k] = deleteField();
        }
      }
    }

    if (!existingOrder || !hasValidFirestoreTimestamp(existingOrder.createdAt)) {
      try {
        const serverSnap = await getDocFromServer(doc(db, 'orders', id));
        if (serverSnap.exists()) {
          const serverData = serverSnap.data() as Record<string, unknown>;
          for (const k of Object.keys(serverData)) {
            if (!ALLOWED_ORDER_DOC_KEYS.has(k)) {
              updatePayload[k] = deleteField();
            }
          }
          if (!data.shirtSpec) {
            if ('shirtSpec' in serverData) {
              updatePayload.shirtSpec = deleteField();
            } else {
              delete updatePayload.shirtSpec;
            }
          }
          if (!hasValidFirestoreTimestamp(serverData.createdAt)) {
            updatePayload.createdAt = serverTimestamp();
          } else {
            delete updatePayload.createdAt;
          }
        }
      } catch {
        // Fallback: only add createdAt if key was literally absent in raw doc
        if (rawKeys && !rawKeys.has('createdAt')) {
          updatePayload.createdAt = serverTimestamp();
        }
      }
    }

    await runOrderUpdateWithReconcile(
      id,
      updatePayload,
      'updateOrder',
      data.shirtSpec !== undefined,
      existingOrder
    );

    const existingPaid = Math.round(Number(existingOrder?.paidAmount) || 0);
    const paidDelta = Math.round(safePaid - existingPaid);
    const existingHpp = hppRecords.find((h) => h.orderId === id);
    const boronganCost =
      hppOptions?.boronganCost !== undefined
        ? Math.max(0, Math.round(Number(hppOptions.boronganCost) || 0))
        : existingHpp?.boronganCost || 0;
    const otherCost =
      hppOptions?.otherCost !== undefined
        ? Math.max(0, Math.round(Number(hppOptions.otherCost) || 0))
        : existingHpp?.otherCost || 0;
    const syncToCash =
      hppOptions?.syncHppToCash !== undefined
        ? hppOptions.syncHppToCash
        : existingHpp
          ? existingHpp.syncToCash
          : true;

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

    const shouldSyncHpp = Boolean(existingHpp || totalHpp > 0 || boronganCost > 0 || otherCost > 0);
    const shouldLogPaidIncrease = Boolean(
      hppOptions?.logPaidIncreaseToCash && existingOrder && paidDelta > 0
    );

    if (shouldSyncHpp || shouldLogPaidIncrease) {
      const stableHppId = existingHpp ? existingHpp.id : doc(collection(db, 'hppRecords')).id;
      const secondaryPath = shouldSyncHpp ? `hppRecords/${stableHppId}` : 'transactions';

      const buildSecondaryBatch = (
        serverHppSnap?: Record<string, unknown> | null,
        serverTxMap?: Map<string, Record<string, unknown> | null>
      ) => {
        const secondaryBatch = writeBatch(db);

        if (shouldLogPaidIncrease) {
          const txRef = doc(collection(db, 'transactions'));
          secondaryBatch.set(txRef, {
            ownerId: user.uid,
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
            referenceId: id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (shouldSyncHpp) {
          const hppFields = buildSanitizedHppFields({
            sourceType: 'order',
            orderId: id,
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

          if (existingHpp && serverHppSnap !== null) {
            if (serverHppSnap) {
              const hppCleanup: Record<string, unknown> = {};
              for (const k of Object.keys(serverHppSnap)) {
                if (!ALLOWED_HPP_DOC_KEYS.has(k)) {
                  hppCleanup[k] = deleteField();
                }
              }
              secondaryBatch.update(doc(db, 'hppRecords', existingHpp.id), {
                ...hppFields,
                ...hppCleanup,
                ...(hasValidFirestoreTimestamp(serverHppSnap.createdAt)
                  ? {}
                  : { createdAt: serverTimestamp() }),
              });
            } else {
              const rawHppKeys = rawHppKeysRef.current.get(existingHpp.id);
              const existingHppRaw = existingHpp as unknown as Record<string, unknown>;
              const hppCleanup: Record<string, unknown> = {};
              for (const k of rawHppKeys ? Array.from(rawHppKeys) : Object.keys(existingHppRaw)) {
                if (!ALLOWED_HPP_DOC_KEYS.has(k) && (rawHppKeys || k !== 'id')) {
                  hppCleanup[k] = deleteField();
                }
              }
              const hasValidHppCreatedAt = Boolean(
                hasValidFirestoreTimestamp(existingHppRaw.createdAt) || existingHppRaw.createdAt === null
              );
              secondaryBatch.update(doc(db, 'hppRecords', existingHpp.id), {
                ...hppFields,
                ...hppCleanup,
                ...(hasValidHppCreatedAt ? {} : { createdAt: serverTimestamp() }),
              });
            }
          } else {
            const createHppId = existingHpp && serverHppSnap === null
              ? existingHpp.id
              : stableHppId;
            secondaryBatch.set(doc(db, 'hppRecords', createHppId), {
              ownerId: user.uid,
              ...hppFields,
              createdAt: serverTimestamp(),
            });
          }

          syncHppCashTransactions(
            secondaryBatch,
            user.uid,
            stableHppId,
            {
              syncToCash,
              division: validDivision,
              date: orderDate,
              label: `${cleanInvoice} (${cleanCustomer}) — ${itemSummary}`,
              hppTotal: totalHpp,
              boronganCost,
              otherCost,
              paymentMethod: 'tunai',
            },
            serverTxMap
          );
        }

        return secondaryBatch;
      };

      try {
        await buildSecondaryBatch().commit();
      } catch (firstSecondaryErr) {
        try {
          let serverHppData: Record<string, unknown> | null | undefined;
          if (existingHpp) {
            const hppSnap = await getDocFromServer(doc(db, 'hppRecords', existingHpp.id));
            serverHppData = hppSnap.exists() ? (hppSnap.data() as Record<string, unknown>) : null;
          }
          const linkedHppTxs = transactions.filter(
            (t) => t.referenceType === 'hpp' && t.referenceId === stableHppId
          );
          const serverTxMap = new Map<string, Record<string, unknown> | null>();
          await Promise.all(
            linkedHppTxs.map(async (tx) => {
              try {
                const txSnap = await getDocFromServer(doc(db, 'transactions', tx.id));
                serverTxMap.set(
                  tx.id,
                  txSnap.exists() ? (txSnap.data() as Record<string, unknown>) : null
                );
              } catch {
                serverTxMap.set(tx.id, null);
              }
            })
          );
          await buildSecondaryBatch(serverHppData, serverTxMap).commit();
        } catch (retrySecondaryErr) {
          console.error(
            'Secondary HPP/Cash batch retry failed:',
            JSON.stringify({ orderId: id, stableHppId, secondaryPath })
          );
          handleFirestoreError(retrySecondaryErr || firstSecondaryErr, OperationType.UPDATE, secondaryPath);
        }
      }
    }

    notify('Order & data HPP terkait berhasil diperbarui.');
  };

  const ALLOWED_HPP_DOC_KEYS = new Set([
    'ownerId', 'sourceType', 'orderId', 'invoiceNumber', 'customerName',
    'division', 'recordDate', 'itemName', 'qty', 'unit',
    'sellPriceTotal', 'hppUnit', 'hppTotal', 'boronganCost', 'otherCost',
    'grossProfit', 'netProfit', 'hppComponents', 'syncToCash', 'notes',
    'createdAt', 'updatedAt',
  ]);

  const ALLOWED_ORDER_DOC_KEYS = new Set([
    'ownerId', 'invoiceNumber', 'customerName', 'customerPhone', 'division',
    'orderDate', 'deadlineDate', 'items', 'discount', 'totalAmount', 'totalHpp',
    'paidAmount', 'remainingAmount', 'paymentStatus', 'productionStatus',
    'paymentMethod', 'notes', 'shirtSpec', 'createdAt', 'updatedAt',
  ]);

  const ALLOWED_SHIRT_SPEC_KEYS = new Set([
    'enabled', 'orderTitle', 'material', 'shirtColor', 'shirtColorHex',
    'inkType', 'pola', 'frontDesignSize', 'backDesignSize',
    'mockupDisplayMode', 'frontMockupDataUrl', 'backMockupDataUrl',
    'swatchColors', 'sizeMatrix', 'sablonNotes', 'sewingNotes', 'finishingNotes',
    'garmentStyle', 'sleeveColorHex', 'frontPlacement', 'backPlacement',
  ]);

  const hasValidFirestoreTimestamp = (val: unknown): boolean =>
    Boolean(
      val &&
        typeof val === 'object' &&
        typeof (val as { toDate?: unknown }).toDate === 'function'
    );

  const needsOrderBackfill = (order?: Order): boolean => {
    if (!order) return false;
    const raw = order as unknown as Record<string, unknown>;
    const rawKeys = rawOrderKeysRef.current.get(order.id);
    if (rawKeys) {
      for (const k of rawKeys) {
        if (!ALLOWED_ORDER_DOC_KEYS.has(k)) return true;
      }
      if (!rawKeys.has('createdAt')) return true;
    } else {
      if (Object.keys(raw).some((k) => k !== 'id' && !ALLOWED_ORDER_DOC_KEYS.has(k))) return true;
    }
    if (raw.createdAt !== null && !hasValidFirestoreTimestamp(raw.createdAt)) return true;

    const validDeadline =
      typeof order.deadlineDate === 'string' &&
      (order.deadlineDate.length === 0 || /^\d{4}-\d{2}-\d{2}$/.test(order.deadlineDate));
    const isBoundedNum = (n: unknown, max: number) =>
      typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;

    const missingOrInvalidRequired =
      typeof order.invoiceNumber !== 'string' ||
      order.invoiceNumber.trim().length === 0 ||
      order.invoiceNumber.length > 40 ||
      typeof order.customerName !== 'string' ||
      order.customerName.trim().length === 0 ||
      order.customerName.length > 120 ||
      typeof order.customerPhone !== 'string' ||
      order.customerPhone.length > 40 ||
      (order.division !== 'percetakan' && order.division !== 'sablon') ||
      !/^\d{4}-\d{2}-\d{2}$/.test(order.orderDate || '') ||
      !validDeadline ||
      !Array.isArray(order.items) ||
      order.items.length === 0 ||
      order.items.length > 30 ||
      !order.items[0] ||
      typeof order.items[0] !== 'object' ||
      !isBoundedNum(order.discount, 1_000_000_000) ||
      !isBoundedNum(order.totalAmount, 10_000_000_000) ||
      !isBoundedNum(order.totalHpp, 10_000_000_000) ||
      !isBoundedNum(order.paidAmount, 10_000_000_000) ||
      !isBoundedNum(order.remainingAmount, 10_000_000_000) ||
      !['belum_bayar', 'dp', 'lunas'].includes(order.paymentStatus) ||
      !['antrean', 'proses', 'selesai', 'diambil'].includes(order.productionStatus) ||
      !['tunai', 'transfer', 'qris'].includes(order.paymentMethod) ||
      typeof order.notes !== 'string' ||
      order.notes.length > 500;

    if (missingOrInvalidRequired) return true;
    if ('shirtSpec' in raw && raw.shirtSpec === null) return true;
    if (order.shirtSpec) {
      const s = order.shirtSpec;
      const sRaw = s as unknown as Record<string, unknown>;
      if (Object.keys(sRaw).some((k) => !ALLOWED_SHIRT_SPEC_KEYS.has(k))) return true;
      if (
        typeof s.enabled !== 'boolean' ||
        typeof s.orderTitle !== 'string' ||
        s.orderTitle.length > 100 ||
        typeof s.material !== 'string' ||
        s.material.length > 80 ||
        typeof s.shirtColor !== 'string' ||
        s.shirtColor.length > 80 ||
        !/^#[0-9a-fA-F]{6}$/.test(s.shirtColorHex || '') ||
        typeof s.inkType !== 'string' ||
        s.inkType.length > 80 ||
        !['T-SHIRT', 'RAGLAN', '3/4', 'B', 'C'].includes(s.pola) ||
        typeof s.frontDesignSize !== 'string' ||
        s.frontDesignSize.length > 60 ||
        typeof s.backDesignSize !== 'string' ||
        s.backDesignSize.length > 60 ||
        (s.mockupDisplayMode !== 'template_overlay' && s.mockupDisplayMode !== 'uploaded_mockup') ||
        typeof s.frontMockupDataUrl !== 'string' ||
        s.frontMockupDataUrl.length > 330000 ||
        typeof s.backMockupDataUrl !== 'string' ||
        s.backMockupDataUrl.length > 330000 ||
        !Array.isArray(s.swatchColors) ||
        s.swatchColors.length > 20 ||
        (s.swatchColors.length > 0 && (typeof s.swatchColors[0] !== 'string' || s.swatchColors[0].length > 7)) ||
        !Array.isArray(s.sizeMatrix) ||
        s.sizeMatrix.length > 12 ||
        (s.sizeMatrix.length > 0 && (!s.sizeMatrix[0] || typeof s.sizeMatrix[0] !== 'object')) ||
        typeof s.sablonNotes !== 'string' ||
        s.sablonNotes.length > 600 ||
        typeof s.sewingNotes !== 'string' ||
        s.sewingNotes.length > 300 ||
        typeof s.finishingNotes !== 'string' ||
        s.finishingNotes.length > 300 ||
        (s.garmentStyle !== undefined && !['pendek', 'panjang', 'raglan', 'oversize', 'hoodie', 'polo'].includes(s.garmentStyle)) ||
        (s.sleeveColorHex !== undefined && !/^#[0-9a-fA-F]{6}$/.test(s.sleeveColorHex))
      ) {
        return true;
      }
      const isValidPlacementObj = (p: unknown): boolean => {
        if (!p || typeof p !== 'object') return false;
        const po = p as Record<string, unknown>;
        const keys = Object.keys(po);
        return (
          keys.length === 3 &&
          keys.includes('x') &&
          keys.includes('y') &&
          keys.includes('scale') &&
          typeof po.x === 'number' && po.x >= 0 && po.x <= 100 &&
          typeof po.y === 'number' && po.y >= 0 && po.y <= 100 &&
          typeof po.scale === 'number' && po.scale >= 10 && po.scale <= 100
        );
      };
      if (s.frontPlacement !== undefined && !isValidPlacementObj(s.frontPlacement)) return true;
      if (s.backPlacement !== undefined && !isValidPlacementObj(s.backPlacement)) return true;
    }
    return false;
  };

  const buildOrderBackfillPayload = (
    order: Order,
    serverData?: Record<string, unknown>
  ): Record<string, unknown> => {
    const totals = computeOrderTotals(order.items || [], order.discount || 0, order.paidAmount || 0);
    const validDiv: Division = order.division === 'percetakan' ? 'percetakan' : 'sablon';
    const validOrderDate = /^\d{4}-\d{2}-\d{2}$/.test(order.orderDate || '') ? order.orderDate : todayISO();
    const validDeadline = /^\d{4}-\d{2}-\d{2}$/.test(order.deadlineDate || '') ? order.deadlineDate : '';
    const validProd: ProductionStatus =
      order.productionStatus === 'proses' ||
      order.productionStatus === 'selesai' ||
      order.productionStatus === 'diambil'
        ? order.productionStatus
        : 'antrean';
    const validMethod: PaymentMethod =
      order.paymentMethod === 'tunai' || order.paymentMethod === 'qris' ? order.paymentMethod : 'transfer';
    const payload: Record<string, unknown> = {
      invoiceNumber: sanitizeString(order.invoiceNumber || '', 40) || `INV-${Date.now()}`,
      customerName: sanitizeString(order.customerName || '', 120) || 'Pelanggan Umum',
      customerPhone: sanitizeString(order.customerPhone || '', 40),
      division: validDiv,
      orderDate: validOrderDate,
      deadlineDate: validDeadline,
      items: totals.cleanItems,
      discount: totals.safeDiscount,
      totalAmount: totals.totalAmount,
      totalHpp: totals.totalHpp,
      paidAmount: totals.safePaid,
      remainingAmount: totals.remainingAmount,
      paymentStatus: totals.paymentStatus,
      productionStatus: validProd,
      paymentMethod: validMethod,
      notes: sanitizeString(order.notes || '', 500),
      updatedAt: serverTimestamp(),
    };

    const raw = serverData || (order as unknown as Record<string, unknown>);
    const knownKeys = serverData
      ? Object.keys(serverData)
      : Array.from(rawOrderKeysRef.current.get(order.id) || Object.keys(raw).filter((k) => k !== 'id'));

    if (order.shirtSpec && typeof order.shirtSpec === 'object') {
      payload.shirtSpec = sanitizeShirtSpec(order.shirtSpec);
    } else if (knownKeys.includes('shirtSpec')) {
      payload.shirtSpec = deleteField();
    }

    for (const k of knownKeys) {
      if (!ALLOWED_ORDER_DOC_KEYS.has(k)) {
        payload[k] = deleteField();
      }
    }

    const createdCandidate = serverData ? serverData.createdAt : raw.createdAt;
    if (serverData) {
      if (!hasValidFirestoreTimestamp(createdCandidate)) {
        payload.createdAt = serverTimestamp();
      }
    } else if (createdCandidate !== null && !hasValidFirestoreTimestamp(createdCandidate)) {
      payload.createdAt = serverTimestamp();
    }
    return payload;
  };

  const logNonPiiOrderDiag = (
    caller: string,
    orderId: string,
    payload: Record<string, unknown>,
    serverData?: Record<string, unknown>
  ) => {
    try {
      const sSpec =
        payload.shirtSpec && typeof payload.shirtSpec === 'object' && 'enabled' in (payload.shirtSpec as object)
          ? (payload.shirtSpec as ShirtProductionSpec)
          : undefined;
      console.error(
        'Order update permission diagnostic:',
        JSON.stringify({
          caller,
          orderId,
          uidMatch: serverData ? serverData.ownerId === user?.uid : 'unknown',
          payloadKeys: Object.keys(payload),
          serverKeys: serverData ? Object.keys(serverData) : null,
          serverHasCreatedAt: serverData ? 'createdAt' in serverData : null,
          serverCreatedAtValid: serverData ? hasValidFirestoreTimestamp(serverData.createdAt) : null,
          incomingCreatedAtProvided: 'createdAt' in payload,
          itemsLen: Array.isArray(payload.items) ? payload.items.length : null,
          hasShirtSpec: Boolean(sSpec),
          shirtSpecDiag: sSpec
            ? {
                keys: Object.keys(sSpec),
                garmentStyle: sSpec.garmentStyle,
                pola: sSpec.pola,
                shirtColorHex: sSpec.shirtColorHex,
                sleeveColorHex: sSpec.sleeveColorHex,
                frontLen: sSpec.frontMockupDataUrl?.length || 0,
                backLen: sSpec.backMockupDataUrl?.length || 0,
                swatchCount: sSpec.swatchColors?.length || 0,
                sizeRows: sSpec.sizeMatrix?.length || 0,
                frontPlacement: sSpec.frontPlacement,
                backPlacement: sSpec.backPlacement,
              }
            : null,
        })
      );
    } catch {
      // ignore diagnostic serialization errors
    }
  };

  const runOrderUpdateWithReconcile = async (
    orderId: string,
    initialPayload: Record<string, unknown>,
    caller: string,
    hasShirtSpecInput: boolean,
    fallbackOrder?: Order
  ) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), initialPayload);
      return;
    } catch (firstErr) {
      let serverData: Record<string, unknown> | undefined;
      try {
        const serverSnap = await getDocFromServer(doc(db, 'orders', orderId));
        if (serverSnap.exists()) {
          serverData = serverSnap.data() as Record<string, unknown>;
          const serverOrderObj: Order = {
            ...(serverData as Omit<Order, 'id'>),
            id: orderId,
          };
          const baseReconcile = buildOrderBackfillPayload(
            fallbackOrder ? { ...serverOrderObj, ...fallbackOrder, id: orderId } : serverOrderObj,
            serverData
          );
          const reconciled: Record<string, unknown> = {
            ...baseReconcile,
            ...initialPayload,
            updatedAt: serverTimestamp(),
          };
          for (const k of Object.keys(serverData)) {
            if (!ALLOWED_ORDER_DOC_KEYS.has(k)) {
              reconciled[k] = deleteField();
            }
          }
          if (!hasShirtSpecInput) {
            if ('shirtSpec' in serverData) {
              reconciled.shirtSpec = deleteField();
            } else {
              delete reconciled.shirtSpec;
            }
          }
          if (hasValidFirestoreTimestamp(serverData.createdAt)) {
            delete reconciled.createdAt;
          } else {
            reconciled.createdAt = serverTimestamp();
          }
          await updateDoc(doc(db, 'orders', orderId), reconciled);
          return;
        }
      } catch (retryErr) {
        logNonPiiOrderDiag(caller, orderId, initialPayload, serverData);
        handleFirestoreError(retryErr, OperationType.UPDATE, `orders/${orderId}`);
      }
      logNonPiiOrderDiag(caller, orderId, initialPayload, serverData);
      handleFirestoreError(firstErr, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const recordOrderPayment = async (
    order: Order,
    addedPayment: number,
    method: PaymentMethod,
    paymentDate: string,
    autoLogCash: boolean
  ) => {
    if (!user) return;
    const totalAmt = Math.max(0, Math.round(Number(order.totalAmount) || 0));
    const currentPaid = Math.max(0, Math.round(Number(order.paidAmount) || 0));
    const currentRem = Math.max(0, Math.round(Number(order.remainingAmount) || Math.max(0, totalAmt - currentPaid)));
    const pay = Math.max(0, Math.min(currentRem, Math.round(Number(addedPayment) || 0)));
    if (pay <= 0) return;

    const newPaid = Math.min(totalAmt, currentPaid + pay);
    const newRemaining = Math.max(0, totalAmt - newPaid);
    const newStatus: PaymentStatus = newRemaining === 0 ? 'lunas' : 'dp';
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paymentDate) ? paymentDate : todayISO();
    const validMethod: PaymentMethod = method === 'tunai' || method === 'qris' ? method : 'transfer';

    const orderUpdate = needsOrderBackfill(order)
      ? {
          ...buildOrderBackfillPayload(order),
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          paymentStatus: newStatus,
          paymentMethod: validMethod,
          updatedAt: serverTimestamp(),
        }
      : {
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          paymentStatus: newStatus,
          paymentMethod: validMethod,
          updatedAt: serverTimestamp(),
        };

    await runOrderUpdateWithReconcile(
      order.id,
      orderUpdate,
      'recordOrderPayment',
      Boolean(order.shirtSpec),
      order
    );

    if (autoLogCash) {
      const validDiv: Division = order.division === 'percetakan' ? 'percetakan' : 'sablon';
      try {
        await addDoc(collection(db, 'transactions'), {
          ownerId: user.uid,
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'transactions');
      }
    }

    notify(
      newStatus === 'lunas'
        ? `Order ${order.invoiceNumber} kini LUNAS & tercatat di Buku Kas.`
        : `Pembayaran tambahan berhasil dicatat.`
    );
  };

  const updateOrderProductionStatus = async (orderId: string, status: ProductionStatus) => {
    const validStatus: ProductionStatus =
      status === 'proses' || status === 'selesai' || status === 'diambil' ? status : 'antrean';
    const existingOrder = orders.find((o) => o.id === orderId);
    const updateData =
      existingOrder && needsOrderBackfill(existingOrder)
        ? {
            ...buildOrderBackfillPayload(existingOrder),
            productionStatus: validStatus,
            updatedAt: serverTimestamp(),
          }
        : {
            productionStatus: validStatus,
            updatedAt: serverTimestamp(),
          };
    await runOrderUpdateWithReconcile(
      orderId,
      updateData,
      'updateOrderProductionStatus',
      Boolean(existingOrder?.shirtSpec),
      existingOrder
    );
    notify('Status produksi diperbarui.');
  };

  const deleteOrder = async (id: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', id));

    for (const tx of transactions) {
      if (tx.referenceType === 'order' && tx.referenceId === id) {
        batch.delete(doc(db, 'transactions', tx.id));
      }
    }

    const linkedHpps = hppRecords.filter((h) => h.orderId === id);
    for (const h of linkedHpps) {
      batch.delete(doc(db, 'hppRecords', h.id));
      for (const tx of transactions) {
        if (tx.referenceType === 'hpp' && tx.referenceId === h.id) {
          batch.delete(doc(db, 'transactions', tx.id));
        }
      }
    }

    try {
      await batch.commit();
      notify('Order & catatan terkait berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${id}`);
    }
  };

  const saveHppRecord = async (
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
  ): Promise<string> => {
    if (!user) return '';

    const linkedOrder =
      data.sourceType === 'order' && data.orderId
        ? orders.find((o) => o.id === data.orderId)
        : undefined;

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

    const targetRef = editingId
      ? doc(db, 'hppRecords', editingId)
      : doc(collection(db, 'hppRecords'));

    const label = fields.invoiceNumber
      ? `${fields.invoiceNumber}${fields.customerName ? ` (${fields.customerName})` : ''} — ${fields.itemName}`
      : `${fields.itemName}${fields.customerName ? ` (${fields.customerName})` : ''}`;

    const buildHppBatch = (
      serverHppData?: Record<string, unknown> | null,
      serverOrderData?: Record<string, unknown> | null,
      serverTxMap?: Map<string, Record<string, unknown> | null>
    ) => {
      const batch = writeBatch(db);

      if (editingId && serverHppData !== null) {
        if (serverHppData) {
          const hppCleanup: Record<string, unknown> = {};
          for (const k of Object.keys(serverHppData)) {
            if (!ALLOWED_HPP_DOC_KEYS.has(k)) {
              hppCleanup[k] = deleteField();
            }
          }
          batch.update(targetRef, {
            ...fields,
            ...hppCleanup,
            ...(hasValidFirestoreTimestamp(serverHppData.createdAt)
              ? {}
              : { createdAt: serverTimestamp() }),
          });
        } else {
          const existingHpp = hppRecords.find((h) => h.id === editingId);
          const rawHppKeys = rawHppKeysRef.current.get(editingId);
          const hppCleanup: Record<string, unknown> = {};
          if (existingHpp) {
            const rawHpp = existingHpp as unknown as Record<string, unknown>;
            for (const k of rawHppKeys ? Array.from(rawHppKeys) : Object.keys(rawHpp)) {
              if (!ALLOWED_HPP_DOC_KEYS.has(k) && (rawHppKeys || k !== 'id')) {
                hppCleanup[k] = deleteField();
              }
            }
            if (rawHpp.createdAt !== null && !hasValidFirestoreTimestamp(rawHpp.createdAt)) {
              hppCleanup.createdAt = serverTimestamp();
            }
          }
          batch.update(targetRef, { ...fields, ...hppCleanup });
        }
      } else {
        batch.set(targetRef, {
          ownerId: user.uid,
          ...fields,
          createdAt: serverTimestamp(),
        });
      }

      if (linkedOrder && serverOrderData !== null) {
        const orderQty = Math.max(
          1,
          (linkedOrder.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const unitHppForOrder = Math.round(fields.hppTotal / orderQty);
        if (serverOrderData) {
          const serverOrderObj: Order = {
            ...(serverOrderData as Omit<Order, 'id'>),
            id: linkedOrder.id,
          };
          const basePayload = buildOrderBackfillPayload(serverOrderObj, serverOrderData);
          const updatedItems = applyHppUnitToOrderItems(
            basePayload.items as OrderItem[],
            unitHppForOrder
          );
          batch.update(doc(db, 'orders', linkedOrder.id), {
            ...basePayload,
            items: updatedItems,
            totalHpp: fields.hppTotal,
            updatedAt: serverTimestamp(),
          });
        } else {
          const updatedItems = applyHppUnitToOrderItems(
            needsOrderBackfill(linkedOrder)
              ? (buildOrderBackfillPayload(linkedOrder).items as OrderItem[])
              : linkedOrder.items,
            unitHppForOrder
          );
          const linkedOrderUpdate = needsOrderBackfill(linkedOrder)
            ? {
                ...buildOrderBackfillPayload(linkedOrder),
                items: updatedItems,
                totalHpp: fields.hppTotal,
                updatedAt: serverTimestamp(),
              }
            : {
                items: updatedItems,
                totalHpp: fields.hppTotal,
                updatedAt: serverTimestamp(),
              };
          batch.update(doc(db, 'orders', linkedOrder.id), linkedOrderUpdate);
        }
      }

      syncHppCashTransactions(
        batch,
        user.uid,
        targetRef.id,
        {
          syncToCash: fields.syncToCash,
          division: fields.division,
          date: fields.recordDate,
          label,
          hppTotal: fields.hppTotal,
          boronganCost: fields.boronganCost,
          otherCost: fields.otherCost,
          paymentMethod: 'tunai',
        },
        serverTxMap
      );

      return batch;
    };

    try {
      await buildHppBatch().commit();
      notify(
        editingId
          ? 'Riwayat HPP & Buku Kas terkait berhasil diperbarui.'
          : 'HPP berhasil dicatat ke Riwayat HPP & disinkronkan.'
      );
      return targetRef.id;
    } catch (firstErr) {
      try {
        let serverHppData: Record<string, unknown> | null | undefined;
        if (editingId) {
          const hppSnap = await getDocFromServer(targetRef);
          serverHppData = hppSnap.exists() ? (hppSnap.data() as Record<string, unknown>) : null;
        }
        let serverOrderData: Record<string, unknown> | null | undefined;
        if (linkedOrder) {
          const ordSnap = await getDocFromServer(doc(db, 'orders', linkedOrder.id));
          serverOrderData = ordSnap.exists() ? (ordSnap.data() as Record<string, unknown>) : null;
        }
        const linkedHppTxs = transactions.filter(
          (t) => t.referenceType === 'hpp' && t.referenceId === targetRef.id
        );
        const serverTxMap = new Map<string, Record<string, unknown> | null>();
        await Promise.all(
          linkedHppTxs.map(async (tx) => {
            try {
              const txSnap = await getDocFromServer(doc(db, 'transactions', tx.id));
              serverTxMap.set(
                tx.id,
                txSnap.exists() ? (txSnap.data() as Record<string, unknown>) : null
              );
            } catch {
              serverTxMap.set(tx.id, null);
            }
          })
        );
        await buildHppBatch(serverHppData, serverOrderData, serverTxMap).commit();
        notify(
          editingId
            ? 'Riwayat HPP & Buku Kas terkait berhasil diperbarui.'
            : 'HPP berhasil dicatat ke Riwayat HPP & disinkronkan.'
        );
        return targetRef.id;
      } catch (retryErr) {
        handleFirestoreError(
          retryErr || firstErr,
          editingId ? OperationType.UPDATE : OperationType.CREATE,
          editingId ? `hppRecords/${editingId}` : 'hppRecords'
        );
      }
    }
  };

  const deleteHppRecord = async (record: HppRecord) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'hppRecords', record.id));

    for (const tx of transactions) {
      if (tx.referenceType === 'hpp' && tx.referenceId === record.id) {
        batch.delete(doc(db, 'transactions', tx.id));
      }
    }

    if (record.sourceType === 'order' && record.orderId) {
      const linkedOrder = orders.find((o) => o.id === record.orderId);
      if (linkedOrder) {
        const updatedItems = applyHppUnitToOrderItems(
          needsOrderBackfill(linkedOrder)
            ? (buildOrderBackfillPayload(linkedOrder).items as OrderItem[])
            : linkedOrder.items,
          0
        );
        const linkedOrderUpdate = needsOrderBackfill(linkedOrder)
          ? {
              ...buildOrderBackfillPayload(linkedOrder),
              items: updatedItems,
              totalHpp: 0,
              updatedAt: serverTimestamp(),
            }
          : {
              items: updatedItems,
              totalHpp: 0,
              updatedAt: serverTimestamp(),
            };
        batch.update(doc(db, 'orders', linkedOrder.id), linkedOrderUpdate);
      }
    }

    try {
      await batch.commit();
      notify('Catatan Riwayat HPP & pengeluaran kas terkait dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `hppRecords/${record.id}`);
    }
  };

  const saveTransaction = async (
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
  ) => {
    if (!user) return;
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : todayISO();
    const safeAmount = Math.max(1, Math.min(10_000_000_000, Math.round(Number(data.amount) || 0)));
    const group: ExpenseGroup = data.type === 'pemasukan' ? 'penjualan' : data.expenseGroup;

    const editableFields = {
      type: data.type,
      division: data.division,
      expenseGroup: group,
      category: sanitizeString(data.category, 80) || 'Umum',
      description: sanitizeString(data.description, 250) || 'Transaksi',
      amount: safeAmount,
      paymentMethod: data.paymentMethod,
      date: validDate,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'transactions', editingId), editableFields);
        notify('Transaksi kas diperbarui.');
      } else {
        await addDoc(collection(db, 'transactions'), {
          ownerId: user.uid,
          ...editableFields,
          referenceType: data.referenceType || 'manual',
          referenceId: sanitizeString(data.referenceId || '', 128),
          createdAt: serverTimestamp(),
        });
        notify('Transaksi kas berhasil dicatat.');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `transactions/${editingId}` : 'transactions'
      );
    }
  };

  const deleteTransaction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
      notify('Transaksi dihapus dari Buku Kas.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transactions/${id}`);
    }
  };

  const saveMaterial = async (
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
  ) => {
    if (!user) return;
    const fields = {
      name: sanitizeString(data.name, 120) || 'Bahan Baku',
      category: data.category,
      division: data.division,
      stock: Math.max(0, Math.min(10_000_000, Number(data.stock) || 0)),
      minStock: Math.max(0, Math.min(10_000_000, Number(data.minStock) || 0)),
      unit: sanitizeString(data.unit, 30) || 'pcs',
      lastBuyPrice: Math.max(0, Math.min(1_000_000_000, Number(data.lastBuyPrice) || 0)),
      supplier: sanitizeString(data.supplier, 120),
      notes: sanitizeString(data.notes, 300),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'materials', editingId), fields);
        notify('Data bahan baku diperbarui.');
      } else {
        await addDoc(collection(db, 'materials'), {
          ownerId: user.uid,
          ...fields,
          createdAt: serverTimestamp(),
        });
        notify('Bahan baku baru ditambahkan.');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `materials/${editingId}` : 'materials'
      );
    }
  };

  const adjustMaterialStock = async (
    material: Material,
    delta: number,
    unitBuyPrice: number,
    logExpense: boolean,
    paymentMethod: PaymentMethod,
    date: string
  ) => {
    if (!user) return;
    const newStock = Math.max(0, Number((material.stock + delta).toFixed(2)));
    const safePrice = Math.max(0, Number(unitBuyPrice) || material.lastBuyPrice || 0);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();

    const batch = writeBatch(db);
    batch.update(doc(db, 'materials', material.id), {
      stock: newStock,
      lastBuyPrice: delta > 0 ? safePrice : material.lastBuyPrice,
      updatedAt: serverTimestamp(),
    });

    const totalCost = Math.round(delta * safePrice);
    if (delta > 0 && logExpense && totalCost > 0) {
      const txRef = doc(collection(db, 'transactions'));
      batch.set(txRef, {
        ownerId: user.uid,
        type: 'pengeluaran',
        division: material.division,
        expenseGroup: 'bahan_baku',
        category: material.division === 'sablon' ? 'Bahan Baku Sablon' : 'Bahan Baku Percetakan',
        description: sanitizeString(
          `Restok ${material.name} (${delta} ${material.unit})`,
          250
        ),
        amount: totalCost,
        paymentMethod,
        date: validDate,
        referenceType: 'material',
        referenceId: material.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      notify(
        delta > 0
          ? logExpense && totalCost > 0
            ? 'Stok bertambah & pembelian bahan dicatat ke Buku Kas.'
            : 'Stok bahan berhasil ditambahkan.'
          : 'Pemakaian bahan berhasil dicatat.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `materials/${material.id}`);
    }
  };

  const importMaterialsFromReceipt = async (data: {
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
  }) => {
    if (!user || data.items.length === 0) return;

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : todayISO();
    const safeSupplier = sanitizeString(data.supplier, 120);
    const safeRef = sanitizeString(data.invoiceRef, 60);

    const batch = writeBatch(db);
    let totalCost = 0;
    let addedCount = 0;
    let updatedCount = 0;
    const divisionsUsed = new Set<Division>();
    const summaryNames: string[] = [];

    // Track running stock per existing material in case two rows match the same material
    const runningStockMap = new Map<string, number>();

    for (const item of data.items) {
      const safeQty = Math.max(0.1, Math.min(10_000_000, Number(item.qty) || 0));
      const safePrice = Math.max(0, Math.min(1_000_000_000, Math.round(Number(item.unitPrice) || 0)));
      const safeName = sanitizeString(item.name, 120) || 'Bahan Baku';
      const safeUnit = sanitizeString(item.unit, 30) || 'pcs';
      const safeNotes = sanitizeString(
        item.notes || (safeRef ? `Import ${data.sourceLabel} (${safeRef})` : `Import ${data.sourceLabel}`),
        300
      );

      divisionsUsed.add(item.division);
      totalCost += Math.round(safeQty * safePrice);
      summaryNames.push(`${safeName} (${safeQty} ${safeUnit})`);

      const existingMat = item.matchedMaterialId
        ? materials.find((m) => m.id === item.matchedMaterialId)
        : undefined;

      if (existingMat) {
        const baseStock = runningStockMap.has(existingMat.id)
          ? runningStockMap.get(existingMat.id)!
          : existingMat.stock;
        const nextStock = Math.min(10_000_000, Number((baseStock + safeQty).toFixed(2)));
        runningStockMap.set(existingMat.id, nextStock);

        batch.update(doc(db, 'materials', existingMat.id), {
          stock: nextStock,
          lastBuyPrice: safePrice > 0 ? safePrice : existingMat.lastBuyPrice,
          supplier: safeSupplier || existingMat.supplier,
          updatedAt: serverTimestamp(),
        });
        updatedCount += 1;
      } else {
        const newRef = doc(collection(db, 'materials'));
        batch.set(newRef, {
          ownerId: user.uid,
          name: safeName,
          category: item.category,
          division: item.division,
          stock: Number(safeQty.toFixed(2)),
          minStock: Math.max(0, Math.min(10_000_000, Number(item.minStock) || 5)),
          unit: safeUnit,
          lastBuyPrice: safePrice,
          supplier: safeSupplier,
          notes: safeNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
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

      const txRef = doc(collection(db, 'transactions'));
      batch.set(txRef, {
        ownerId: user.uid,
        type: 'pengeluaran',
        division: txDivision,
        expenseGroup: 'bahan_baku',
        category: txCategory,
        description: desc,
        amount: Math.min(10_000_000_000, totalCost),
        paymentMethod: data.paymentMethod,
        date: validDate,
        referenceType: 'material',
        referenceId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      const parts: string[] = [];
      if (updatedCount > 0) parts.push(`${updatedCount} stok ditambah`);
      if (addedCount > 0) parts.push(`${addedCount} bahan baru masuk`);
      if (data.logExpense && totalCost > 0) parts.push('tercatat di Buku Kas');
      notify(`Berhasil import stok: ${parts.join(', ')}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'materials/batchImport');
    }
  };

  const deleteMaterial = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'materials', id));
      notify('Bahan baku dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `materials/${id}`);
    }
  };

  const saveEmployee = async (
    data: {
      name: string;
      role: string;
      phone: string;
      payScheme: PayScheme;
      defaultRate: number;
      isActive: boolean;
    },
    editingId?: string
  ) => {
    if (!user) return;
    const fields = {
      name: sanitizeString(data.name, 120) || 'Karyawan',
      role: sanitizeString(data.role, 80) || 'Produksi',
      phone: sanitizeString(data.phone, 40),
      payScheme: data.payScheme,
      defaultRate: Math.max(0, Math.min(100_000_000, Number(data.defaultRate) || 0)),
      isActive: Boolean(data.isActive),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'employees', editingId), fields);
        notify('Data karyawan diperbarui.');
      } else {
        await addDoc(collection(db, 'employees'), {
          ownerId: user.uid,
          ...fields,
          createdAt: serverTimestamp(),
        });
        notify('Karyawan baru berhasil ditambahkan.');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `employees/${editingId}` : 'employees'
      );
    }
  };

  const deleteEmployee = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'employees', id));
      notify('Data karyawan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `employees/${id}`);
    }
  };

  const savePayrollLog = async (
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
  ) => {
    if (!user) return;
    const qty = Math.max(0.1, Math.min(1_000_000, Number(data.quantity) || 1));
    const rate = Math.max(0, Math.min(100_000_000, Number(data.rate) || 0));
    const bonus = Math.max(0, Math.min(100_000_000, Number(data.bonus) || 0));
    const deduction = Math.max(0, Math.min(100_000_000, Number(data.deduction) || 0));
    const netAmount = Math.max(0, Math.round(qty * rate + bonus - deduction));
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(data.workDate) ? data.workDate : todayISO();

    const editableFields = {
      employeeName: sanitizeString(data.employeeName, 120) || 'Karyawan',
      employeeRole: sanitizeString(data.employeeRole, 80),
      workDate: validDate,
      payType: data.payType,
      jobDescription: sanitizeString(data.jobDescription, 200) || 'Pekerjaan produksi',
      quantity: qty,
      unitLabel: sanitizeString(data.unitLabel, 30) || (data.payType === 'harian' ? 'hari' : 'pcs'),
      rate,
      bonus,
      deduction,
      netAmount,
      notes: sanitizeString(data.notes, 300),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, 'payrollLogs', editingId), editableFields);
        notify('Catatan kerja & gaji berhasil diperbarui.');
      } else {
        await addDoc(collection(db, 'payrollLogs'), {
          ownerId: user.uid,
          employeeId: sanitizeString(data.employeeId, 128),
          ...editableFields,
          status: 'belum_dibayar',
          paidDate: '',
          createdAt: serverTimestamp(),
        });
        notify('Catatan kerja & upah karyawan berhasil disimpan.');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `payrollLogs/${editingId}` : 'payrollLogs'
      );
    }
  };

  const deletePayrollLog = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'payrollLogs', id));
      notify('Catatan kerja dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `payrollLogs/${id}`);
    }
  };

  const markPayrollPaidAndLogCash = async (
    logs: PayrollLog[],
    employeeName: string,
    paymentMethod: PaymentMethod,
    paidDate: string,
    logToCash: boolean,
    kasbonDeduction = 0
  ) => {
    if (!user) return;
    const unpaid = logs.filter((l) => l.status === 'belum_dibayar');
    if (unpaid.length === 0) return;

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paidDate) ? paidDate : todayISO();
    const grossUnpaid = unpaid.reduce((s, l) => s + (Number(l.netAmount) || 0), 0);
    const safeKasbon = Math.max(0, Math.round(Number(kasbonDeduction) || 0));
    const cashPayout = Math.max(0, grossUnpaid - safeKasbon);

    const batch = writeBatch(db);
    for (const item of unpaid) {
      batch.update(doc(db, 'payrollLogs', item.id), {
        status: 'dibayar',
        paidDate: validDate,
        updatedAt: serverTimestamp(),
      });
    }

    if (logToCash && cashPayout > 0) {
      const txRef = doc(collection(db, 'transactions'));
      batch.set(txRef, {
        ownerId: user.uid,
        type: 'pengeluaran',
        division: 'umum',
        expenseGroup: 'gaji_karyawan',
        category: 'Gaji & Upah Karyawan',
        description: sanitizeString(
          safeKasbon > 0
            ? `Pelunasan Sisa Gaji ${employeeName} (${unpaid.length} kerja, potong kasbon ${formatRp(safeKasbon)})`
            : `Pembayaran Gaji ${employeeName} (${unpaid.length} pekerjaan)`,
          250
        ),
        amount: cashPayout,
        paymentMethod,
        date: validDate,
        referenceType: 'payroll',
        referenceId: unpaid[0].employeeId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      notify(
        logToCash && cashPayout > 0
          ? safeKasbon > 0
            ? `Sisa gaji ${employeeName} (${formatRp(cashPayout)}) dicatat ke Buku Kas & ditandai LUNAS.`
            : `Gaji ${employeeName} ditandai DIBAYAR & tercatat di Buku Kas.`
          : `Gaji ${employeeName} ditandai LUNAS (terpotong kasbon).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'payrollLogs/batchPay');
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authReady,
        loadingData,
        shopProfile,
        products,
        orders,
        transactions,
        materials,
        employees,
        payrollLogs,
        hppRecords,
        notify,
        saveShopProfile,
        saveProduct,
        deleteProduct,
        createOrder,
        updateOrder,
        recordOrderPayment,
        updateOrderProductionStatus,
        deleteOrder,
        saveHppRecord,
        deleteHppRecord,
        saveTransaction,
        deleteTransaction,
        saveMaterial,
        adjustMaterialStock,
        importMaterialsFromReceipt,
        deleteMaterial,
        saveEmployee,
        deleteEmployee,
        savePayrollLog,
        deletePayrollLog,
        markPayrollPaidAndLogCash,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
