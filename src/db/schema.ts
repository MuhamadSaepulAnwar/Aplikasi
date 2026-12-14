import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { HppComponent, OrderItem, ShirtProductionSpec } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const userSessions = pgTable('user_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  uid: text('uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const shopProfiles = pgTable('shop_profiles', {
  ownerId: text('owner_id')
    .primaryKey()
    .references(() => users.uid, { onDelete: 'cascade' }),
  shopName: text('shop_name').notNull(),
  tagline: text('tagline').notNull().default(''),
  address: text('address').notNull().default(''),
  phone: text('phone').notNull().default(''),
  ownerName: text('owner_name').notNull().default(''),
  bankInfo: text('bank_info').notNull().default(''),
  invoiceFooter: text('invoice_footer').notNull().default(''),
  logoDataUrl: text('logo_data_url').notNull().default(''),
  accentColor: text('accent_color').notNull().default('#0EA5E9'),
  invoicePrefix: text('invoice_prefix').notNull().default('INV'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  division: text('division').notNull(),
  unit: text('unit').notNull().default('pcs'),
  sellPrice: bigint('sell_price', { mode: 'number' }).notNull().default(0),
  hppUnit: bigint('hpp_unit', { mode: 'number' }).notNull().default(0),
  hppComponents: jsonb('hpp_components').$type<HppComponent[]>().notNull().default([]),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  invoiceNumber: text('invoice_number').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull().default(''),
  division: text('division').notNull(),
  orderDate: text('order_date').notNull(),
  deadlineDate: text('deadline_date').notNull().default(''),
  items: jsonb('items').$type<OrderItem[]>().notNull().default([]),
  discount: bigint('discount', { mode: 'number' }).notNull().default(0),
  totalAmount: bigint('total_amount', { mode: 'number' }).notNull().default(0),
  totalHpp: bigint('total_hpp', { mode: 'number' }).notNull().default(0),
  paidAmount: bigint('paid_amount', { mode: 'number' }).notNull().default(0),
  remainingAmount: bigint('remaining_amount', { mode: 'number' }).notNull().default(0),
  paymentStatus: text('payment_status').notNull(),
  productionStatus: text('production_status').notNull(),
  paymentMethod: text('payment_method').notNull(),
  notes: text('notes').notNull().default(''),
  shirtSpec: jsonb('shirt_spec').$type<ShirtProductionSpec | null>(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const transactions = pgTable('transactions', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  division: text('division').notNull(),
  expenseGroup: text('expense_group').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull().default(0),
  paymentMethod: text('payment_method').notNull(),
  date: text('date').notNull(),
  referenceType: text('reference_type').notNull().default('manual'),
  referenceId: text('reference_id').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const materials = pgTable('materials', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  category: text('category').notNull(),
  division: text('division').notNull(),
  stock: doublePrecision('stock').notNull().default(0),
  minStock: doublePrecision('min_stock').notNull().default(0),
  unit: text('unit').notNull().default('pcs'),
  lastBuyPrice: bigint('last_buy_price', { mode: 'number' }).notNull().default(0),
  supplier: text('supplier').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const employees = pgTable('employees', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  role: text('role').notNull().default(''),
  phone: text('phone').notNull().default(''),
  payScheme: text('pay_scheme').notNull(),
  defaultRate: bigint('default_rate', { mode: 'number' }).notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const payrollLogs = pgTable('payroll_logs', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  employeeId: text('employee_id').notNull(),
  employeeName: text('employee_name').notNull(),
  employeeRole: text('employee_role').notNull().default(''),
  workDate: text('work_date').notNull(),
  payType: text('pay_type').notNull(),
  jobDescription: text('job_description').notNull(),
  quantity: doublePrecision('quantity').notNull().default(1),
  unitLabel: text('unit_label').notNull().default('pcs'),
  rate: bigint('rate', { mode: 'number' }).notNull().default(0),
  bonus: bigint('bonus', { mode: 'number' }).notNull().default(0),
  deduction: bigint('deduction', { mode: 'number' }).notNull().default(0),
  netAmount: bigint('net_amount', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('belum_dibayar'),
  paidDate: text('paid_date').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const hppRecords = pgTable('hpp_records', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  sourceType: text('source_type').notNull(),
  orderId: text('order_id').notNull().default(''),
  invoiceNumber: text('invoice_number').notNull().default(''),
  customerName: text('customer_name').notNull().default(''),
  division: text('division').notNull(),
  recordDate: text('record_date').notNull(),
  itemName: text('item_name').notNull(),
  qty: doublePrecision('qty').notNull().default(1),
  unit: text('unit').notNull().default('pcs'),
  sellPriceTotal: bigint('sell_price_total', { mode: 'number' }).notNull().default(0),
  hppUnit: bigint('hpp_unit', { mode: 'number' }).notNull().default(0),
  hppTotal: bigint('hpp_total', { mode: 'number' }).notNull().default(0),
  boronganCost: bigint('borongan_cost', { mode: 'number' }).notNull().default(0),
  otherCost: bigint('other_cost', { mode: 'number' }).notNull().default(0),
  grossProfit: bigint('gross_profit', { mode: 'number' }).notNull().default(0),
  netProfit: bigint('net_profit', { mode: 'number' }).notNull().default(0),
  hppComponents: jsonb('hpp_components').$type<HppComponent[]>().notNull().default([]),
  syncToCash: boolean('sync_to_cash').notNull().default(false),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  shopProfile: one(shopProfiles, {
    fields: [users.uid],
    references: [shopProfiles.ownerId],
  }),
  products: many(products),
  orders: many(orders),
  transactions: many(transactions),
  materials: many(materials),
  employees: many(employees),
  payrollLogs: many(payrollLogs),
  hppRecords: many(hppRecords),
}));
