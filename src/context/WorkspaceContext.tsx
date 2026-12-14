import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, logoutUser as firebaseLogout } from '../lib/firebase';
import { apiRequest, getSessionToken, publicPost, setSessionToken } from '../lib/api';
import { formatRp } from '../lib/format';
import type {
  AppUser,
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
import { ToastContainer, type ToastMessage } from '../components/Toast';

const DEFAULT_PROFILE_BASE: Omit<ShopProfile, 'ownerId'> = {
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

interface WorkspacePayload {
  shopProfile: ShopProfile;
  products: Product[];
  orders: Order[];
  transactions: Transaction[];
  materials: Material[];
  employees: Employee[];
  payrollLogs: PayrollLog[];
  hppRecords: HppRecord[];
}

interface WorkspaceContextValue {
  user: AppUser | null;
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
  loginWithPassword: (email: string, password: string) => Promise<void>;
  registerWithPassword: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reloadWorkspace: () => Promise<void>;
  seedDemoData: () => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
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
  const [user, setUser] = useState<AppUser | null>(null);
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

  const clearWorkspaceState = useCallback(() => {
    setProducts([]);
    setOrders([]);
    setTransactions([]);
    setMaterials([]);
    setEmployees([]);
    setPayrollLogs([]);
    setHppRecords([]);
    setShopProfile({ ownerId: '', ...DEFAULT_PROFILE_BASE });
    setLoadingData(false);
  }, []);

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

  const applyWorkspaceData = useCallback((data: WorkspacePayload) => {
    setShopProfile(data.shopProfile || { ownerId: '', ...DEFAULT_PROFILE_BASE });
    setProducts(data.products || []);
    setOrders(data.orders || []);
    setTransactions(data.transactions || []);
    setMaterials(data.materials || []);
    setEmployees(data.employees || []);
    setPayrollLogs(data.payrollLogs || []);
    setHppRecords(data.hppRecords || []);
  }, []);

  const reloadWorkspace = useCallback(async () => {
    if (!auth.currentUser && !getSessionToken()) return;
    const data = await apiRequest<WorkspacePayload>('/api/workspace');
    applyWorkspaceData(data);
  }, [applyWorkspaceData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setAuthReady(true);
      if (firebaseUser) {
        setSessionToken(null);
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          provider: 'google',
        });
      } else if (!getSessionToken()) {
        setUser(null);
        clearWorkspaceState();
      }
    });
    return () => unsub();
  }, [clearWorkspaceState]);

  const loginWithPassword = async (email: string, password: string) => {
    const res = await publicPost<{ token: string; user: AppUser }>('/api/auth/login', {
      email,
      password,
    });
    setSessionToken(res.token);
    setAuthReady(true);
    setUser(res.user);
  };

  const registerWithPassword = async (name: string, email: string, password: string) => {
    const res = await publicPost<{ token: string; user: AppUser }>('/api/auth/register', {
      name,
      email,
      password,
    });
    setSessionToken(res.token);
    setAuthReady(true);
    setUser(res.user);
  };

  const logout = async () => {
    const token = getSessionToken();
    if (token) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } catch {
        // Always clear local session state even if network call fails
      }
      setSessionToken(null);
      setUser(null);
      clearWorkspaceState();
      return;
    }
    await firebaseLogout();
  };

  useEffect(() => {
    const accent = /^#[0-9a-fA-F]{6}$/.test(shopProfile.accentColor)
      ? shopProfile.accentColor
      : '#0EA5E9';
    document.documentElement.style.setProperty('--shop-accent', accent);
    document.title = shopProfile.shopName
      ? `${shopProfile.shopName} — Keuangan Percetakan & Sablon`
      : 'CetakKas — Keuangan & Operasional Percetakan & Sablon';
  }, [shopProfile.shopName, shopProfile.accentColor]);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setLoadingData(true);

    apiRequest<WorkspacePayload>('/api/workspace')
      .then((data) => {
        if (!active) return;
        applyWorkspaceData(data);
      })
      .catch((err) => {
        if (!active) return;
        notify(
          err instanceof Error ? err.message : 'Gagal memuat data toko dari server.',
          'error'
        );
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user, applyWorkspaceData, notify]);

  const runMutation = async <T,>(fn: () => Promise<T>, fallbackErr: string): Promise<T> => {
    try {
      const result = await fn();
      await reloadWorkspace();
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : fallbackErr;
      notify(msg, 'error');
      throw err;
    }
  };

  const seedDemoData = async () => {
    if (!user) return;
    await runMutation(
      () => apiRequest<{ ok: boolean }>('/api/seed', { method: 'POST' }),
      'Gagal memuat data contoh.'
    );
  };

  const resetWorkspaceData = async () => {
    if (!user) return;
    await runMutation(
      () => apiRequest<{ ok: boolean }>('/api/workspace/reset', { method: 'POST' }),
      'Gagal mengosongkan data.'
    );
    notify('Seluruh data transaksi, order, produk, bahan, dan gaji berhasil dikosongkan.');
  };

  const saveShopProfile = async (
    updates: Omit<ShopProfile, 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    await runMutation(
      () =>
        apiRequest('/api/shop-profile', {
          method: 'PUT',
          body: JSON.stringify(updates),
        }),
      'Gagal menyimpan identitas toko.'
    );
    notify('Identitas toko berhasil disimpan & diterapkan.');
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
    const saved = await runMutation(
      () =>
        apiRequest<Product>(editingId ? `/api/products/${editingId}` : '/api/products', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan data produk.'
    );
    notify(
      editingId
        ? 'Produk berhasil diperbarui.'
        : 'Produk berhasil ditambahkan ke katalog.'
    );
    return saved.id;
  };

  const deleteProduct = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/products/${id}`, { method: 'DELETE' }),
      'Gagal menghapus produk.'
    );
    notify('Produk dihapus dari katalog.');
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
    const result = await runMutation(
      () =>
        apiRequest<{ order: Order; hasCostInput: boolean; loggedCash: boolean }>('/api/orders', {
          method: 'POST',
          body: JSON.stringify({ data, autoLogCash, hppOptions }),
        }),
      'Gagal menyimpan order baru.'
    );
    notify(
      result.hasCostInput
        ? 'Order disimpan & otomatis masuk ke Riwayat HPP + Buku Kas.'
        : result.loggedCash
          ? 'Order disimpan & pembayaran otomatis dicatat ke Buku Kas.'
          : 'Order baru berhasil disimpan (HPP bisa dilengkapi di Riwayat HPP).'
    );
    return result.order.id;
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
    await runMutation(
      () =>
        apiRequest(`/api/orders/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ data, hppOptions }),
        }),
      'Gagal menyimpan perubahan order.'
    );
    notify('Order & data HPP terkait berhasil diperbarui.');
  };

  const recordOrderPayment = async (
    order: Order,
    addedPayment: number,
    method: PaymentMethod,
    paymentDate: string,
    autoLogCash: boolean
  ) => {
    if (!user) return;
    const result = await runMutation(
      () =>
        apiRequest<{ newStatus: string; paid: number; invoiceNumber: string }>(
          `/api/orders/${order.id}/payment`,
          {
            method: 'POST',
            body: JSON.stringify({ addedPayment, method, paymentDate, autoLogCash }),
          }
        ),
      'Gagal mencatat pembayaran order.'
    );
    if (result.paid > 0) {
      notify(
        result.newStatus === 'lunas'
          ? `Order ${order.invoiceNumber} kini LUNAS & tercatat di Buku Kas.`
          : 'Pembayaran tambahan berhasil dicatat.'
      );
    }
  };

  const updateOrderProductionStatus = async (orderId: string, status: ProductionStatus) => {
    await runMutation(
      () =>
        apiRequest(`/api/orders/${orderId}/production-status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
      'Gagal memperbarui status produksi.'
    );
    notify('Status produksi diperbarui.');
  };

  const deleteOrder = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/orders/${id}`, { method: 'DELETE' }),
      'Gagal menghapus order.'
    );
    notify('Order & catatan terkait berhasil dihapus.');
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
    const result = await runMutation(
      () =>
        apiRequest<{ id: string }>(editingId ? `/api/hpp-records/${editingId}` : '/api/hpp-records', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan catatan HPP.'
    );
    notify(
      editingId
        ? 'Riwayat HPP & Buku Kas terkait berhasil diperbarui.'
        : 'HPP berhasil dicatat ke Riwayat HPP & disinkronkan.'
    );
    return result.id;
  };

  const deleteHppRecord = async (record: HppRecord) => {
    await runMutation(
      () => apiRequest(`/api/hpp-records/${record.id}`, { method: 'DELETE' }),
      'Gagal menghapus catatan HPP.'
    );
    notify('Catatan Riwayat HPP & pengeluaran kas terkait dihapus.');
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
    await runMutation(
      () =>
        apiRequest(editingId ? `/api/transactions/${editingId}` : '/api/transactions', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan transaksi kas.'
    );
    notify(editingId ? 'Transaksi kas diperbarui.' : 'Transaksi kas berhasil dicatat.');
  };

  const deleteTransaction = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/transactions/${id}`, { method: 'DELETE' }),
      'Gagal menghapus transaksi.'
    );
    notify('Transaksi dihapus dari Buku Kas.');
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
    await runMutation(
      () =>
        apiRequest(editingId ? `/api/materials/${editingId}` : '/api/materials', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan data bahan baku.'
    );
    notify(editingId ? 'Data bahan baku diperbarui.' : 'Bahan baku baru ditambahkan.');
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
    const result = await runMutation(
      () =>
        apiRequest<{ totalCost: number }>(`/api/materials/${material.id}/adjust-stock`, {
          method: 'POST',
          body: JSON.stringify({ delta, unitBuyPrice, logExpense, paymentMethod, date }),
        }),
      'Gagal memperbarui stok bahan.'
    );
    notify(
      delta > 0
        ? logExpense && result.totalCost > 0
          ? 'Stok bertambah & pembelian bahan dicatat ke Buku Kas.'
          : 'Stok bahan berhasil ditambahkan.'
        : 'Pemakaian bahan berhasil dicatat.'
    );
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
    const result = await runMutation(
      () =>
        apiRequest<{ addedCount: number; updatedCount: number; totalCost: number }>(
          '/api/materials/import-receipt',
          {
            method: 'POST',
            body: JSON.stringify(data),
          }
        ),
      'Gagal mengimpor stok bahan.'
    );
    const parts: string[] = [];
    if (result.updatedCount > 0) parts.push(`${result.updatedCount} stok ditambah`);
    if (result.addedCount > 0) parts.push(`${result.addedCount} bahan baru masuk`);
    if (data.logExpense && result.totalCost > 0) parts.push('tercatat di Buku Kas');
    notify(`Berhasil import stok: ${parts.join(', ')}.`);
  };

  const deleteMaterial = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/materials/${id}`, { method: 'DELETE' }),
      'Gagal menghapus bahan baku.'
    );
    notify('Bahan baku dihapus.');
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
    await runMutation(
      () =>
        apiRequest(editingId ? `/api/employees/${editingId}` : '/api/employees', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan data karyawan.'
    );
    notify(editingId ? 'Data karyawan diperbarui.' : 'Karyawan baru berhasil ditambahkan.');
  };

  const deleteEmployee = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/employees/${id}`, { method: 'DELETE' }),
      'Gagal menghapus data karyawan.'
    );
    notify('Data karyawan dihapus.');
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
    await runMutation(
      () =>
        apiRequest(editingId ? `/api/payroll-logs/${editingId}` : '/api/payroll-logs', {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify(data),
        }),
      'Gagal menyimpan catatan gaji.'
    );
    notify(
      editingId
        ? 'Catatan kerja & gaji berhasil diperbarui.'
        : 'Catatan kerja & upah karyawan berhasil disimpan.'
    );
  };

  const deletePayrollLog = async (id: string) => {
    await runMutation(
      () => apiRequest(`/api/payroll-logs/${id}`, { method: 'DELETE' }),
      'Gagal menghapus catatan kerja.'
    );
    notify('Catatan kerja dihapus.');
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
    const unpaidIds = logs.filter((l) => l.status === 'belum_dibayar').map((l) => l.id);
    if (unpaidIds.length === 0) return;

    const result = await runMutation(
      () =>
        apiRequest<{ paidCount: number; cashPayout: number; safeKasbon: number }>(
          '/api/payroll-logs/pay',
          {
            method: 'POST',
            body: JSON.stringify({
              logIds: unpaidIds,
              employeeName,
              paymentMethod,
              paidDate,
              logToCash,
              kasbonDeduction,
            }),
          }
        ),
      'Gagal memproses pembayaran gaji.'
    );

    if (result.paidCount > 0) {
      notify(
        logToCash && result.cashPayout > 0
          ? result.safeKasbon > 0
            ? `Sisa gaji ${employeeName} (${formatRp(result.cashPayout)}) dicatat ke Buku Kas & ditandai LUNAS.`
            : `Gaji ${employeeName} ditandai DIBAYAR & tercatat di Buku Kas.`
          : `Gaji ${employeeName} ditandai LUNAS (terpotong kasbon).`
      );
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
        loginWithPassword,
        registerWithPassword,
        logout,
        reloadWorkspace,
        seedDemoData,
        resetWorkspaceData,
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
