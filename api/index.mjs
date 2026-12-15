var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "instant-portal-hm4ph",
  appId: "1:144567310278:web:b2391af0cee54f0da604c7",
  apiKey: "AIzaSyDbf89qlTlKQO6EObb1jG2huK6C2Wz-zYg",
  authDomain: "instant-portal-hm4ph.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-6dca6a54-4531-4006-be1b-8c0efdeed76b",
  storageBucket: "instant-portal-hm4ph.firebasestorage.app",
  messagingSenderId: "144567310278",
  measurementId: "",
  oAuthClientId: "144567310278-pm6um468q1ul015jmsnqkevnop11jsge.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
async function getAdminAuth() {
  const { initializeApp, getApps } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  if (!getApps().length) {
    initializeApp({
      projectId: firebase_applet_config_default.projectId
    });
  }
  return getAuth();
}

// src/db/users.ts
import crypto2 from "node:crypto";
import { and, eq, gt, ilike } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  employees: () => employees,
  hppRecords: () => hppRecords,
  materials: () => materials,
  orders: () => orders,
  payrollLogs: () => payrollLogs,
  products: () => products,
  shopProfiles: () => shopProfiles,
  transactions: () => transactions,
  userSessions: () => userSessions,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default(""),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at").defaultNow()
});
var userSessions = pgTable("user_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  uid: text("uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var shopProfiles = pgTable("shop_profiles", {
  ownerId: text("owner_id").primaryKey().references(() => users.uid, { onDelete: "cascade" }),
  shopName: text("shop_name").notNull(),
  tagline: text("tagline").notNull().default(""),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  ownerName: text("owner_name").notNull().default(""),
  bankInfo: text("bank_info").notNull().default(""),
  invoiceFooter: text("invoice_footer").notNull().default(""),
  logoDataUrl: text("logo_data_url").notNull().default(""),
  accentColor: text("accent_color").notNull().default("#0EA5E9"),
  invoicePrefix: text("invoice_prefix").notNull().default("INV"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var products = pgTable("products", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  name: text("name").notNull(),
  division: text("division").notNull(),
  unit: text("unit").notNull().default("pcs"),
  sellPrice: bigint("sell_price", { mode: "number" }).notNull().default(0),
  hppUnit: bigint("hpp_unit", { mode: "number" }).notNull().default(0),
  hppComponents: jsonb("hpp_components").$type().notNull().default([]),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var orders = pgTable("orders", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  invoiceNumber: text("invoice_number").notNull(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull().default(""),
  division: text("division").notNull(),
  orderDate: text("order_date").notNull(),
  deadlineDate: text("deadline_date").notNull().default(""),
  items: jsonb("items").$type().notNull().default([]),
  discount: bigint("discount", { mode: "number" }).notNull().default(0),
  totalAmount: bigint("total_amount", { mode: "number" }).notNull().default(0),
  totalHpp: bigint("total_hpp", { mode: "number" }).notNull().default(0),
  paidAmount: bigint("paid_amount", { mode: "number" }).notNull().default(0),
  remainingAmount: bigint("remaining_amount", { mode: "number" }).notNull().default(0),
  paymentStatus: text("payment_status").notNull(),
  productionStatus: text("production_status").notNull(),
  paymentMethod: text("payment_method").notNull(),
  notes: text("notes").notNull().default(""),
  shirtSpec: jsonb("shirt_spec").$type(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var transactions = pgTable("transactions", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  type: text("type").notNull(),
  division: text("division").notNull(),
  expenseGroup: text("expense_group").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amount: bigint("amount", { mode: "number" }).notNull().default(0),
  paymentMethod: text("payment_method").notNull(),
  date: text("date").notNull(),
  referenceType: text("reference_type").notNull().default("manual"),
  referenceId: text("reference_id").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var materials = pgTable("materials", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  division: text("division").notNull(),
  stock: doublePrecision("stock").notNull().default(0),
  minStock: doublePrecision("min_stock").notNull().default(0),
  unit: text("unit").notNull().default("pcs"),
  lastBuyPrice: bigint("last_buy_price", { mode: "number" }).notNull().default(0),
  supplier: text("supplier").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var employees = pgTable("employees", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  phone: text("phone").notNull().default(""),
  payScheme: text("pay_scheme").notNull(),
  defaultRate: bigint("default_rate", { mode: "number" }).notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var payrollLogs = pgTable("payroll_logs", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  employeeId: text("employee_id").notNull(),
  employeeName: text("employee_name").notNull(),
  employeeRole: text("employee_role").notNull().default(""),
  workDate: text("work_date").notNull(),
  payType: text("pay_type").notNull(),
  jobDescription: text("job_description").notNull(),
  quantity: doublePrecision("quantity").notNull().default(1),
  unitLabel: text("unit_label").notNull().default("pcs"),
  rate: bigint("rate", { mode: "number" }).notNull().default(0),
  bonus: bigint("bonus", { mode: "number" }).notNull().default(0),
  deduction: bigint("deduction", { mode: "number" }).notNull().default(0),
  netAmount: bigint("net_amount", { mode: "number" }).notNull().default(0),
  status: text("status").notNull().default("belum_dibayar"),
  paidDate: text("paid_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var hppRecords = pgTable("hpp_records", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  sourceType: text("source_type").notNull(),
  orderId: text("order_id").notNull().default(""),
  invoiceNumber: text("invoice_number").notNull().default(""),
  customerName: text("customer_name").notNull().default(""),
  division: text("division").notNull(),
  recordDate: text("record_date").notNull(),
  itemName: text("item_name").notNull(),
  qty: doublePrecision("qty").notNull().default(1),
  unit: text("unit").notNull().default("pcs"),
  sellPriceTotal: bigint("sell_price_total", { mode: "number" }).notNull().default(0),
  hppUnit: bigint("hpp_unit", { mode: "number" }).notNull().default(0),
  hppTotal: bigint("hpp_total", { mode: "number" }).notNull().default(0),
  boronganCost: bigint("borongan_cost", { mode: "number" }).notNull().default(0),
  otherCost: bigint("other_cost", { mode: "number" }).notNull().default(0),
  grossProfit: bigint("gross_profit", { mode: "number" }).notNull().default(0),
  netProfit: bigint("net_profit", { mode: "number" }).notNull().default(0),
  hppComponents: jsonb("hpp_components").$type().notNull().default([]),
  syncToCash: boolean("sync_to_cash").notNull().default(false),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var usersRelations = relations(users, ({ one, many }) => ({
  shopProfile: one(shopProfiles, {
    fields: [users.uid],
    references: [shopProfiles.ownerId]
  }),
  products: many(products),
  orders: many(orders),
  transactions: many(transactions),
  materials: many(materials),
  employees: many(employees),
  payrollLogs: many(payrollLogs),
  hppRecords: many(hppRecords)
}));

// src/db/index.ts
function sanitizeDatabaseUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl.trim().replace(/^['"]|['"]$/g, ""));
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
var createPool = () => {
  if (!global._postgresPool) {
    const rawUrl = process.env.DATABASE_URL;
    const connectionString = rawUrl ? sanitizeDatabaseUrl(rawUrl) : void 0;
    global._postgresPool = new Pool(
      connectionString ? {
        connectionString,
        ssl: /localhost|127\.0\.0\.1/i.test(connectionString) ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15e3
      } : {
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 10,
        connectionTimeoutMillis: 15e3
      }
    );
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/sanitize.ts
var utf8Encoder = new TextEncoder();
function sanitizeString(val, maxLen) {
  let out = String(val ?? "").trim();
  if (maxLen <= 0 || out.length === 0) return "";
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
function todayISO() {
  const d = /* @__PURE__ */ new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function sanitizeDateISO(val, allowEmpty = false) {
  const str = String(val ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return allowEmpty ? "" : todayISO();
}
function sanitizeDivision(val, fallback = "sablon") {
  if (val === "percetakan" || val === "sablon") return val;
  return fallback;
}
function sanitizeCashDivision(val, fallback = "umum") {
  if (val === "percetakan" || val === "sablon" || val === "umum") return val;
  return fallback;
}
function sanitizePaymentMethod(val) {
  if (val === "tunai" || val === "qris" || val === "transfer") return val;
  return "transfer";
}
function sanitizeProductionStatus(val) {
  if (val === "antrean" || val === "proses" || val === "selesai" || val === "diambil") return val;
  return "antrean";
}
function sanitizeTransactionType(val) {
  return val === "pemasukan" ? "pemasukan" : "pengeluaran";
}
function sanitizeExpenseGroup(val, txType) {
  if (txType === "pemasukan") return "penjualan";
  if (val === "bahan_baku" || val === "gaji_karyawan" || val === "biaya_lain_lain") return val;
  return "biaya_lain_lain";
}
function sanitizeReferenceType(val) {
  if (val === "manual" || val === "order" || val === "material" || val === "payroll" || val === "hpp") {
    return val;
  }
  return "manual";
}
function sanitizeHppSourceType(val) {
  return val === "order" ? "order" : "manual";
}
function sanitizeMaterialCategory(val) {
  if (val === "tinta" || val === "kaos_kain" || val === "kertas_media" || val === "kimia_sablon" || val === "finishing" || val === "lainnya") {
    return val;
  }
  return "lainnya";
}
function sanitizePayScheme(val) {
  if (val === "harian" || val === "borongan" || val === "campuran") return val;
  return "harian";
}
function sanitizePayrollType(val) {
  return val === "borongan" ? "borongan" : "harian";
}
function sanitizeHppComponents(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).map((c) => {
    const obj = c && typeof c === "object" ? c : {};
    return {
      label: sanitizeString(obj.label, 80) || "Komponen",
      amount: Math.max(0, Math.min(1e9, Math.round(Number(obj.amount) || 0))),
      mode: obj.mode === "fixed" ? "fixed" : "per_unit"
    };
  });
}
function computeOrderTotals(items, discount, paidAmount) {
  const rawList = Array.isArray(items) && items.length > 0 ? items : [{ productId: "", name: "Item", notes: "", qty: 1, unit: "pcs", price: 0, hppUnit: 0, subtotal: 0 }];
  const cleanItems = rawList.slice(0, 30).map((it) => {
    const obj = it && typeof it === "object" ? it : {};
    const qty = Math.max(1, Math.min(1e6, Math.round(Number(obj.qty) || 1)));
    const price = Math.max(0, Math.min(1e9, Math.round(Number(obj.price) || 0)));
    const hppUnit = Math.max(0, Math.min(1e9, Math.round(Number(obj.hppUnit) || 0)));
    return {
      productId: sanitizeString(obj.productId, 128),
      name: sanitizeString(obj.name, 200) || "Item",
      notes: sanitizeString(obj.notes, 300),
      qty,
      unit: sanitizeString(obj.unit, 30) || "pcs",
      price,
      hppUnit,
      subtotal: Math.max(0, Math.min(1e10, Math.round(qty * price)))
    };
  });
  const gross = cleanItems.reduce((sum, it) => sum + it.subtotal, 0);
  const totalHpp = Math.max(
    0,
    Math.min(1e10, cleanItems.reduce((sum, it) => sum + Math.round(it.qty * it.hppUnit), 0))
  );
  const safeDiscount = Math.max(
    0,
    Math.min(1e9, Math.min(gross, Math.round(Number(discount) || 0)))
  );
  const totalAmount = Math.max(0, Math.min(1e10, gross - safeDiscount));
  const safePaid = Math.max(0, Math.min(totalAmount, Math.round(Number(paidAmount) || 0)));
  const remainingAmount = Math.max(0, totalAmount - safePaid);
  const paymentStatus = safePaid <= 0 ? "belum_bayar" : remainingAmount === 0 ? "lunas" : "dp";
  return { cleanItems, safeDiscount, totalAmount, totalHpp, safePaid, remainingAmount, paymentStatus };
}
var SHIRT_SIZE_LABELS = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
var SHIRT_POLA_OPTIONS = ["T-SHIRT", "RAGLAN", "3/4", "B", "C"];
var GARMENT_STYLES = ["pendek", "panjang", "raglan", "oversize", "hoodie", "polo"];
var DEFAULT_FRONT_PLACEMENT = { x: 50, y: 42, scale: 38 };
var DEFAULT_BACK_PLACEMENT = { x: 50, y: 40, scale: 40 };
function sanitizePlacement(p, fallback) {
  if (!p || typeof p !== "object") return { ...fallback };
  const obj = p;
  const x = Number.isFinite(Number(obj.x)) ? Math.max(5, Math.min(95, Math.round(Number(obj.x)))) : fallback.x;
  const y = Number.isFinite(Number(obj.y)) ? Math.max(5, Math.min(95, Math.round(Number(obj.y)))) : fallback.y;
  const scale = Number.isFinite(Number(obj.scale)) ? Math.max(10, Math.min(100, Math.round(Number(obj.scale)))) : fallback.scale;
  return { x, y, scale };
}
function sanitizeShirtSpec(spec) {
  if (!spec || typeof spec !== "object") return null;
  const raw = spec;
  const validPola = SHIRT_POLA_OPTIONS.includes(raw.pola) ? raw.pola : "T-SHIRT";
  const validGarment = GARMENT_STYLES.includes(raw.garmentStyle) ? raw.garmentStyle : "pendek";
  const validHex = /^#[0-9a-fA-F]{6}$/.test(String(raw.shirtColorHex || "")) ? String(raw.shirtColorHex) : "#94A3B8";
  const validSleeveHex = /^#[0-9a-fA-F]{6}$/.test(String(raw.sleeveColorHex || "")) ? String(raw.sleeveColorHex) : "#1E293B";
  const validMode = raw.mockupDisplayMode === "uploaded_mockup" ? "uploaded_mockup" : "template_overlay";
  const cleanSwatches = Array.isArray(raw.swatchColors) ? raw.swatchColors.slice(0, 20).map((c) => /^#[0-9a-fA-F]{6}$/.test(String(c || "")) ? String(c) : "#FFFFFF") : [];
  const rowMap = /* @__PURE__ */ new Map();
  if (Array.isArray(raw.sizeMatrix)) {
    for (const row of raw.sizeMatrix) {
      if (!row || typeof row !== "object") continue;
      const r = row;
      const key = sanitizeString(r.size, 10).toUpperCase();
      if (!key) continue;
      rowMap.set(key, {
        size: key,
        pendek: Math.max(0, Math.min(1e5, Math.round(Number(r.pendek) || 0))),
        panjang: Math.max(0, Math.min(1e5, Math.round(Number(r.panjang) || 0))),
        tigaPerempat: Math.max(0, Math.min(1e5, Math.round(Number(r.tigaPerempat) || 0))),
        oversize: Math.max(0, Math.min(1e5, Math.round(Number(r.oversize) || 0)))
      });
    }
  }
  const cleanMatrix = SHIRT_SIZE_LABELS.map(
    (lbl) => rowMap.get(lbl) || {
      size: lbl,
      pendek: 0,
      panjang: 0,
      tigaPerempat: 0,
      oversize: 0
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
    frontMockupDataUrl: String(raw.frontMockupDataUrl || "").slice(0, 329e3),
    backMockupDataUrl: String(raw.backMockupDataUrl || "").slice(0, 329e3),
    swatchColors: cleanSwatches.length > 0 ? cleanSwatches : ["#FFFFFF", "#0284C7"],
    sizeMatrix: cleanMatrix,
    sablonNotes: sanitizeString(raw.sablonNotes, 600),
    sewingNotes: sanitizeString(raw.sewingNotes, 300),
    finishingNotes: sanitizeString(raw.finishingNotes, 300)
  };
}
function applyHppUnitToOrderItems(items, hppUnit) {
  const safeHppUnit = Math.max(0, Math.round(Number(hppUnit) || 0));
  return (items || []).map((it) => ({
    ...it,
    hppUnit: safeHppUnit
  }));
}

// src/lib/password.ts
import crypto from "node:crypto";
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}
function generateSessionToken() {
  return `ck_${crypto.randomBytes(32).toString("hex")}`;
}
function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// src/db/users.ts
var AuthInputError = class extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
};
var SESSION_TTL_MS = 12 * 60 * 60 * 1e3;
async function getOrCreateUser(uid, email, displayName = "") {
  try {
    const cleanName = sanitizeString(displayName, 100);
    const result = await db.insert(users).values({
      uid,
      email,
      displayName: cleanName
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        ...cleanName ? { displayName: cleanName } : {}
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Database query failed in getOrCreateUser:", error);
    throw new Error("Database user sync failed.", { cause: error });
  }
}
async function registerPasswordUser(nameInput, identifierInput, passwordInput) {
  const cleanName = sanitizeString(nameInput, 80);
  const identifier = sanitizeString(identifierInput, 120).toLowerCase();
  const password = String(passwordInput || "");
  if (cleanName.length < 2) {
    throw new AuthInputError("Nama pengguna minimal 2 karakter.", 400);
  }
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(identifier) && !/^[a-z0-9._-]{3,40}$/i.test(identifier)) {
    throw new AuthInputError("Masukkan email yang valid atau username (min 3 karakter, huruf/angka).", 400);
  }
  if (password.length < 6 || password.length > 128) {
    throw new AuthInputError("Kata sandi minimal 6 karakter.", 400);
  }
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx.select({ uid: users.uid }).from(users).where(ilike(users.email, identifier));
      if (existing) {
        throw new AuthInputError("Email atau username sudah terdaftar. Silakan masuk atau gunakan yang lain.", 409);
      }
      const uid = `local_${crypto2.randomUUID()}`;
      const passwordHash = hashPassword(password);
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      await tx.insert(users).values({
        uid,
        email: identifier,
        displayName: cleanName,
        passwordHash
      });
      await tx.insert(shopProfiles).values({
        ownerId: uid,
        shopName: "CetakKas Studio",
        tagline: "Percetakan Digital & Sablon Custom",
        address: "Jl. Industri Kreatif No. 12, Indonesia",
        phone: "0812-0000-0000",
        ownerName: cleanName,
        bankInfo: "BCA 1234567890 a.n. CetakKas Studio",
        invoiceFooter: "Terima kasih atas pesanan Anda. Barang yang sudah dicetak tidak dapat dibatalkan.",
        logoDataUrl: "",
        accentColor: "#0EA5E9",
        invoicePrefix: "INV"
      });
      await tx.insert(userSessions).values({
        tokenHash,
        uid,
        expiresAt
      });
      return {
        token: rawToken,
        user: {
          uid,
          email: identifier,
          displayName: cleanName,
          provider: "password"
        }
      };
    });
  } catch (error) {
    if (error instanceof AuthInputError) throw error;
    console.error("Database query failed in registerPasswordUser:", error);
    throw new Error("Pendaftaran akun gagal. Silakan coba lagi.", { cause: error });
  }
}
async function loginPasswordUser(identifierInput, passwordInput) {
  const identifier = sanitizeString(identifierInput, 120).toLowerCase();
  const password = String(passwordInput || "");
  if (!identifier || !password) {
    throw new AuthInputError("Email/username dan kata sandi wajib diisi.", 400);
  }
  try {
    const [found] = await db.select().from(users).where(ilike(users.email, identifier));
    if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
      throw new AuthInputError("Email/username atau kata sandi salah.", 401);
    }
    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await db.insert(userSessions).values({
      tokenHash,
      uid: found.uid,
      expiresAt
    });
    return {
      token: rawToken,
      user: {
        uid: found.uid,
        email: found.email,
        displayName: found.displayName || found.email,
        provider: "password"
      }
    };
  } catch (error) {
    if (error instanceof AuthInputError) throw error;
    console.error("Database query failed in loginPasswordUser:", error);
    throw new Error("Proses masuk gagal. Silakan coba lagi.", { cause: error });
  }
}
async function verifyLocalSessionToken(token) {
  try {
    const tokenHash = hashSessionToken(token);
    const rows = await db.select({
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      expiresAt: userSessions.expiresAt
    }).from(userSessions).innerJoin(users, eq(userSessions.uid, users.uid)).where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, /* @__PURE__ */ new Date())));
    const row = rows[0];
    if (!row) return null;
    return {
      uid: row.uid,
      email: row.email,
      displayName: row.displayName || row.email,
      provider: "password"
    };
  } catch (error) {
    console.error("Database query failed in verifyLocalSessionToken:", error);
    throw new Error("Verifikasi sesi gagal.", { cause: error });
  }
}
async function revokeLocalSessionToken(token) {
  try {
    const tokenHash = hashSessionToken(token);
    await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error("Database query failed in revokeLocalSessionToken:", error);
  }
}

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sesi login tidak ditemukan. Silakan masuk kembali." });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Token autentikasi kosong." });
    return;
  }
  try {
    if (token.startsWith("ck_")) {
      const localUser = await verifyLocalSessionToken(token);
      if (!localUser) {
        res.status(401).json({ error: "Sesi login tidak valid atau telah berakhir." });
        return;
      }
      req.user = {
        uid: localUser.uid,
        email: localUser.email || void 0,
        name: localUser.displayName || void 0
      };
      next();
      return;
    }
    const adminAuth = await getAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(token);
    const displayName = typeof decodedToken.name === "string" ? decodedToken.name : "";
    await getOrCreateUser(decodedToken.uid, decodedToken.email || "", displayName);
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: displayName || void 0
    };
    next();
  } catch (error) {
    console.error("Error verifying auth token or syncing user:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("Database") || msg.includes("Verifikasi sesi gagal")) {
      res.status(503).json({ error: "Layanan database sedang sibuk. Silakan coba lagi." });
      return;
    }
    res.status(401).json({ error: "Sesi login tidak valid atau telah berakhir." });
  }
};

// src/db/repository.ts
import crypto3 from "node:crypto";
import { and as and2, asc, desc, eq as eq2, inArray } from "drizzle-orm";
var HttpNotFoundError = class extends Error {
  constructor() {
    super(...arguments);
    this.statusCode = 404;
  }
};
var HttpValidationError = class extends Error {
  constructor() {
    super(...arguments);
    this.statusCode = 400;
  }
};
var DEFAULT_PROFILE_BASE = {
  shopName: "CetakKas Studio",
  tagline: "Percetakan Digital & Sablon Custom",
  address: "Jl. Industri Kreatif No. 12, Indonesia",
  phone: "0812-0000-0000",
  ownerName: "Pemilik Usaha",
  bankInfo: "BCA 1234567890 a.n. CetakKas Studio",
  invoiceFooter: "Terima kasih atas pesanan Anda. Barang yang sudah dicetak tidak dapat dibatalkan.",
  logoDataUrl: "",
  accentColor: "#0EA5E9",
  invoicePrefix: "INV"
};
function wrapDbError(action, error) {
  if (error instanceof HttpNotFoundError || error instanceof HttpValidationError) {
    throw error;
  }
  console.error(`Database error in ${action}:`, error);
  throw new Error("Operasi database gagal. Silakan coba lagi.", { cause: error });
}
function mapProduct(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    division: row.division,
    unit: row.unit,
    sellPrice: Number(row.sellPrice) || 0,
    hppUnit: Number(row.hppUnit) || 0,
    hppComponents: row.hppComponents || [],
    notes: row.notes,
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapOrder(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    division: row.division,
    orderDate: row.orderDate,
    deadlineDate: row.deadlineDate,
    items: row.items || [],
    discount: Number(row.discount) || 0,
    totalAmount: Number(row.totalAmount) || 0,
    totalHpp: Number(row.totalHpp) || 0,
    paidAmount: Number(row.paidAmount) || 0,
    remainingAmount: Number(row.remainingAmount) || 0,
    paymentStatus: row.paymentStatus,
    productionStatus: row.productionStatus,
    paymentMethod: row.paymentMethod,
    notes: row.notes,
    shirtSpec: row.shirtSpec ?? void 0,
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapTransaction(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    type: row.type,
    division: row.division,
    expenseGroup: row.expenseGroup,
    category: row.category,
    description: row.description,
    amount: Number(row.amount) || 0,
    paymentMethod: row.paymentMethod,
    date: row.date,
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapMaterial(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    category: row.category,
    division: row.division,
    stock: Number(row.stock) || 0,
    minStock: Number(row.minStock) || 0,
    unit: row.unit,
    lastBuyPrice: Number(row.lastBuyPrice) || 0,
    supplier: row.supplier,
    notes: row.notes,
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapEmployee(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    role: row.role,
    phone: row.phone,
    payScheme: row.payScheme,
    defaultRate: Number(row.defaultRate) || 0,
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapPayrollLog(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    employeeRole: row.employeeRole,
    workDate: row.workDate,
    payType: row.payType,
    jobDescription: row.jobDescription,
    quantity: Number(row.quantity) || 1,
    unitLabel: row.unitLabel,
    rate: Number(row.rate) || 0,
    bonus: Number(row.bonus) || 0,
    deduction: Number(row.deduction) || 0,
    netAmount: Number(row.netAmount) || 0,
    status: row.status,
    paidDate: row.paidDate,
    notes: row.notes,
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function mapHppRecord(row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    sourceType: row.sourceType,
    orderId: row.orderId,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    division: row.division,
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
    createdAt: row.createdAt ?? void 0,
    updatedAt: row.updatedAt ?? void 0
  };
}
function buildSanitizedHppFields(data) {
  const qty = Math.max(1, Math.min(1e6, Math.round(Number(data.qty) || 1)));
  const sellPriceTotal = Math.max(0, Math.min(1e10, Math.round(Number(data.sellPriceTotal) || 0)));
  const hppTotal = Math.max(0, Math.min(1e10, Math.round(Number(data.hppTotal) || 0)));
  const hppUnit = Math.max(
    0,
    Math.min(1e9, Math.round(Number(data.hppUnit) || Math.round(hppTotal / qty)))
  );
  const boronganCost = Math.max(0, Math.min(1e10, Math.round(Number(data.boronganCost) || 0)));
  const otherCost = Math.max(0, Math.min(1e10, Math.round(Number(data.otherCost) || 0)));
  const grossProfit = Math.max(-1e10, Math.min(1e10, sellPriceTotal - hppTotal));
  const netProfit = Math.max(
    -1e10,
    Math.min(1e10, grossProfit - boronganCost - otherCost)
  );
  const cleanComponents = sanitizeHppComponents(data.hppComponents);
  const validDate = sanitizeDateISO(data.recordDate);
  return {
    sourceType: sanitizeHppSourceType(data.sourceType),
    orderId: data.sourceType === "manual" ? "" : sanitizeString(data.orderId, 128),
    invoiceNumber: sanitizeString(data.invoiceNumber, 40),
    customerName: sanitizeString(data.customerName, 120),
    division: sanitizeDivision(data.division),
    recordDate: validDate,
    itemName: sanitizeString(data.itemName, 160) || "Produksi Custom",
    qty,
    unit: sanitizeString(data.unit, 30) || "pcs",
    sellPriceTotal,
    hppUnit,
    hppTotal,
    boronganCost,
    otherCost,
    grossProfit,
    netProfit,
    hppComponents: cleanComponents,
    syncToCash: Boolean(data.syncToCash),
    notes: sanitizeString(data.notes, 400)
  };
}
async function syncHppCashTransactionsTx(tx, uid, hppId, params) {
  const validDate = sanitizeDateISO(params.date);
  const labelClean = sanitizeString(params.label, 140) || "Produksi";
  const linked = await tx.select().from(transactions).where(
    and2(
      eq2(transactions.ownerId, uid),
      eq2(transactions.referenceType, "hpp"),
      eq2(transactions.referenceId, hppId)
    )
  );
  const slots = [
    {
      group: "bahan_baku",
      amount: Math.max(0, Math.min(1e10, Math.round(Number(params.hppTotal) || 0))),
      category: params.division === "sablon" ? "Modal HPP Sablon" : "Modal HPP Percetakan",
      description: sanitizeString(`Modal HPP: ${labelClean}`, 250)
    },
    {
      group: "gaji_karyawan",
      amount: Math.max(0, Math.min(1e10, Math.round(Number(params.boronganCost) || 0))),
      category: "Gaji Borongan Produksi",
      description: sanitizeString(`Gaji Borongan: ${labelClean}`, 250)
    },
    {
      group: "biaya_lain_lain",
      amount: Math.max(0, Math.min(1e10, Math.round(Number(params.otherCost) || 0))),
      category: "Biaya Lain-Lain Produksi",
      description: sanitizeString(`Biaya Lain-Lain: ${labelClean}`, 250)
    }
  ];
  const matchedIds = /* @__PURE__ */ new Set();
  const now = /* @__PURE__ */ new Date();
  for (const slot of slots) {
    const existingForSlot = linked.filter((t) => t.expenseGroup === slot.group);
    existingForSlot.forEach((t) => matchedIds.add(t.id));
    if (params.syncToCash && slot.amount > 0) {
      const primary = existingForSlot[0];
      if (primary) {
        const safeMethod = sanitizePaymentMethod(
          primary.paymentMethod || params.paymentMethod || "tunai"
        );
        await tx.update(transactions).set({
          type: "pengeluaran",
          division: params.division,
          expenseGroup: slot.group,
          category: slot.category,
          description: slot.description,
          amount: slot.amount,
          paymentMethod: safeMethod,
          date: validDate,
          updatedAt: now
        }).where(and2(eq2(transactions.id, primary.id), eq2(transactions.ownerId, uid)));
        const extras = existingForSlot.slice(1).map((e) => e.id);
        if (extras.length > 0) {
          await tx.delete(transactions).where(and2(eq2(transactions.ownerId, uid), inArray(transactions.id, extras)));
        }
      } else {
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: params.division,
          expenseGroup: slot.group,
          category: slot.category,
          description: slot.description,
          amount: slot.amount,
          paymentMethod: params.paymentMethod || "tunai",
          date: validDate,
          referenceType: "hpp",
          referenceId: hppId,
          createdAt: now,
          updatedAt: now
        });
      }
    } else if (existingForSlot.length > 0) {
      await tx.delete(transactions).where(
        and2(
          eq2(transactions.ownerId, uid),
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
    await tx.delete(transactions).where(and2(eq2(transactions.ownerId, uid), inArray(transactions.id, orphanIds)));
  }
}
async function getWorkspaceData(uid, displayName) {
  try {
    let [profile] = await db.select().from(shopProfiles).where(eq2(shopProfiles.ownerId, uid));
    if (!profile) {
      const inserted = await db.insert(shopProfiles).values({
        ownerId: uid,
        ...DEFAULT_PROFILE_BASE,
        ownerName: sanitizeString(displayName || DEFAULT_PROFILE_BASE.ownerName, 100)
      }).onConflictDoNothing({ target: shopProfiles.ownerId }).returning();
      if (inserted[0]) {
        profile = inserted[0];
      } else {
        const [fetched] = await db.select().from(shopProfiles).where(eq2(shopProfiles.ownerId, uid));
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
      hppRows
    ] = await Promise.all([
      db.select().from(products).where(eq2(products.ownerId, uid)).orderBy(asc(products.name)),
      db.select().from(orders).where(eq2(orders.ownerId, uid)).orderBy(desc(orders.orderDate), desc(orders.invoiceNumber)),
      db.select().from(transactions).where(eq2(transactions.ownerId, uid)).orderBy(desc(transactions.date), desc(transactions.createdAt)),
      db.select().from(materials).where(eq2(materials.ownerId, uid)).orderBy(asc(materials.name)),
      db.select().from(employees).where(eq2(employees.ownerId, uid)).orderBy(asc(employees.name)),
      db.select().from(payrollLogs).where(eq2(payrollLogs.ownerId, uid)).orderBy(desc(payrollLogs.workDate), desc(payrollLogs.createdAt)),
      db.select().from(hppRecords).where(eq2(hppRecords.ownerId, uid)).orderBy(desc(hppRecords.recordDate), desc(hppRecords.invoiceNumber))
    ]);
    const mappedProfile = profile ? {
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
      createdAt: profile.createdAt ?? void 0,
      updatedAt: profile.updatedAt ?? void 0
    } : { ownerId: uid, ...DEFAULT_PROFILE_BASE };
    return {
      shopProfile: mappedProfile,
      products: productRows.map(mapProduct),
      orders: orderRows.map(mapOrder),
      transactions: txRows.map(mapTransaction),
      materials: materialRows.map(mapMaterial),
      employees: employeeRows.map(mapEmployee),
      payrollLogs: payrollRows.map(mapPayrollLog),
      hppRecords: hppRows.map(mapHppRecord)
    };
  } catch (error) {
    wrapDbError("getWorkspaceData", error);
  }
}
async function upsertShopProfile(uid, updates) {
  try {
    const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(String(updates.accentColor || "")) ? String(updates.accentColor) : "#0EA5E9";
    const values = {
      ownerId: uid,
      shopName: sanitizeString(updates.shopName, 100) || "Toko Percetakan",
      tagline: sanitizeString(updates.tagline, 140),
      address: sanitizeString(updates.address, 300),
      phone: sanitizeString(updates.phone, 40),
      ownerName: sanitizeString(updates.ownerName, 100),
      bankInfo: sanitizeString(updates.bankInfo, 300),
      invoiceFooter: sanitizeString(updates.invoiceFooter, 300),
      logoDataUrl: String(updates.logoDataUrl || "").slice(0, 15e4),
      accentColor: cleanAccent,
      invoicePrefix: sanitizeString(updates.invoicePrefix, 16) || "INV",
      updatedAt: /* @__PURE__ */ new Date()
    };
    const [saved] = await db.insert(shopProfiles).values(values).onConflictDoUpdate({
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
        updatedAt: values.updatedAt
      }
    }).returning();
    return saved;
  } catch (error) {
    wrapDbError("upsertShopProfile", error);
  }
}
async function saveProductRepo(uid, data, editingId) {
  try {
    const fields = {
      name: sanitizeString(data.name, 120) || "Produk Baru",
      division: sanitizeDivision(data.division),
      unit: sanitizeString(data.unit, 30) || "pcs",
      sellPrice: Math.max(0, Math.min(1e9, Math.round(Number(data.sellPrice) || 0))),
      hppUnit: Math.max(0, Math.min(1e9, Math.round(Number(data.hppUnit) || 0))),
      hppComponents: sanitizeHppComponents(data.hppComponents),
      notes: sanitizeString(data.notes, 300),
      updatedAt: /* @__PURE__ */ new Date()
    };
    if (editingId) {
      const [updated] = await db.update(products).set(fields).where(and2(eq2(products.id, editingId), eq2(products.ownerId, uid))).returning();
      if (!updated) throw new HttpNotFoundError("Produk tidak ditemukan.");
      return mapProduct(updated);
    }
    const [created] = await db.insert(products).values({
      id: crypto3.randomUUID(),
      ownerId: uid,
      ...fields
    }).returning();
    return mapProduct(created);
  } catch (error) {
    wrapDbError("saveProductRepo", error);
  }
}
async function deleteProductRepo(uid, id) {
  try {
    const [deleted] = await db.delete(products).where(and2(eq2(products.id, id), eq2(products.ownerId, uid))).returning();
    if (!deleted) throw new HttpNotFoundError("Produk tidak ditemukan.");
  } catch (error) {
    wrapDbError("deleteProductRepo", error);
  }
}
async function createOrderRepo(uid, data, autoLogCash, hppOptions) {
  try {
    return await db.transaction(async (tx) => {
      const {
        cleanItems,
        safeDiscount,
        totalAmount,
        totalHpp,
        safePaid,
        remainingAmount,
        paymentStatus
      } = computeOrderTotals(data.items, data.discount, data.paidAmount);
      const orderDate = sanitizeDateISO(data.orderDate);
      const deadlineDate = sanitizeDateISO(data.deadlineDate, true);
      const cleanInvoice = sanitizeString(data.invoiceNumber, 40) || `INV-${Date.now()}`;
      const cleanCustomer = sanitizeString(data.customerName, 120) || "Pelanggan Umum";
      const validDivision = sanitizeDivision(data.division);
      const validMethod = sanitizePaymentMethod(data.paymentMethod);
      const validStatus = sanitizeProductionStatus(data.productionStatus);
      const cleanShirtSpec = data.shirtSpec && data.shirtSpec.enabled ? sanitizeShirtSpec(data.shirtSpec) : null;
      const orderId = crypto3.randomUUID();
      const now = /* @__PURE__ */ new Date();
      const [createdOrder] = await tx.insert(orders).values({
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
        updatedAt: now
      }).returning();
      if (autoLogCash && safePaid > 0) {
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pemasukan",
          division: validDivision,
          expenseGroup: "penjualan",
          category: validDivision === "sablon" ? "Order Sablon" : "Order Percetakan",
          description: sanitizeString(
            `${paymentStatus === "lunas" ? "Pelunasan" : "DP"} ${cleanInvoice} \u2014 ${cleanCustomer}`,
            250
          ),
          amount: safePaid,
          paymentMethod: validMethod,
          date: orderDate,
          referenceType: "order",
          referenceId: orderId,
          createdAt: now,
          updatedAt: now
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
        const itemSummary = cleanItems.map((it) => {
          const headName = it.name.split("\n")[0].trim() || it.name;
          return `${headName}${cleanItems.length > 1 ? ` (${it.qty} ${it.unit})` : ""}`;
        }).join(", ");
        const hppId = crypto3.randomUUID();
        const hppFields = buildSanitizedHppFields({
          sourceType: "order",
          orderId,
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          division: validDivision,
          recordDate: orderDate,
          itemName: itemSummary,
          qty: totalQty,
          unit: cleanItems.length === 1 ? cleanItems[0].unit : "pcs",
          sellPriceTotal: totalAmount,
          hppUnit: Math.round(totalHpp / totalQty),
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          hppComponents: [],
          syncToCash: syncHppToCash,
          notes: sanitizeString(data.notes, 400)
        });
        await tx.insert(hppRecords).values({
          id: hppId,
          ownerId: uid,
          ...hppFields,
          createdAt: now,
          updatedAt: now
        });
        if (syncHppToCash) {
          await syncHppCashTransactionsTx(tx, uid, hppId, {
            syncToCash: true,
            division: validDivision,
            date: orderDate,
            label: `${cleanInvoice} (${cleanCustomer}) \u2014 ${itemSummary}`,
            hppTotal: totalHpp,
            boronganCost,
            otherCost,
            paymentMethod: "tunai"
          });
        }
      }
      return {
        order: mapOrder(createdOrder),
        hasCostInput,
        loggedCash: Boolean(autoLogCash && safePaid > 0)
      };
    });
  } catch (error) {
    wrapDbError("createOrderRepo", error);
  }
}
async function updateOrderRepo(uid, orderId, data, hppOptions) {
  try {
    return await db.transaction(async (tx) => {
      const [existingOrder] = await tx.select().from(orders).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid)));
      if (!existingOrder) {
        throw new HttpNotFoundError("Order tidak ditemukan.");
      }
      const {
        cleanItems,
        safeDiscount,
        totalAmount,
        totalHpp,
        safePaid,
        remainingAmount,
        paymentStatus
      } = computeOrderTotals(data.items, data.discount, data.paidAmount);
      const orderDate = sanitizeDateISO(data.orderDate);
      const deadlineDate = sanitizeDateISO(data.deadlineDate, true);
      const cleanCustomer = sanitizeString(data.customerName, 120) || "Pelanggan Umum";
      const cleanInvoice = sanitizeString(data.invoiceNumber ?? existingOrder.invoiceNumber, 40) || existingOrder.invoiceNumber || `INV-${Date.now()}`;
      const validDivision = sanitizeDivision(data.division);
      const validPaymentMethod = sanitizePaymentMethod(data.paymentMethod);
      const validProductionStatus = sanitizeProductionStatus(data.productionStatus);
      const cleanShirtSpec = data.shirtSpec ? sanitizeShirtSpec(data.shirtSpec) : null;
      const now = /* @__PURE__ */ new Date();
      const [updatedOrder] = await tx.update(orders).set({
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
        updatedAt: now
      }).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid))).returning();
      const existingPaid = Math.round(Number(existingOrder.paidAmount) || 0);
      const paidDelta = Math.round(safePaid - existingPaid);
      if (hppOptions?.logPaidIncreaseToCash && paidDelta > 0) {
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pemasukan",
          division: validDivision,
          expenseGroup: "penjualan",
          category: validDivision === "sablon" ? "Order Sablon" : "Order Percetakan",
          description: sanitizeString(
            `${paymentStatus === "lunas" ? "Pelunasan" : "Tambahan DP"} ${cleanInvoice} \u2014 ${cleanCustomer}`,
            250
          ),
          amount: paidDelta,
          paymentMethod: validPaymentMethod,
          date: orderDate,
          referenceType: "order",
          referenceId: orderId,
          createdAt: now,
          updatedAt: now
        });
      }
      const [existingHpp] = await tx.select().from(hppRecords).where(and2(eq2(hppRecords.ownerId, uid), eq2(hppRecords.orderId, orderId)));
      const boronganCost = hppOptions?.boronganCost !== void 0 ? Math.max(0, Math.round(Number(hppOptions.boronganCost) || 0)) : Number(existingHpp?.boronganCost) || 0;
      const otherCost = hppOptions?.otherCost !== void 0 ? Math.max(0, Math.round(Number(hppOptions.otherCost) || 0)) : Number(existingHpp?.otherCost) || 0;
      const syncToCash = hppOptions?.syncHppToCash !== void 0 ? hppOptions.syncHppToCash : existingHpp ? Boolean(existingHpp.syncToCash) : true;
      const shouldSyncHpp = Boolean(existingHpp || totalHpp > 0 || boronganCost > 0 || otherCost > 0);
      if (shouldSyncHpp) {
        const totalQty = Math.max(
          1,
          cleanItems.reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const itemSummary = cleanItems.map((it) => {
          const headName = it.name.split("\n")[0].trim() || it.name;
          return `${headName}${cleanItems.length > 1 ? ` (${it.qty} ${it.unit})` : ""}`;
        }).join(", ");
        const hppFields = buildSanitizedHppFields({
          sourceType: "order",
          orderId,
          invoiceNumber: cleanInvoice,
          customerName: cleanCustomer,
          division: validDivision,
          recordDate: orderDate,
          itemName: itemSummary,
          qty: totalQty,
          unit: cleanItems.length === 1 ? cleanItems[0].unit : "pcs",
          sellPriceTotal: totalAmount,
          hppUnit: Math.round(totalHpp / totalQty),
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          hppComponents: existingHpp?.hppComponents || [],
          syncToCash,
          notes: existingHpp?.notes || sanitizeString(data.notes, 400)
        });
        let targetHppId;
        if (existingHpp) {
          targetHppId = existingHpp.id;
          await tx.update(hppRecords).set({ ...hppFields, updatedAt: now }).where(and2(eq2(hppRecords.id, existingHpp.id), eq2(hppRecords.ownerId, uid)));
        } else {
          targetHppId = crypto3.randomUUID();
          await tx.insert(hppRecords).values({
            id: targetHppId,
            ownerId: uid,
            ...hppFields,
            createdAt: now,
            updatedAt: now
          });
        }
        await syncHppCashTransactionsTx(tx, uid, targetHppId, {
          syncToCash,
          division: validDivision,
          date: orderDate,
          label: `${cleanInvoice} (${cleanCustomer}) \u2014 ${itemSummary}`,
          hppTotal: totalHpp,
          boronganCost,
          otherCost,
          paymentMethod: "tunai"
        });
      }
      return mapOrder(updatedOrder);
    });
  } catch (error) {
    wrapDbError("updateOrderRepo", error);
  }
}
async function recordOrderPaymentRepo(uid, orderId, addedPayment, method, paymentDate, autoLogCash) {
  try {
    return await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid)));
      if (!order) throw new HttpNotFoundError("Order tidak ditemukan.");
      const totalAmt = Math.max(0, Math.round(Number(order.totalAmount) || 0));
      const currentPaid = Math.max(0, Math.round(Number(order.paidAmount) || 0));
      const currentRem = Math.max(
        0,
        Math.round(Number(order.remainingAmount) || Math.max(0, totalAmt - currentPaid))
      );
      const pay = Math.max(0, Math.min(currentRem, Math.round(Number(addedPayment) || 0)));
      if (pay <= 0) {
        return { newStatus: order.paymentStatus, paid: 0 };
      }
      const newPaid = Math.min(totalAmt, currentPaid + pay);
      const newRemaining = Math.max(0, totalAmt - newPaid);
      const newStatus = newRemaining === 0 ? "lunas" : "dp";
      const validDate = sanitizeDateISO(paymentDate);
      const validMethod = sanitizePaymentMethod(method);
      const now = /* @__PURE__ */ new Date();
      await tx.update(orders).set({
        paidAmount: newPaid,
        remainingAmount: newRemaining,
        paymentStatus: newStatus,
        paymentMethod: validMethod,
        updatedAt: now
      }).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid)));
      if (autoLogCash) {
        const validDiv = sanitizeDivision(order.division);
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pemasukan",
          division: validDiv,
          expenseGroup: "penjualan",
          category: validDiv === "sablon" ? "Order Sablon" : "Order Percetakan",
          description: sanitizeString(
            `${newStatus === "lunas" ? "Pelunasan" : "Cicilan"} ${order.invoiceNumber} \u2014 ${order.customerName}`,
            250
          ),
          amount: pay,
          paymentMethod: validMethod,
          date: validDate,
          referenceType: "order",
          referenceId: order.id,
          createdAt: now,
          updatedAt: now
        });
      }
      return { newStatus, paid: pay, invoiceNumber: order.invoiceNumber };
    });
  } catch (error) {
    wrapDbError("recordOrderPaymentRepo", error);
  }
}
async function updateOrderProductionStatusRepo(uid, orderId, status) {
  try {
    const validStatus = sanitizeProductionStatus(status);
    const [updated] = await db.update(orders).set({
      productionStatus: validStatus,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid))).returning();
    if (!updated) throw new HttpNotFoundError("Order tidak ditemukan.");
    return mapOrder(updated);
  } catch (error) {
    wrapDbError("updateOrderProductionStatusRepo", error);
  }
}
async function deleteOrderRepo(uid, orderId) {
  try {
    await db.transaction(async (tx) => {
      const [deletedOrder] = await tx.delete(orders).where(and2(eq2(orders.id, orderId), eq2(orders.ownerId, uid))).returning();
      if (!deletedOrder) throw new HttpNotFoundError("Order tidak ditemukan.");
      await tx.delete(transactions).where(
        and2(
          eq2(transactions.ownerId, uid),
          eq2(transactions.referenceType, "order"),
          eq2(transactions.referenceId, orderId)
        )
      );
      const linkedHpps = await tx.select({ id: hppRecords.id }).from(hppRecords).where(and2(eq2(hppRecords.ownerId, uid), eq2(hppRecords.orderId, orderId)));
      if (linkedHpps.length > 0) {
        const hppIds = linkedHpps.map((h) => h.id);
        await tx.delete(transactions).where(
          and2(
            eq2(transactions.ownerId, uid),
            eq2(transactions.referenceType, "hpp"),
            inArray(transactions.referenceId, hppIds)
          )
        );
        await tx.delete(hppRecords).where(and2(eq2(hppRecords.ownerId, uid), inArray(hppRecords.id, hppIds)));
      }
    });
  } catch (error) {
    wrapDbError("deleteOrderRepo", error);
  }
}
async function saveHppRecordRepo(uid, data, editingId) {
  try {
    return await db.transaction(async (tx) => {
      let linkedOrder;
      if (data.sourceType === "order" && data.orderId) {
        const [found] = await tx.select().from(orders).where(and2(eq2(orders.id, data.orderId), eq2(orders.ownerId, uid)));
        linkedOrder = found;
      }
      const effectiveSourceType = linkedOrder ? "order" : "manual";
      const fields = buildSanitizedHppFields({
        sourceType: effectiveSourceType,
        orderId: linkedOrder ? linkedOrder.id : "",
        invoiceNumber: linkedOrder ? linkedOrder.invoiceNumber : data.invoiceNumber || "",
        customerName: linkedOrder ? linkedOrder.customerName : data.customerName || "",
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
        notes: data.notes
      });
      const now = /* @__PURE__ */ new Date();
      let targetId;
      if (editingId) {
        const [updated] = await tx.update(hppRecords).set({ ...fields, updatedAt: now }).where(and2(eq2(hppRecords.id, editingId), eq2(hppRecords.ownerId, uid))).returning();
        if (!updated) throw new HttpNotFoundError("Catatan HPP tidak ditemukan.");
        targetId = updated.id;
      } else {
        targetId = crypto3.randomUUID();
        await tx.insert(hppRecords).values({
          id: targetId,
          ownerId: uid,
          ...fields,
          createdAt: now,
          updatedAt: now
        });
      }
      if (linkedOrder) {
        const orderQty = Math.max(
          1,
          (linkedOrder.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0)
        );
        const unitHppForOrder = Math.round(fields.hppTotal / orderQty);
        const updatedItems = applyHppUnitToOrderItems(linkedOrder.items || [], unitHppForOrder);
        await tx.update(orders).set({
          items: updatedItems,
          totalHpp: fields.hppTotal,
          updatedAt: now
        }).where(and2(eq2(orders.id, linkedOrder.id), eq2(orders.ownerId, uid)));
      }
      const label = fields.invoiceNumber ? `${fields.invoiceNumber}${fields.customerName ? ` (${fields.customerName})` : ""} \u2014 ${fields.itemName}` : `${fields.itemName}${fields.customerName ? ` (${fields.customerName})` : ""}`;
      await syncHppCashTransactionsTx(tx, uid, targetId, {
        syncToCash: fields.syncToCash,
        division: fields.division,
        date: fields.recordDate,
        label,
        hppTotal: fields.hppTotal,
        boronganCost: fields.boronganCost,
        otherCost: fields.otherCost,
        paymentMethod: "tunai"
      });
      return targetId;
    });
  } catch (error) {
    wrapDbError("saveHppRecordRepo", error);
  }
}
async function deleteHppRecordRepo(uid, hppId) {
  try {
    await db.transaction(async (tx) => {
      const [deleted] = await tx.delete(hppRecords).where(and2(eq2(hppRecords.id, hppId), eq2(hppRecords.ownerId, uid))).returning();
      if (!deleted) throw new HttpNotFoundError("Catatan HPP tidak ditemukan.");
      await tx.delete(transactions).where(
        and2(
          eq2(transactions.ownerId, uid),
          eq2(transactions.referenceType, "hpp"),
          eq2(transactions.referenceId, hppId)
        )
      );
      if (deleted.sourceType === "order" && deleted.orderId) {
        const [linkedOrder] = await tx.select().from(orders).where(and2(eq2(orders.id, deleted.orderId), eq2(orders.ownerId, uid)));
        if (linkedOrder) {
          const updatedItems = applyHppUnitToOrderItems(linkedOrder.items || [], 0);
          await tx.update(orders).set({
            items: updatedItems,
            totalHpp: 0,
            updatedAt: /* @__PURE__ */ new Date()
          }).where(and2(eq2(orders.id, linkedOrder.id), eq2(orders.ownerId, uid)));
        }
      }
    });
  } catch (error) {
    wrapDbError("deleteHppRecordRepo", error);
  }
}
async function saveTransactionRepo(uid, data, editingId) {
  try {
    const validType = sanitizeTransactionType(data.type);
    const validDate = sanitizeDateISO(data.date);
    const safeAmount = Math.max(1, Math.min(1e10, Math.round(Number(data.amount) || 0)));
    const group = sanitizeExpenseGroup(data.expenseGroup, validType);
    const now = /* @__PURE__ */ new Date();
    const editableFields = {
      type: validType,
      division: sanitizeCashDivision(data.division),
      expenseGroup: group,
      category: sanitizeString(data.category, 80) || "Umum",
      description: sanitizeString(data.description, 250) || "Transaksi",
      amount: safeAmount,
      paymentMethod: sanitizePaymentMethod(data.paymentMethod),
      date: validDate,
      updatedAt: now
    };
    if (editingId) {
      const [updated] = await db.update(transactions).set(editableFields).where(and2(eq2(transactions.id, editingId), eq2(transactions.ownerId, uid))).returning();
      if (!updated) throw new HttpNotFoundError("Transaksi tidak ditemukan.");
      return mapTransaction(updated);
    }
    const [created] = await db.insert(transactions).values({
      id: crypto3.randomUUID(),
      ownerId: uid,
      ...editableFields,
      referenceType: sanitizeReferenceType(data.referenceType),
      referenceId: sanitizeString(data.referenceId, 128),
      createdAt: now
    }).returning();
    return mapTransaction(created);
  } catch (error) {
    wrapDbError("saveTransactionRepo", error);
  }
}
async function deleteTransactionRepo(uid, id) {
  try {
    const [deleted] = await db.delete(transactions).where(and2(eq2(transactions.id, id), eq2(transactions.ownerId, uid))).returning();
    if (!deleted) throw new HttpNotFoundError("Transaksi tidak ditemukan.");
  } catch (error) {
    wrapDbError("deleteTransactionRepo", error);
  }
}
async function saveMaterialRepo(uid, data, editingId) {
  try {
    const now = /* @__PURE__ */ new Date();
    const fields = {
      name: sanitizeString(data.name, 120) || "Bahan Baku",
      category: sanitizeMaterialCategory(data.category),
      division: sanitizeDivision(data.division),
      stock: Math.max(0, Math.min(1e7, Number(data.stock) || 0)),
      minStock: Math.max(0, Math.min(1e7, Number(data.minStock) || 0)),
      unit: sanitizeString(data.unit, 30) || "pcs",
      lastBuyPrice: Math.max(0, Math.min(1e9, Math.round(Number(data.lastBuyPrice) || 0))),
      supplier: sanitizeString(data.supplier, 120),
      notes: sanitizeString(data.notes, 300),
      updatedAt: now
    };
    if (editingId) {
      const [updated] = await db.update(materials).set(fields).where(and2(eq2(materials.id, editingId), eq2(materials.ownerId, uid))).returning();
      if (!updated) throw new HttpNotFoundError("Bahan baku tidak ditemukan.");
      return mapMaterial(updated);
    }
    const [created] = await db.insert(materials).values({
      id: crypto3.randomUUID(),
      ownerId: uid,
      ...fields,
      createdAt: now
    }).returning();
    return mapMaterial(created);
  } catch (error) {
    wrapDbError("saveMaterialRepo", error);
  }
}
async function adjustMaterialStockRepo(uid, materialId, delta, unitBuyPrice, logExpense, paymentMethod, date) {
  try {
    return await db.transaction(async (tx) => {
      const [material] = await tx.select().from(materials).where(and2(eq2(materials.id, materialId), eq2(materials.ownerId, uid)));
      if (!material) throw new HttpNotFoundError("Bahan baku tidak ditemukan.");
      const newStock = Math.max(0, Number(((Number(material.stock) || 0) + delta).toFixed(2)));
      const safePrice = Math.max(
        0,
        Math.round(Number(unitBuyPrice) || Number(material.lastBuyPrice) || 0)
      );
      const validDate = sanitizeDateISO(date);
      const now = /* @__PURE__ */ new Date();
      await tx.update(materials).set({
        stock: newStock,
        lastBuyPrice: delta > 0 ? safePrice : material.lastBuyPrice,
        updatedAt: now
      }).where(and2(eq2(materials.id, materialId), eq2(materials.ownerId, uid)));
      const totalCost = Math.round(delta * safePrice);
      if (delta > 0 && logExpense && totalCost > 0) {
        const div = sanitizeDivision(material.division);
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: div,
          expenseGroup: "bahan_baku",
          category: div === "sablon" ? "Bahan Baku Sablon" : "Bahan Baku Percetakan",
          description: sanitizeString(`Restok ${material.name} (${delta} ${material.unit})`, 250),
          amount: totalCost,
          paymentMethod: sanitizePaymentMethod(paymentMethod),
          date: validDate,
          referenceType: "material",
          referenceId: material.id,
          createdAt: now,
          updatedAt: now
        });
      }
      return { totalCost };
    });
  } catch (error) {
    wrapDbError("adjustMaterialStockRepo", error);
  }
}
async function importMaterialsFromReceiptRepo(uid, data) {
  try {
    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new HttpValidationError("Daftar item import kosong.");
    }
    return await db.transaction(async (tx) => {
      const validDate = sanitizeDateISO(data.date);
      const safeSupplier = sanitizeString(data.supplier, 120);
      const safeRef = sanitizeString(data.invoiceRef, 60);
      const existingMats = await tx.select().from(materials).where(eq2(materials.ownerId, uid));
      const existingMap = new Map(existingMats.map((m) => [m.id, m]));
      const runningStockMap = /* @__PURE__ */ new Map();
      let totalCost = 0;
      let addedCount = 0;
      let updatedCount = 0;
      const divisionsUsed = /* @__PURE__ */ new Set();
      const summaryNames = [];
      const now = /* @__PURE__ */ new Date();
      for (const item of data.items.slice(0, 100)) {
        const safeQty = Math.max(0.1, Math.min(1e7, Number(item.qty) || 0));
        const safePrice = Math.max(0, Math.min(1e9, Math.round(Number(item.unitPrice) || 0)));
        const safeName = sanitizeString(item.name, 120) || "Bahan Baku";
        const safeUnit = sanitizeString(item.unit, 30) || "pcs";
        const div = sanitizeDivision(item.division);
        const cat = sanitizeMaterialCategory(item.category);
        const safeNotes = sanitizeString(
          item.notes || (safeRef ? `Import ${data.sourceLabel} (${safeRef})` : `Import ${data.sourceLabel}`),
          300
        );
        divisionsUsed.add(div);
        totalCost += Math.round(safeQty * safePrice);
        summaryNames.push(`${safeName} (${safeQty} ${safeUnit})`);
        const existingMat = item.matchedMaterialId ? existingMap.get(item.matchedMaterialId) : void 0;
        if (existingMat) {
          const baseStock = runningStockMap.has(existingMat.id) ? runningStockMap.get(existingMat.id) : Number(existingMat.stock) || 0;
          const nextStock = Math.min(1e7, Number((baseStock + safeQty).toFixed(2)));
          runningStockMap.set(existingMat.id, nextStock);
          await tx.update(materials).set({
            stock: nextStock,
            lastBuyPrice: safePrice > 0 ? safePrice : existingMat.lastBuyPrice,
            supplier: safeSupplier || existingMat.supplier,
            updatedAt: now
          }).where(and2(eq2(materials.id, existingMat.id), eq2(materials.ownerId, uid)));
          updatedCount += 1;
        } else {
          await tx.insert(materials).values({
            id: crypto3.randomUUID(),
            ownerId: uid,
            name: safeName,
            category: cat,
            division: div,
            stock: Number(safeQty.toFixed(2)),
            minStock: Math.max(0, Math.min(1e7, Number(item.minStock) || 5)),
            unit: safeUnit,
            lastBuyPrice: safePrice,
            supplier: safeSupplier,
            notes: safeNotes,
            createdAt: now,
            updatedAt: now
          });
          addedCount += 1;
        }
      }
      if (data.logExpense && totalCost > 0) {
        const txDivision = divisionsUsed.size === 1 ? Array.from(divisionsUsed)[0] : "umum";
        const txCategory = txDivision === "sablon" ? "Bahan Baku Sablon" : txDivision === "percetakan" ? "Bahan Baku Percetakan" : "Belanja Bahan Baku";
        const supplierPart = safeSupplier ? ` \u2014 ${safeSupplier}` : "";
        const refPart = safeRef ? ` [${safeRef}]` : "";
        const desc2 = sanitizeString(
          `Belanja Bahan (${data.sourceLabel}${supplierPart}${refPart}): ${summaryNames.join(", ")}`,
          250
        );
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: txDivision,
          expenseGroup: "bahan_baku",
          category: txCategory,
          description: desc2,
          amount: Math.min(1e10, totalCost),
          paymentMethod: sanitizePaymentMethod(data.paymentMethod),
          date: validDate,
          referenceType: "material",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        });
      }
      return { addedCount, updatedCount, totalCost };
    });
  } catch (error) {
    wrapDbError("importMaterialsFromReceiptRepo", error);
  }
}
async function deleteMaterialRepo(uid, id) {
  try {
    const [deleted] = await db.delete(materials).where(and2(eq2(materials.id, id), eq2(materials.ownerId, uid))).returning();
    if (!deleted) throw new HttpNotFoundError("Bahan baku tidak ditemukan.");
  } catch (error) {
    wrapDbError("deleteMaterialRepo", error);
  }
}
async function saveEmployeeRepo(uid, data, editingId) {
  try {
    const now = /* @__PURE__ */ new Date();
    const fields = {
      name: sanitizeString(data.name, 120) || "Karyawan",
      role: sanitizeString(data.role, 80) || "Produksi",
      phone: sanitizeString(data.phone, 40),
      payScheme: sanitizePayScheme(data.payScheme),
      defaultRate: Math.max(0, Math.min(1e8, Math.round(Number(data.defaultRate) || 0))),
      isActive: Boolean(data.isActive),
      updatedAt: now
    };
    if (editingId) {
      const [updated] = await db.update(employees).set(fields).where(and2(eq2(employees.id, editingId), eq2(employees.ownerId, uid))).returning();
      if (!updated) throw new HttpNotFoundError("Data karyawan tidak ditemukan.");
      return mapEmployee(updated);
    }
    const [created] = await db.insert(employees).values({
      id: crypto3.randomUUID(),
      ownerId: uid,
      ...fields,
      createdAt: now
    }).returning();
    return mapEmployee(created);
  } catch (error) {
    wrapDbError("saveEmployeeRepo", error);
  }
}
async function deleteEmployeeRepo(uid, id) {
  try {
    const [deleted] = await db.delete(employees).where(and2(eq2(employees.id, id), eq2(employees.ownerId, uid))).returning();
    if (!deleted) throw new HttpNotFoundError("Data karyawan tidak ditemukan.");
  } catch (error) {
    wrapDbError("deleteEmployeeRepo", error);
  }
}
async function savePayrollLogRepo(uid, data, editingId) {
  try {
    const qty = Math.max(0.1, Math.min(1e6, Number(data.quantity) || 1));
    const rate = Math.max(0, Math.min(1e8, Math.round(Number(data.rate) || 0)));
    const bonus = Math.max(0, Math.min(1e8, Math.round(Number(data.bonus) || 0)));
    const deduction = Math.max(0, Math.min(1e8, Math.round(Number(data.deduction) || 0)));
    const netAmount = Math.max(0, Math.round(qty * rate + bonus - deduction));
    const validDate = sanitizeDateISO(data.workDate);
    const payType = sanitizePayrollType(data.payType);
    const now = /* @__PURE__ */ new Date();
    const editableFields = {
      employeeName: sanitizeString(data.employeeName, 120) || "Karyawan",
      employeeRole: sanitizeString(data.employeeRole, 80),
      workDate: validDate,
      payType,
      jobDescription: sanitizeString(data.jobDescription, 200) || "Pekerjaan produksi",
      quantity: qty,
      unitLabel: sanitizeString(data.unitLabel, 30) || (payType === "harian" ? "hari" : "pcs"),
      rate,
      bonus,
      deduction,
      netAmount,
      notes: sanitizeString(data.notes, 300),
      updatedAt: now
    };
    if (editingId) {
      const [updated] = await db.update(payrollLogs).set(editableFields).where(and2(eq2(payrollLogs.id, editingId), eq2(payrollLogs.ownerId, uid))).returning();
      if (!updated) throw new HttpNotFoundError("Catatan kerja tidak ditemukan.");
      return mapPayrollLog(updated);
    }
    const [created] = await db.insert(payrollLogs).values({
      id: crypto3.randomUUID(),
      ownerId: uid,
      employeeId: sanitizeString(data.employeeId, 128),
      ...editableFields,
      status: "belum_dibayar",
      paidDate: "",
      createdAt: now
    }).returning();
    return mapPayrollLog(created);
  } catch (error) {
    wrapDbError("savePayrollLogRepo", error);
  }
}
async function deletePayrollLogRepo(uid, id) {
  try {
    const [deleted] = await db.delete(payrollLogs).where(and2(eq2(payrollLogs.id, id), eq2(payrollLogs.ownerId, uid))).returning();
    if (!deleted) throw new HttpNotFoundError("Catatan kerja tidak ditemukan.");
  } catch (error) {
    wrapDbError("deletePayrollLogRepo", error);
  }
}
async function markPayrollPaidAndLogCashRepo(uid, logIds, employeeName, paymentMethod, paidDate, logToCash, kasbonDeduction = 0) {
  try {
    if (!Array.isArray(logIds) || logIds.length === 0) {
      return { paidCount: 0, cashPayout: 0 };
    }
    return await db.transaction(async (tx) => {
      const rows = await tx.select().from(payrollLogs).where(
        and2(
          eq2(payrollLogs.ownerId, uid),
          eq2(payrollLogs.status, "belum_dibayar"),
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
      const now = /* @__PURE__ */ new Date();
      await tx.update(payrollLogs).set({
        status: "dibayar",
        paidDate: validDate,
        updatedAt: now
      }).where(
        and2(
          eq2(payrollLogs.ownerId, uid),
          inArray(
            payrollLogs.id,
            rows.map((r) => r.id)
          )
        )
      );
      if (logToCash && cashPayout > 0) {
        const formattedKasbon = new Intl.NumberFormat("id-ID").format(safeKasbon);
        await tx.insert(transactions).values({
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: "umum",
          expenseGroup: "gaji_karyawan",
          category: "Gaji & Upah Karyawan",
          description: sanitizeString(
            safeKasbon > 0 ? `Pelunasan Sisa Gaji ${employeeName} (${rows.length} kerja, potong kasbon Rp${formattedKasbon})` : `Pembayaran Gaji ${employeeName} (${rows.length} pekerjaan)`,
            250
          ),
          amount: cashPayout,
          paymentMethod: sanitizePaymentMethod(paymentMethod),
          date: validDate,
          referenceType: "payroll",
          referenceId: rows[0].employeeId,
          createdAt: now,
          updatedAt: now
        });
      }
      return { paidCount: rows.length, cashPayout, safeKasbon };
    });
  } catch (error) {
    wrapDbError("markPayrollPaidAndLogCashRepo", error);
  }
}
function monthsAgoISO(monthsAgo, day = 12) {
  const d = /* @__PURE__ */ new Date();
  const target = new Date(d.getFullYear(), d.getMonth() - monthsAgo, Math.min(day, 28));
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const dd = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}
async function seedSampleBusinessDataRepo(uid) {
  try {
    await db.transaction(async (tx) => {
      const now = /* @__PURE__ */ new Date();
      const sampleProducts = [
        {
          id: crypto3.randomUUID(),
          name: "Kaos Combed 30s + Sablon Manual / DTF",
          division: "sablon",
          unit: "pcs",
          sellPrice: 78e3,
          hppUnit: 55e3,
          hppComponents: [
            { label: "Kaos Polos Combed 30s (Supplier)", amount: 35e3, mode: "per_unit" },
            { label: "Ongkos Cetak Sablon Manual / DTF", amount: 15e3, mode: "per_unit" },
            { label: "Ongkos Pekerja / Operator", amount: 3e3, mode: "per_unit" },
            { label: "Listrik, Press & Kemasan Plastik", amount: 2e3, mode: "per_unit" }
          ],
          notes: "Best seller kaos komunitas & event minimal 12 pcs"
        },
        {
          id: crypto3.randomUUID(),
          name: "Spanduk / Banner Flexi 280gr Outdoor",
          division: "percetakan",
          unit: "m\xB2",
          sellPrice: 28e3,
          hppUnit: 14500,
          hppComponents: [
            { label: "Bahan Flexi 280gr", amount: 8500, mode: "per_unit" },
            { label: "Tinta Solvent & Listrik Mesin", amount: 3500, mode: "per_unit" },
            { label: "Mata Ayam + Lem Finishing + Pekerja", amount: 2500, mode: "per_unit" }
          ],
          notes: "Termasuk mata ayam sudut standar"
        },
        {
          id: crypto3.randomUUID(),
          name: "Stiker Vinyl A3+ Kiss Cut (Anti Air)",
          division: "percetakan",
          unit: "lembar",
          sellPrice: 18e3,
          hppUnit: 9200,
          hppComponents: [
            { label: "Bahan Stiker Vinyl A3+", amount: 4500, mode: "per_unit" },
            { label: "Toner / Klik Mesin Print A3", amount: 2700, mode: "per_unit" },
            { label: "Cutting Plotter & Operator", amount: 2e3, mode: "per_unit" }
          ],
          notes: "Cocok untuk label kemasan UMKM minuman/makanan"
        },
        {
          id: crypto3.randomUUID(),
          name: "Totebag Kanvas + Sablon DTF A4",
          division: "sablon",
          unit: "pcs",
          sellPrice: 45e3,
          hppUnit: 29e3,
          hppComponents: [
            { label: "Totebag Kanvas Polos", amount: 16e3, mode: "per_unit" },
            { label: "Print Film DTF + Powder", amount: 9e3, mode: "per_unit" },
            { label: "Ongkos Press Pekerja", amount: 2500, mode: "per_unit" },
            { label: "Listrik & Kemasan", amount: 1500, mode: "per_unit" }
          ],
          notes: "Cocok untuk seminar & souvenir kantor"
        }
      ];
      await tx.insert(products).values(
        sampleProducts.map((p) => ({
          ...p,
          ownerId: uid,
          createdAt: now,
          updatedAt: now
        }))
      );
      const sampleMaterials = [
        {
          id: crypto3.randomUUID(),
          name: "Kaos Polos Cotton Combed 30s Hitam (L)",
          category: "kaos_kain",
          division: "sablon",
          stock: 24,
          minStock: 30,
          unit: "pcs",
          lastBuyPrice: 35e3,
          supplier: "Grosir Kaos Bandung Jaya",
          notes: "Stok menipis, perlu restok sebelum akhir pekan"
        },
        {
          id: crypto3.randomUUID(),
          name: "Tinta Plastisol Putih Super White",
          category: "tinta",
          division: "sablon",
          stock: 3,
          minStock: 5,
          unit: "kg",
          lastBuyPrice: 145e3,
          supplier: "Toko Sablon Nusantara",
          notes: "Fast moving untuk sablon kaos gelap"
        },
        {
          id: crypto3.randomUUID(),
          name: "Roll Bahan Banner Flexi 280gr (3.2m x 70m)",
          category: "kertas_media",
          division: "percetakan",
          stock: 6,
          minStock: 2,
          unit: "roll",
          lastBuyPrice: 125e4,
          supplier: "PT Media Grafika",
          notes: "Aman untuk produksi 3 minggu ke depan"
        },
        {
          id: crypto3.randomUUID(),
          name: "PET Film DTF 60cm (100m)",
          category: "kimia_sablon",
          division: "sablon",
          stock: 4,
          minStock: 2,
          unit: "roll",
          lastBuyPrice: 78e4,
          supplier: "DTF Supply ID",
          notes: "Cold & hot peel"
        }
      ];
      await tx.insert(materials).values(
        sampleMaterials.map((m) => ({
          ...m,
          ownerId: uid,
          createdAt: now,
          updatedAt: now
        }))
      );
      const sampleOrders = [
        {
          id: crypto3.randomUUID(),
          invoiceNumber: "INV101",
          customerName: "Komunitas Trail Merdeka",
          customerPhone: "081234567890",
          division: "sablon",
          orderDate: monthsAgoISO(0, 6),
          deadlineDate: monthsAgoISO(0, 14),
          items: [
            {
              productId: sampleProducts[0].id,
              name: sampleProducts[0].name,
              qty: 50,
              unit: "pcs",
              price: 78e3,
              hppUnit: 55e3,
              subtotal: 39e5
            }
          ],
          discount: 0,
          totalAmount: 39e5,
          totalHpp: 275e4,
          paidAmount: 2e6,
          remainingAmount: 19e5,
          paymentStatus: "dp",
          productionStatus: "proses",
          paymentMethod: "transfer",
          notes: "DP 50% sudah masuk via BCA, pelunasan saat ambil barang"
        },
        {
          id: crypto3.randomUUID(),
          invoiceNumber: "INV102",
          customerName: "Kopi Senja Roastery",
          customerPhone: "085611223344",
          division: "percetakan",
          orderDate: monthsAgoISO(0, 10),
          deadlineDate: monthsAgoISO(0, 12),
          items: [
            {
              productId: sampleProducts[2].id,
              name: sampleProducts[2].name,
              qty: 80,
              unit: "lembar",
              price: 18e3,
              hppUnit: 9200,
              subtotal: 144e4
            },
            {
              productId: sampleProducts[1].id,
              name: sampleProducts[1].name,
              qty: 18,
              unit: "m\xB2",
              price: 28e3,
              hppUnit: 14500,
              subtotal: 504e3
            }
          ],
          discount: 44e3,
          totalAmount: 19e5,
          totalHpp: 997e3,
          paidAmount: 19e5,
          remainingAmount: 0,
          paymentStatus: "lunas",
          productionStatus: "selesai",
          paymentMethod: "qris",
          notes: "Siap diambil besok pagi"
        },
        {
          id: crypto3.randomUUID(),
          invoiceNumber: "INV103",
          customerName: "Raka Pratama",
          customerPhone: "081277889900",
          division: "sablon",
          orderDate: monthsAgoISO(0, 14),
          deadlineDate: monthsAgoISO(0, 19),
          items: [
            {
              productId: "",
              name: "Kaos Hitam 24s L + Sablon",
              qty: 1,
              unit: "pcs",
              price: 75e3,
              hppUnit: 0,
              subtotal: 75e3
            }
          ],
          discount: 0,
          totalAmount: 75e3,
          totalHpp: 0,
          paidAmount: 75e3,
          remainingAmount: 0,
          paymentStatus: "lunas",
          productionStatus: "selesai",
          paymentMethod: "transfer",
          notes: "Order contoh yang HPP-nya belum dimasukkan (siap dipilih di Riwayat HPP)"
        },
        {
          id: crypto3.randomUUID(),
          invoiceNumber: "INV094",
          customerName: "PT Sinar Karya Mandiri",
          customerPhone: "081398765432",
          division: "sablon",
          orderDate: monthsAgoISO(1, 15),
          deadlineDate: monthsAgoISO(1, 22),
          items: [
            {
              productId: sampleProducts[3].id,
              name: sampleProducts[3].name,
              qty: 100,
              unit: "pcs",
              price: 45e3,
              hppUnit: 29e3,
              subtotal: 45e5
            }
          ],
          discount: 0,
          totalAmount: 45e5,
          totalHpp: 29e5,
          paidAmount: 45e5,
          remainingAmount: 0,
          paymentStatus: "lunas",
          productionStatus: "diambil",
          paymentMethod: "transfer",
          notes: "Event gathering kantor"
        }
      ];
      await tx.insert(orders).values(
        sampleOrders.map((o) => ({
          ...o,
          ownerId: uid,
          shirtSpec: null,
          createdAt: now,
          updatedAt: now
        }))
      );
      const hppSeeds = sampleOrders.filter((o) => o.totalHpp > 0).map((o) => {
        const totalQty = Math.max(1, o.items.reduce((s, it) => s + (Number(it.qty) || 0), 0));
        const boronganCost = o.invoiceNumber === "INV101" ? 175e3 : o.invoiceNumber === "INV094" ? 25e4 : 9e4;
        const otherCost = o.invoiceNumber === "INV101" ? 75e3 : o.invoiceNumber === "INV094" ? 15e4 : 45e3;
        const grossProfit = o.totalAmount - o.totalHpp;
        const netProfit = grossProfit - boronganCost - otherCost;
        return {
          id: crypto3.randomUUID(),
          ownerId: uid,
          sourceType: "order",
          orderId: o.id,
          invoiceNumber: o.invoiceNumber,
          customerName: o.customerName,
          division: o.division,
          recordDate: o.orderDate,
          itemName: o.items.map((it) => it.name).join(", ").slice(0, 160),
          qty: totalQty,
          unit: o.items[0]?.unit || "pcs",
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
          updatedAt: now
        };
      });
      if (hppSeeds.length > 0) {
        await tx.insert(hppRecords).values(hppSeeds);
      }
      const multiMonthSnapshots = [
        { mAgo: 5, cetak: 62e5, sablon: 84e5, bahan: 64e5, gaji: 28e5, lain: 135e4 },
        { mAgo: 4, cetak: 71e5, sablon: 92e5, bahan: 71e5, gaji: 31e5, lain: 145e4 },
        { mAgo: 3, cetak: 68e5, sablon: 105e5, bahan: 78e5, gaji: 325e4, lain: 15e5 },
        { mAgo: 2, cetak: 83e5, sablon: 112e5, bahan: 84e5, gaji: 35e5, lain: 16e5 },
        { mAgo: 1, cetak: 91e5, sablon: 128e5, bahan: 92e5, gaji: 38e5, lain: 175e4 },
        { mAgo: 0, cetak: 54e5, sablon: 89e5, bahan: 58e5, gaji: 245e4, lain: 142e4 }
      ];
      const txSeeds = multiMonthSnapshots.flatMap((snap) => [
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pemasukan",
          division: "percetakan",
          expenseGroup: "penjualan",
          category: "Order Percetakan",
          description: "Pembayaran order spanduk, stiker & brosur",
          amount: snap.cetak,
          paymentMethod: "transfer",
          date: monthsAgoISO(snap.mAgo, 8),
          referenceType: "manual",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pemasukan",
          division: "sablon",
          expenseGroup: "penjualan",
          category: "Order Sablon",
          description: "Pembayaran order kaos sablon manual & DTF",
          amount: snap.sablon,
          paymentMethod: "transfer",
          date: monthsAgoISO(snap.mAgo, 11),
          referenceType: "manual",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: "sablon",
          expenseGroup: "bahan_baku",
          category: "Bahan Baku Kaos & Tinta",
          description: "Belanja kaos polos supplier, tinta & film DTF",
          amount: snap.bahan,
          paymentMethod: "transfer",
          date: monthsAgoISO(snap.mAgo, 9),
          referenceType: "manual",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: "umum",
          expenseGroup: "gaji_karyawan",
          category: "Gaji & Upah Karyawan",
          description: "Pembayaran upah harian & borongan tim produksi",
          amount: snap.gaji,
          paymentMethod: "tunai",
          date: monthsAgoISO(snap.mAgo, 15),
          referenceType: "manual",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          type: "pengeluaran",
          division: "umum",
          expenseGroup: "biaya_lain_lain",
          category: "Listrik, Sewa & Operasional",
          description: "Token listrik workshop, internet, perawatan mesin & konsumsi",
          amount: snap.lain,
          paymentMethod: "qris",
          date: monthsAgoISO(snap.mAgo, 16),
          referenceType: "manual",
          referenceId: "",
          createdAt: now,
          updatedAt: now
        }
      ]);
      await tx.insert(transactions).values(txSeeds);
      const emp1Id = crypto3.randomUUID();
      const emp2Id = crypto3.randomUUID();
      await tx.insert(employees).values([
        {
          id: emp1Id,
          ownerId: uid,
          name: "Budi Santoso",
          role: "Tukang Sablon Manual & DTF",
          phone: "081299887766",
          payScheme: "borongan",
          defaultRate: 3e3,
          isActive: true,
          createdAt: now,
          updatedAt: now
        },
        {
          id: emp2Id,
          ownerId: uid,
          name: "Rina Kusuma",
          role: "Operator Cetak & Desainer",
          phone: "085744332211",
          payScheme: "harian",
          defaultRate: 11e4,
          isActive: true,
          createdAt: now,
          updatedAt: now
        }
      ]);
      await tx.insert(payrollLogs).values([
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          employeeId: emp1Id,
          employeeName: "Budi Santoso",
          employeeRole: "Tukang Sablon Manual & DTF",
          workDate: monthsAgoISO(0, 12),
          payType: "borongan",
          jobDescription: "Sablon Manual Kaos Komunitas Trail (2 sisi)",
          quantity: 50,
          unitLabel: "pcs",
          rate: 3e3,
          bonus: 25e3,
          deduction: 0,
          netAmount: 175e3,
          status: "belum_dibayar",
          paidDate: "",
          notes: "Bonus lembur selesai tepat waktu",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          employeeId: emp1Id,
          employeeName: "Budi Santoso",
          employeeRole: "Tukang Sablon Manual & DTF",
          workDate: monthsAgoISO(0, 14),
          payType: "borongan",
          jobDescription: "Press Sablon DTF Totebag Kanvas",
          quantity: 60,
          unitLabel: "pcs",
          rate: 2500,
          bonus: 0,
          deduction: 2e4,
          netAmount: 13e4,
          status: "belum_dibayar",
          paidDate: "",
          notes: "Potongan kasbon Rp20.000",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto3.randomUUID(),
          ownerId: uid,
          employeeId: emp2Id,
          employeeName: "Rina Kusuma",
          employeeRole: "Operator Cetak & Desainer",
          workDate: monthsAgoISO(0, 15),
          payType: "harian",
          jobDescription: "Operator Cetak Banner, Stiker & Layout Desain",
          quantity: 6,
          unitLabel: "hari",
          rate: 11e4,
          bonus: 5e4,
          deduction: 0,
          netAmount: 71e4,
          status: "belum_dibayar",
          paidDate: "",
          notes: "Kerja Senin\u2013Sabtu + bonus target",
          createdAt: now,
          updatedAt: now
        }
      ]);
    });
  } catch (error) {
    wrapDbError("seedSampleBusinessDataRepo", error);
  }
}
async function resetWorkspaceRepo(uid) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(hppRecords).where(eq2(hppRecords.ownerId, uid));
      await tx.delete(payrollLogs).where(eq2(payrollLogs.ownerId, uid));
      await tx.delete(employees).where(eq2(employees.ownerId, uid));
      await tx.delete(materials).where(eq2(materials.ownerId, uid));
      await tx.delete(transactions).where(eq2(transactions.ownerId, uid));
      await tx.delete(orders).where(eq2(orders.ownerId, uid));
      await tx.delete(products).where(eq2(products.ownerId, uid));
    });
  } catch (error) {
    wrapDbError("resetWorkspaceRepo", error);
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var distDir = path.resolve(__dirname, "dist");
var distIndex = path.join(distDir, "index.html");
var isProd = process.env.NODE_ENV === "production" || process.env.npm_lifecycle_event === "start" || process.env.npm_lifecycle_event !== "dev" && fs.existsSync(distIndex);
function handleApiError(res, err, fallbackMessage) {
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
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum dikonfigurasi di server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "tinta",
  "kaos_kain",
  "kertas_media",
  "kimia_sablon",
  "finishing",
  "lainnya"
]);
var VALID_DIVISIONS = /* @__PURE__ */ new Set(["percetakan", "sablon"]);
var authAttemptsByIp = /* @__PURE__ */ new Map();
function isAuthRateLimited(req) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 5 * 60 * 1e3;
  const recent = (authAttemptsByIp.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    authAttemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  authAttemptsByIp.set(ip, recent);
  return false;
}
function createApiApp() {
  const app2 = express();
  app2.set("trust proxy", 1);
  app2.use(express.json({ limit: "15mb" }));
  app2.get(["/api/health", "/healthz"], (_req, res) => {
    res.status(200).json({ status: "ok" });
  });
  app2.post("/api/auth/register", async (req, res) => {
    if (isAuthRateLimited(req)) {
      res.status(429).json({ error: "Terlalu banyak percobaan. Silakan tunggu beberapa menit." });
      return;
    }
    try {
      const { name, email, password } = req.body || {};
      const session = await registerPasswordUser(
        String(name || ""),
        String(email || ""),
        String(password || "")
      );
      res.status(201).json(session);
    } catch (err) {
      if (err instanceof AuthInputError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      handleApiError(res, err, "Gagal mendaftarkan akun baru.");
    }
  });
  app2.post("/api/auth/login", async (req, res) => {
    if (isAuthRateLimited(req)) {
      res.status(429).json({ error: "Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit." });
      return;
    }
    try {
      const { email, password } = req.body || {};
      const session = await loginPasswordUser(String(email || ""), String(password || ""));
      res.json(session);
    } catch (err) {
      if (err instanceof AuthInputError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      handleApiError(res, err, "Gagal masuk ke akun.");
    }
  });
  app2.post("/api/auth/logout", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice("Bearer ".length).trim();
      if (token.startsWith("ck_")) {
        await revokeLocalSessionToken(token);
      }
    }
    res.json({ ok: true });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({
      uid: req.user.uid,
      email: req.user.email || null,
      displayName: req.user.name || null
    });
  });
  app2.get("/api/workspace", requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const displayName = typeof req.user?.name === "string" ? req.user.name : void 0;
      const workspace = await getWorkspaceData(uid, displayName);
      res.json(workspace);
    } catch (err) {
      handleApiError(res, err, "Gagal memuat data toko dari server.");
    }
  });
  app2.put("/api/shop-profile", requireAuth, async (req, res) => {
    try {
      const saved = await upsertShopProfile(req.user.uid, req.body || {});
      res.json(saved);
    } catch (err) {
      handleApiError(res, err, "Gagal menyimpan identitas toko.");
    }
  });
  app2.post("/api/products", requireAuth, async (req, res) => {
    try {
      const created = await saveProductRepo(req.user.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, "Gagal menambahkan produk.");
    }
  });
  app2.put("/api/products/:id", requireAuth, async (req, res) => {
    try {
      const updated = await saveProductRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui produk.");
    }
  });
  app2.delete("/api/products/:id", requireAuth, async (req, res) => {
    try {
      await deleteProductRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus produk.");
    }
  });
  app2.post("/api/orders", requireAuth, async (req, res) => {
    try {
      const { data, autoLogCash, hppOptions } = req.body || {};
      if (!data || typeof data !== "object") {
        throw new HttpValidationError("Payload order tidak valid.");
      }
      const result = await createOrderRepo(
        req.user.uid,
        data,
        Boolean(autoLogCash),
        hppOptions
      );
      res.status(201).json(result);
    } catch (err) {
      handleApiError(res, err, "Gagal membuat order baru.");
    }
  });
  app2.put("/api/orders/:id", requireAuth, async (req, res) => {
    try {
      const { data, hppOptions } = req.body || {};
      if (!data || typeof data !== "object") {
        throw new HttpValidationError("Payload perubahan order tidak valid.");
      }
      const updated = await updateOrderRepo(
        req.user.uid,
        String(req.params.id),
        data,
        hppOptions
      );
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal menyimpan perubahan order.");
    }
  });
  app2.post("/api/orders/:id/payment", requireAuth, async (req, res) => {
    try {
      const { addedPayment, method, paymentDate, autoLogCash } = req.body || {};
      const result = await recordOrderPaymentRepo(
        req.user.uid,
        String(req.params.id),
        Number(addedPayment) || 0,
        method,
        paymentDate,
        Boolean(autoLogCash)
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, "Gagal mencatat pembayaran order.");
    }
  });
  app2.patch("/api/orders/:id/production-status", requireAuth, async (req, res) => {
    try {
      const { status } = req.body || {};
      const updated = await updateOrderProductionStatusRepo(
        req.user.uid,
        String(req.params.id),
        status
      );
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui status produksi.");
    }
  });
  app2.delete("/api/orders/:id", requireAuth, async (req, res) => {
    try {
      await deleteOrderRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus order.");
    }
  });
  app2.post("/api/hpp-records", requireAuth, async (req, res) => {
    try {
      const id = await saveHppRecordRepo(req.user.uid, req.body || {});
      res.status(201).json({ id });
    } catch (err) {
      handleApiError(res, err, "Gagal menyimpan catatan HPP.");
    }
  });
  app2.put("/api/hpp-records/:id", requireAuth, async (req, res) => {
    try {
      const id = await saveHppRecordRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json({ id });
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui catatan HPP.");
    }
  });
  app2.delete("/api/hpp-records/:id", requireAuth, async (req, res) => {
    try {
      await deleteHppRecordRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus catatan HPP.");
    }
  });
  app2.post("/api/transactions", requireAuth, async (req, res) => {
    try {
      const created = await saveTransactionRepo(req.user.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, "Gagal mencatat transaksi kas.");
    }
  });
  app2.put("/api/transactions/:id", requireAuth, async (req, res) => {
    try {
      const updated = await saveTransactionRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui transaksi kas.");
    }
  });
  app2.delete("/api/transactions/:id", requireAuth, async (req, res) => {
    try {
      await deleteTransactionRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus transaksi kas.");
    }
  });
  app2.post("/api/materials", requireAuth, async (req, res) => {
    try {
      const created = await saveMaterialRepo(req.user.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, "Gagal menambahkan bahan baku.");
    }
  });
  app2.put("/api/materials/:id", requireAuth, async (req, res) => {
    try {
      const updated = await saveMaterialRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui data bahan baku.");
    }
  });
  app2.post("/api/materials/:id/adjust-stock", requireAuth, async (req, res) => {
    try {
      const { delta, unitBuyPrice, logExpense, paymentMethod, date } = req.body || {};
      const result = await adjustMaterialStockRepo(
        req.user.uid,
        String(req.params.id),
        Number(delta) || 0,
        Number(unitBuyPrice) || 0,
        Boolean(logExpense),
        paymentMethod,
        date
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui stok bahan.");
    }
  });
  app2.post("/api/materials/import-receipt", requireAuth, async (req, res) => {
    try {
      const result = await importMaterialsFromReceiptRepo(req.user.uid, req.body || {});
      res.json(result);
    } catch (err) {
      handleApiError(res, err, "Gagal mengimpor stok dari nota.");
    }
  });
  app2.delete("/api/materials/:id", requireAuth, async (req, res) => {
    try {
      await deleteMaterialRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus bahan baku.");
    }
  });
  app2.post("/api/employees", requireAuth, async (req, res) => {
    try {
      const created = await saveEmployeeRepo(req.user.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, "Gagal menambahkan karyawan.");
    }
  });
  app2.put("/api/employees/:id", requireAuth, async (req, res) => {
    try {
      const updated = await saveEmployeeRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui data karyawan.");
    }
  });
  app2.delete("/api/employees/:id", requireAuth, async (req, res) => {
    try {
      await deleteEmployeeRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus data karyawan.");
    }
  });
  app2.post("/api/payroll-logs", requireAuth, async (req, res) => {
    try {
      const created = await savePayrollLogRepo(req.user.uid, req.body || {});
      res.status(201).json(created);
    } catch (err) {
      handleApiError(res, err, "Gagal mencatat upah kerja.");
    }
  });
  app2.put("/api/payroll-logs/:id", requireAuth, async (req, res) => {
    try {
      const updated = await savePayrollLogRepo(req.user.uid, req.body || {}, String(req.params.id));
      res.json(updated);
    } catch (err) {
      handleApiError(res, err, "Gagal memperbarui catatan kerja.");
    }
  });
  app2.delete("/api/payroll-logs/:id", requireAuth, async (req, res) => {
    try {
      await deletePayrollLogRepo(req.user.uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal menghapus catatan kerja.");
    }
  });
  app2.post("/api/payroll-logs/pay", requireAuth, async (req, res) => {
    try {
      const { logIds, employeeName, paymentMethod, paidDate, logToCash, kasbonDeduction } = req.body || {};
      const result = await markPayrollPaidAndLogCashRepo(
        req.user.uid,
        Array.isArray(logIds) ? logIds : [],
        String(employeeName || ""),
        paymentMethod,
        paidDate,
        Boolean(logToCash),
        Number(kasbonDeduction) || 0
      );
      res.json(result);
    } catch (err) {
      handleApiError(res, err, "Gagal memproses pembayaran gaji.");
    }
  });
  app2.post("/api/seed", requireAuth, async (req, res) => {
    try {
      await seedSampleBusinessDataRepo(req.user.uid);
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal memuat data contoh.");
    }
  });
  app2.post("/api/workspace/reset", requireAuth, async (req, res) => {
    try {
      await resetWorkspaceRepo(req.user.uid);
      res.json({ ok: true });
    } catch (err) {
      handleApiError(res, err, "Gagal mengosongkan data workspace.");
    }
  });
  app2.post("/api/scan-stock-receipt", requireAuth, async (req, res) => {
    try {
      const { imageBase64, mimeType, existingMaterials } = req.body;
      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "Gambar nota atau screenshot tidak ditemukan." });
        return;
      }
      const safeMime = mimeType && /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(mimeType) ? mimeType : "image/jpeg";
      const pureBase64 = imageBase64.includes(",") ? imageBase64.slice(imageBase64.indexOf(",") + 1) : imageBase64;
      const ai = getGeminiClient();
      const existingListText = Array.isArray(existingMaterials) && existingMaterials.length > 0 ? existingMaterials.slice(0, 80).map(
        (m) => `- id="${m.id}" | nama="${m.name}" | satuan="${m.unit}" | divisi="${m.division}" | kategori="${m.category}"`
      ).join("\n") : "(Belum ada daftar bahan baku tersimpan)";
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
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: pureBase64
              }
            },
            {
              text: promptText
            }
          ]
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sourceType: {
                type: Type.STRING,
                description: "nota_supplier atau pembelian_online"
              },
              supplier: {
                type: Type.STRING,
                description: "Nama toko atau supplier"
              },
              purchaseDate: {
                type: Type.STRING,
                description: "Tanggal transaksi YYYY-MM-DD atau string kosong"
              },
              invoiceRef: {
                type: Type.STRING,
                description: "Nomor nota atau nomor pesanan online"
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
                    notes: { type: Type.STRING }
                  },
                  required: ["name", "qty", "unit", "unitPrice", "division", "category"]
                }
              }
            },
            required: ["sourceType", "supplier", "purchaseDate", "invoiceRef", "items"]
          }
        }
      });
      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({
          error: "Tidak ada data yang terbaca dari gambar. Pastikan tulisan nota terlihat jelas."
        });
        return;
      }
      const parsed = JSON.parse(rawText);
      const validIds = new Set(
        Array.isArray(existingMaterials) ? existingMaterials.map((m) => m.id) : []
      );
      const normalizedItems = (Array.isArray(parsed.items) ? parsed.items : []).map((it) => {
        const name = String(it.name || "").trim().slice(0, 120);
        const qty = Math.max(0.1, Number(it.qty) || 1);
        const unit = String(it.unit || "pcs").trim().slice(0, 30) || "pcs";
        const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
        const division = VALID_DIVISIONS.has(String(it.division || "")) ? String(it.division) : "sablon";
        const category = VALID_CATEGORIES.has(String(it.category || "")) ? String(it.category) : "lainnya";
        const matchedMaterialId = it.matchedMaterialId && validIds.has(it.matchedMaterialId) ? it.matchedMaterialId : "";
        const notes = String(it.notes || "").trim().slice(0, 200);
        return {
          name,
          qty,
          unit,
          unitPrice,
          division,
          category,
          matchedMaterialId,
          notes
        };
      }).filter((it) => it.name.length > 0);
      res.json({
        sourceType: parsed.sourceType === "pembelian_online" ? "pembelian_online" : "nota_supplier",
        supplier: String(parsed.supplier || "").trim().slice(0, 120),
        purchaseDate: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.purchaseDate || "")) ? String(parsed.purchaseDate) : "",
        invoiceRef: String(parsed.invoiceRef || "").trim().slice(0, 60),
        items: normalizedItems
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memproses gambar nota.";
      console.error("Error in /api/scan-stock-receipt:", err);
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error: "Kunci API Gemini tidak valid atau belum aktif. Silakan periksa panel Settings > Secrets."
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error: "Batas permintaan pemindaian sementara tercapai. Silakan coba lagi sebentar lagi."
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });
  return app2;
}
async function startServer() {
  const app2 = createApiApp();
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app2.use(vite.middlewares);
  } else {
    let buildPromise = null;
    const ensureDistBuilt = async () => {
      if (fs.existsSync(distIndex)) return;
      if (!buildPromise) {
        buildPromise = (async () => {
          const { build } = await import("vite");
          await build();
        })().finally(() => {
          buildPromise = null;
        });
      }
      await buildPromise;
    };
    app2.use(async (req, _res, next) => {
      if (!fs.existsSync(distIndex) && req.path !== "/api/health" && req.path !== "/healthz") {
        try {
          await ensureDistBuilt();
        } catch (err) {
          console.error("Fallback Vite build failed:", err);
        }
      }
      next();
    });
    app2.use(express.static(distDir));
    app2.get("*", async (_req, res) => {
      try {
        await ensureDistBuilt();
      } catch (err) {
        console.error("Fallback Vite build failed:", err);
      }
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(503).send("Build output not ready.");
      }
    });
  }
  const server = app2.listen(PORT, "0.0.0.0", () => {
    console.log(`CetakKas server running on http://0.0.0.0:${PORT} (${isProd ? "production" : "development"})`);
  });
  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
if (process.env.VERCEL !== "1") {
  startServer().catch((err) => {
    console.error("Fatal server startup error:", err);
    process.exit(1);
  });
}

// src/api-entry.ts
var app = createApiApp();
var api_entry_default = app;
export {
  api_entry_default as default
};
