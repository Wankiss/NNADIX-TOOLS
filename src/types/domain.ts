export type UserRole = 'ADMIN' | 'CASHIER';

export type PaymentStatus = 'PAID' | 'PARTIALLY_PAID' | 'UNPAID' | 'OVERDUE';

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'POS_CARD';

export type MovementType =
  | 'OPENING'
  | 'RESTOCK'
  | 'SALE'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT';

export type AppPage =
  | 'dashboard'
  | 'products'
  | 'product-details'
  | 'restock'
  | 'sales'
  | 'sales-history'
  | 'inventory'
  | 'pending'
  | 'track-invoice'
  | 'customers'
  | 'reports'
  | 'users'
  | 'settings';

export interface User {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  active: boolean;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  /** Stored in integer minor units (kobo: 100 = ₦1) */
  costPrice: number;
  currentStock: number;
  minStockLevel: number;
  /** Built-in artwork key or compressed local data URL */
  imageRef: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  type: MovementType;
  /** Positive for stock-in, negative for stock-out */
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reference: string;
  userId: string;
  userName: string;
  businessDate: string;
  createdAt: number;
  notes: string;
}

export interface RestockRecord {
  id: string;
  reference: string;
  productId: string;
  quantity: number;
  /** Integer minor units */
  unitPurchaseCost: number;
  totalPurchaseCost: number;
  supplierName: string;
  userId: string;
  userName: string;
  businessDate: string;
  createdAt: number;
  notes: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  notes: string;
  createdAt: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  cashierId: string;
  cashierName: string;
  businessDate: string;
  createdAt: number;
  dueDate: string | null;
  /** Integer minor units */
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  amountPaid: number;
  paymentStatus: PaymentStatus;
  notes: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  /** Snapshot of product costPrice at sale time (minor units) */
  unitCostSnapshot: number;
  /** Actual dynamic selling price entered at POS (minor units) */
  unitSellingPrice: number;
  lineTotal: number;
  lineGrossProfit: number;
}

export interface Payment {
  id: string;
  saleId: string;
  invoiceNumber: string;
  amount: number;
  method: PaymentMethod;
  userId: string;
  userName: string;
  businessDate: string;
  createdAt: number;
  notes: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType:
    | 'PRODUCT'
    | 'RESTOCK'
    | 'SALE'
    | 'PAYMENT'
    | 'STOCK_ADJUSTMENT'
    | 'USER'
    | 'SETTINGS'
    | 'CATEGORY'
    | 'BACKUP';
  entityRef: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  createdAt: number;
}

export interface BusinessSettings {
  id: 'default';
  businessName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  invoicePrefix: string;
  invoiceFooter: string;
  businessStampText: string;
  defaultMinStock: number;
  allowCashierCostView: boolean;
  defaultPaymentTermsDays: number;
  logoDataUrl?: string;
  logoShowWordmark?: boolean;
  invoiceLogoDataUrl?: string;
  invoiceLogoShowWordmark?: boolean;
  signatureDataUrl?: string;
  partialStampDataUrl?: string;
  paidStampDataUrl?: string;
  updatedAt: number;
}

export interface SequenceCounter {
  key: string;
  nextValue: number;
}

export interface CartDraftLine {
  product: Product;
  quantity: number;
  /** Input string or number in Naira for smooth typing */
  sellingPriceNaira: string;
}
