import { db, ensureDatabaseSeeded } from '../db/database';
import type {
  AuditLog,
  BusinessSettings,
  Category,
  Customer,
  InventoryMovement,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Product,
  RestockRecord,
  Sale,
  SaleItem,
  User,
  UserRole,
} from '../types/domain';
import { formatNaira } from '../utils/currency';
import { createId, generateSalt, hashPassword, verifyPassword } from '../utils/crypto';
import { addDaysToDateKey, getLocalBusinessDate } from '../utils/date';

export class BusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessError';
  }
}

function assertAuthenticated(actor: User | null): asserts actor is User {
  if (!actor || !actor.active) {
    throw new BusinessError('Your session is inactive. Please log in again.');
  }
}

function assertAdmin(actor: User | null): asserts actor is User {
  assertAuthenticated(actor);
  if (actor.role !== 'ADMIN') {
    throw new BusinessError('Permission denied. Administrator access is required.');
  }
}

async function allocateSequence(prefix: string): Promise<string> {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;
  const current = await db.sequences.get(key);
  const nextVal = current ? current.nextValue : 1;
  await db.sequences.put({ key, nextValue: nextVal + 1 });
  return `${prefix}-${year}-${String(nextVal).padStart(5, '0')}`;
}

export function computePaymentStatus(
  totalAmount: number,
  amountPaid: number,
  dueDate: string | null,
): PaymentStatus {
  if (amountPaid >= totalAmount) return 'PAID';
  const today = getLocalBusinessDate();
  if (dueDate && today > dueDate) return 'OVERDUE';
  if (amountPaid > 0) return 'PARTIALLY_PAID';
  return 'UNPAID';
}

export async function authenticateUser(
  username: string,
  password: string,
  expectedRole?: UserRole,
): Promise<User> {
  await ensureDatabaseSeeded();
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser || !password) {
    throw new BusinessError('Enter both username and password.');
  }
  const user = await db.users
    .filter((u) => u.username.toLowerCase() === cleanUser)
    .first();

  if (!user) {
    throw new BusinessError('Invalid username or password.');
  }
  if (!user.active) {
    throw new BusinessError('This account has been deactivated by an Administrator.');
  }
  if (expectedRole && user.role !== expectedRole) {
    throw new BusinessError(
      `This account is registered as ${user.role}. Switch role tab or use a ${expectedRole} account.`,
    );
  }
  const ok = await verifyPassword(password, user.passwordSalt, user.passwordHash);
  if (!ok) {
    throw new BusinessError('Invalid username or password.');
  }
  return user;
}

export async function createProductWithOpeningStock(
  actor: User | null,
  input: {
    name: string;
    code: string;
    categoryId: string;
    costPriceKobo: number;
    openingStock: number;
    minStockLevel: number;
    imageRef: string;
  },
): Promise<Product> {
  assertAdmin(actor);
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();

  if (!name) throw new BusinessError('Product name is required.');
  if (!code) throw new BusinessError('Product code / SKU is required.');
  if (input.costPriceKobo <= 0) {
    throw new BusinessError('Cost price must be greater than zero.');
  }
  if (input.openingStock < 0 || !Number.isInteger(input.openingStock)) {
    throw new BusinessError('Opening stock must be a whole number of 0 or more.');
  }
  if (input.minStockLevel < 0 || !Number.isInteger(input.minStockLevel)) {
    throw new BusinessError('Minimum stock level must be a whole number of 0 or more.');
  }

  const duplicate = await db.products
    .filter((p) => p.code.toUpperCase() === code)
    .first();
  if (duplicate) {
    throw new BusinessError(`Product code "${code}" already exists.`);
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);
  const product: Product = {
    id: createId(),
    name,
    code,
    categoryId: input.categoryId,
    costPrice: input.costPriceKobo,
    currentStock: input.openingStock,
    minStockLevel: input.minStockLevel,
    imageRef: input.imageRef || 'art:impact-drill',
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction(
    'rw',
    [db.products, db.inventoryMovements, db.auditLogs],
    async () => {
      await db.products.add(product);

      if (input.openingStock > 0) {
        await db.inventoryMovements.add({
          id: createId(),
          productId: product.id,
          type: 'OPENING',
          quantityDelta: input.openingStock,
          previousStock: 0,
          newStock: input.openingStock,
          reference: `OPEN-${code}`,
          userId: actor.id,
          userName: actor.name,
          businessDate: today,
          createdAt: now,
          notes: 'Opening stock on product creation',
        });
      }

      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'PRODUCT_CREATED',
        entityType: 'PRODUCT',
        entityRef: code,
        newValue: `${name} · Cost ${formatNaira(input.costPriceKobo)} · Opening ${input.openingStock}`,
        createdAt: now,
      });
    },
  );

  return product;
}

export async function updateProductDetails(
  actor: User | null,
  productId: string,
  updates: {
    name: string;
    code: string;
    categoryId: string;
    costPriceKobo: number;
    minStockLevel: number;
    imageRef: string;
    active: boolean;
  },
): Promise<Product> {
  assertAdmin(actor);
  const existing = await db.products.get(productId);
  if (!existing) throw new BusinessError('Product not found.');

  const name = updates.name.trim();
  const code = updates.code.trim().toUpperCase();
  if (!name || !code) throw new BusinessError('Name and SKU code are required.');
  if (updates.costPriceKobo <= 0) {
    throw new BusinessError('Cost price must be greater than zero.');
  }

  const collision = await db.products
    .filter((p) => p.code.toUpperCase() === code && p.id !== productId)
    .first();
  if (collision) {
    throw new BusinessError(`Another product already uses code "${code}".`);
  }

  const now = Date.now();
  const updated: Product = {
    ...existing,
    name,
    code,
    categoryId: updates.categoryId,
    costPrice: updates.costPriceKobo,
    minStockLevel: updates.minStockLevel,
    imageRef: updates.imageRef || existing.imageRef,
    active: updates.active,
    updatedAt: now,
  };

  await db.transaction('rw', [db.products, db.auditLogs], async () => {
    await db.products.put(updated);
    const changes: string[] = [];
    if (existing.costPrice !== updated.costPrice) {
      changes.push(
        `Cost changed ${formatNaira(existing.costPrice)} -> ${formatNaira(updated.costPrice)}`,
      );
    }
    if (existing.active !== updated.active) {
      changes.push(updated.active ? 'Reactivated' : 'Archived');
    }
    await db.auditLogs.add({
      id: createId(),
      userId: actor.id,
      userName: actor.name,
      action: 'PRODUCT_UPDATED',
      entityType: 'PRODUCT',
      entityRef: updated.code,
      previousValue: `${existing.name} (${formatNaira(existing.costPrice)})`,
      newValue: `${updated.name} (${formatNaira(updated.costPrice)})`,
      reason: changes.join('; ') || 'Details updated',
      createdAt: now,
    });
  });

  return updated;
}

export async function recordRestock(
  actor: User | null,
  input: {
    productId: string;
    quantity: number;
    unitPurchaseCostKobo: number;
    supplierName: string;
    notes: string;
    updateProductCurrentCost: boolean;
  },
): Promise<RestockRecord> {
  assertAdmin(actor);
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new BusinessError('Restock quantity must be a positive whole number.');
  }
  if (input.unitPurchaseCostKobo <= 0) {
    throw new BusinessError('Unit purchase cost must be greater than zero.');
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);

  return db.transaction(
    'rw',
    [db.products, db.restockRecords, db.inventoryMovements, db.auditLogs, db.sequences],
    async () => {
      const product = await db.products.get(input.productId);
      if (!product) throw new BusinessError('Selected product does not exist.');

      const reference = await allocateSequence('RST');
      const previousStock = product.currentStock;
      const newStock = previousStock + input.quantity;
      const totalPurchaseCost = input.unitPurchaseCostKobo * input.quantity;

      const record: RestockRecord = {
        id: createId(),
        reference,
        productId: product.id,
        quantity: input.quantity,
        unitPurchaseCost: input.unitPurchaseCostKobo,
        totalPurchaseCost,
        supplierName: input.supplierName.trim() || 'Direct Supplier',
        userId: actor.id,
        userName: actor.name,
        businessDate: today,
        createdAt: now,
        notes: input.notes.trim(),
      };

      await db.restockRecords.add(record);
      await db.products.update(product.id, {
        currentStock: newStock,
        costPrice: input.updateProductCurrentCost
          ? input.unitPurchaseCostKobo
          : product.costPrice,
        updatedAt: now,
      });

      await db.inventoryMovements.add({
        id: createId(),
        productId: product.id,
        type: 'RESTOCK',
        quantityDelta: input.quantity,
        previousStock,
        newStock,
        reference,
        userId: actor.id,
        userName: actor.name,
        businessDate: today,
        createdAt: now,
        notes: input.notes.trim() || `Restocked from ${record.supplierName}`,
      });

      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'RESTOCK_RECORDED',
        entityType: 'RESTOCK',
        entityRef: reference,
        previousValue: `${previousStock} units`,
        newValue: `${newStock} units (+${input.quantity})`,
        reason: input.updateProductCurrentCost
          ? `Cost updated to ${formatNaira(input.unitPurchaseCostKobo)}`
          : 'Product cost kept unchanged',
        createdAt: now,
      });

      return record;
    },
  );
}

export async function recordStockAdjustment(
  actor: User | null,
  input: {
    productId: string;
    direction: 'IN' | 'OUT';
    quantity: number;
    reason: string;
  },
): Promise<void> {
  assertAdmin(actor);
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new BusinessError('Adjustment quantity must be greater than zero.');
  }
  const reason = input.reason.trim();
  if (!reason) {
    throw new BusinessError('An adjustment reason is required for audit compliance.');
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);
  const delta = input.direction === 'IN' ? input.quantity : -input.quantity;

  await db.transaction(
    'rw',
    [db.products, db.inventoryMovements, db.auditLogs],
    async () => {
      const product = await db.products.get(input.productId);
      if (!product) throw new BusinessError('Product not found.');

      const previousStock = product.currentStock;
      const newStock = previousStock + delta;
      if (newStock < 0) {
        throw new BusinessError(
          `Cannot deduct ${input.quantity} units; only ${previousStock} in stock.`,
        );
      }

      const ref = `ADJ-${now.toString().slice(-6)}`;
      await db.products.update(product.id, {
        currentStock: newStock,
        updatedAt: now,
      });

      await db.inventoryMovements.add({
        id: createId(),
        productId: product.id,
        type: input.direction === 'IN' ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
        quantityDelta: delta,
        previousStock,
        newStock,
        reference: ref,
        userId: actor.id,
        userName: actor.name,
        businessDate: today,
        createdAt: now,
        notes: reason,
      });

      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'STOCK_ADJUSTMENT',
        entityType: 'STOCK_ADJUSTMENT',
        entityRef: `${product.code} (${ref})`,
        previousValue: `${previousStock}`,
        newValue: `${newStock}`,
        reason,
        createdAt: now,
      });
    },
  );
}

export async function createSaleTransaction(
  actor: User | null,
  input: {
    lines: Array<{
      productId: string;
      quantity: number;
      unitSellingPriceKobo: number;
    }>;
    customerId: string | null;
    customerName: string;
    customerPhone: string;
    initialPaymentKobo: number;
    paymentMethod: PaymentMethod;
    dueDate: string | null;
    notes: string;
  },
): Promise<{ sale: Sale; items: SaleItem[]; payments: Payment[] }> {
  assertAuthenticated(actor);

  if (input.lines.length === 0) {
    throw new BusinessError('Add at least one product to the sale.');
  }

  for (const line of input.lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new BusinessError('Every sale line must have a quantity of at least 1.');
    }
    if (line.unitSellingPriceKobo <= 0) {
      throw new BusinessError('Every sale line must have a valid selling price.');
    }
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);

  return db.transaction(
    'rw',
    [
      db.products,
      db.sales,
      db.saleItems,
      db.payments,
      db.inventoryMovements,
      db.auditLogs,
      db.sequences,
      db.settings,
    ],
    async () => {
      const settings = await db.settings.get('default');
      const prefix = settings?.invoicePrefix?.trim() || 'INV';
      const invoiceNumber = await allocateSequence(prefix);

      const saleId = createId();
      const saleItemsToAdd: SaleItem[] = [];
      const movementsToAdd: InventoryMovement[] = [];

      let totalAmount = 0;
      let totalCost = 0;
      let grossProfit = 0;

      // Aggregate quantities per product to guard against duplicate product lines exceeding stock
      const requestedByProduct = new Map<string, number>();
      for (const l of input.lines) {
        requestedByProduct.set(
          l.productId,
          (requestedByProduct.get(l.productId) ?? 0) + l.quantity,
        );
      }

      const productSnapshots = new Map<string, Product>();
      for (const [productId, totalQty] of requestedByProduct.entries()) {
        const product = await db.products.get(productId);
        if (!product || !product.active) {
          throw new BusinessError('One of the selected products is unavailable.');
        }
        if (product.currentStock < totalQty) {
          throw new BusinessError(
            `Insufficient stock for ${product.name}. Available: ${product.currentStock}, requested: ${totalQty}.`,
          );
        }
        productSnapshots.set(productId, { ...product });
      }

      for (const l of input.lines) {
        const product = productSnapshots.get(l.productId)!;
        const previousStock = product.currentStock;
        const newStock = previousStock - l.quantity;
        product.currentStock = newStock;

        const unitCostSnapshot = product.costPrice;
        const lineTotal = l.unitSellingPriceKobo * l.quantity;
        const lineCost = unitCostSnapshot * l.quantity;
        const lineGrossProfit = lineTotal - lineCost;

        totalAmount += lineTotal;
        totalCost += lineCost;
        grossProfit += lineGrossProfit;

        saleItemsToAdd.push({
          id: createId(),
          saleId,
          productId: product.id,
          productName: product.name,
          productCode: product.code,
          quantity: l.quantity,
          unitCostSnapshot,
          unitSellingPrice: l.unitSellingPriceKobo,
          lineTotal,
          lineGrossProfit,
        });

        movementsToAdd.push({
          id: createId(),
          productId: product.id,
          type: 'SALE',
          quantityDelta: -l.quantity,
          previousStock,
          newStock,
          reference: invoiceNumber,
          userId: actor.id,
          userName: actor.name,
          businessDate: today,
          createdAt: now,
          notes: `Sold to ${input.customerName.trim() || 'Walk-in Customer'}`,
        });
      }

      if (input.initialPaymentKobo < 0) {
        throw new BusinessError('Payment amount cannot be negative.');
      }
      if (input.initialPaymentKobo > totalAmount) {
        throw new BusinessError('Payment amount cannot exceed total invoice amount.');
      }

      const isPartialOrUnpaid = input.initialPaymentKobo < totalAmount;
      const cleanCustomerName = input.customerName.trim() || 'Walk-in Customer';
      if (isPartialOrUnpaid && cleanCustomerName === 'Walk-in Customer') {
        throw new BusinessError(
          'Customer details are required for part-payment or unpaid credit invoices.',
        );
      }

      const effectiveDueDate = isPartialOrUnpaid
        ? input.dueDate ||
          addDaysToDateKey(today, settings?.defaultPaymentTermsDays ?? 7)
        : null;

      const paymentStatus = computePaymentStatus(
        totalAmount,
        input.initialPaymentKobo,
        effectiveDueDate,
      );

      const sale: Sale = {
        id: saleId,
        invoiceNumber,
        customerId: input.customerId,
        customerName: cleanCustomerName,
        customerPhone: input.customerPhone.trim(),
        cashierId: actor.id,
        cashierName: actor.name,
        businessDate: today,
        createdAt: now,
        dueDate: effectiveDueDate,
        totalAmount,
        totalCost,
        grossProfit,
        amountPaid: input.initialPaymentKobo,
        paymentStatus,
        notes: input.notes.trim(),
      };

      const paymentsToAdd: Payment[] = [];
      if (input.initialPaymentKobo > 0) {
        paymentsToAdd.push({
          id: createId(),
          saleId,
          invoiceNumber,
          amount: input.initialPaymentKobo,
          method: input.paymentMethod,
          userId: actor.id,
          userName: actor.name,
          businessDate: today,
          createdAt: now,
          notes:
            input.initialPaymentKobo === totalAmount
              ? 'Full payment at checkout'
              : 'Initial installment at checkout',
        });
      }

      // Persist atomically
      for (const product of productSnapshots.values()) {
        await db.products.update(product.id, {
          currentStock: product.currentStock,
          updatedAt: now,
        });
      }
      await db.sales.add(sale);
      await db.saleItems.bulkAdd(saleItemsToAdd);
      await db.inventoryMovements.bulkAdd(movementsToAdd);
      if (paymentsToAdd.length > 0) {
        await db.payments.bulkAdd(paymentsToAdd);
      }
      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'SALE_COMPLETED',
        entityType: 'SALE',
        entityRef: invoiceNumber,
        newValue: `${formatNaira(totalAmount)} (${paymentStatus})`,
        createdAt: now,
      });

      return { sale, items: saleItemsToAdd, payments: paymentsToAdd };
    },
  );
}

export async function recordInstallmentPayment(
  actor: User | null,
  input: {
    saleId: string;
    amountKobo: number;
    method: PaymentMethod;
    notes: string;
  },
): Promise<Sale> {
  assertAuthenticated(actor);
  if (input.amountKobo <= 0) {
    throw new BusinessError('Payment amount must be greater than zero.');
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);

  return db.transaction(
    'rw',
    [db.sales, db.payments, db.auditLogs],
    async () => {
      const sale = await db.sales.get(input.saleId);
      if (!sale) throw new BusinessError('Invoice not found.');

      const remaining = sale.totalAmount - sale.amountPaid;
      if (remaining <= 0) {
        throw new BusinessError('This invoice is already fully paid.');
      }
      if (input.amountKobo > remaining) {
        throw new BusinessError(
          `Payment exceeds outstanding balance of ${formatNaira(remaining)}.`,
        );
      }

      const newPaid = sale.amountPaid + input.amountKobo;
      const newStatus = computePaymentStatus(sale.totalAmount, newPaid, sale.dueDate);

      const payment: Payment = {
        id: createId(),
        saleId: sale.id,
        invoiceNumber: sale.invoiceNumber,
        amount: input.amountKobo,
        method: input.method,
        userId: actor.id,
        userName: actor.name,
        businessDate: today,
        createdAt: now,
        notes: input.notes.trim() || 'Installment payment',
      };

      const updatedSale: Sale = {
        ...sale,
        amountPaid: newPaid,
        paymentStatus: newStatus,
      };

      await db.payments.add(payment);
      await db.sales.put(updatedSale);
      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'PAYMENT_RECORDED',
        entityType: 'PAYMENT',
        entityRef: sale.invoiceNumber,
        previousValue: `Paid ${formatNaira(sale.amountPaid)}`,
        newValue: `Paid ${formatNaira(newPaid)} (+${formatNaira(input.amountKobo)}) · ${newStatus}`,
        createdAt: now,
      });

      return updatedSale;
    },
  );
}

export async function saveCustomer(
  actor: User | null,
  input: {
    id?: string;
    name: string;
    phone: string;
    whatsapp: string;
    address: string;
    notes: string;
  },
): Promise<Customer> {
  assertAuthenticated(actor);
  const name = input.name.trim();
  if (!name) throw new BusinessError('Customer name is required.');

  const now = Date.now();
  if (input.id) {
    const existing = await db.customers.get(input.id);
    if (!existing) throw new BusinessError('Customer not found.');
    const updated: Customer = {
      ...existing,
      name,
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim() || input.phone.trim(),
      address: input.address.trim(),
      notes: input.notes.trim(),
    };
    await db.customers.put(updated);
    return updated;
  }

  const created: Customer = {
    id: createId(),
    name,
    phone: input.phone.trim(),
    whatsapp: input.whatsapp.trim() || input.phone.trim(),
    address: input.address.trim(),
    notes: input.notes.trim(),
    createdAt: now,
  };
  await db.customers.add(created);
  return created;
}

export async function createUserAccount(
  actor: User | null,
  input: {
    name: string;
    username: string;
    password: string;
    role: UserRole;
  },
): Promise<User> {
  assertAdmin(actor);
  const name = input.name.trim();
  const username = input.username.trim().toLowerCase();
  if (!name || !username) {
    throw new BusinessError('Full name and username are required.');
  }
  if (input.password.length < 4) {
    throw new BusinessError('Password must be at least 4 characters.');
  }

  const duplicate = await db.users
    .filter((u) => u.username.toLowerCase() === username)
    .first();
  if (duplicate) {
    throw new BusinessError(`Username "${username}" is already taken.`);
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);
  const now = Date.now();
  const user: User = {
    id: createId(),
    name,
    username,
    passwordHash,
    passwordSalt: salt,
    role: input.role,
    active: true,
    createdAt: now,
  };

  await db.transaction('rw', [db.users, db.auditLogs], async () => {
    await db.users.add(user);
    await db.auditLogs.add({
      id: createId(),
      userId: actor.id,
      userName: actor.name,
      action: 'USER_CREATED',
      entityType: 'USER',
      entityRef: username,
      newValue: `${name} (${input.role})`,
      createdAt: now,
    });
  });

  return user;
}

export async function toggleUserStatus(
  actor: User | null,
  targetUserId: string,
): Promise<void> {
  assertAdmin(actor);
  if (actor.id === targetUserId) {
    throw new BusinessError('You cannot deactivate your own active administrator session.');
  }
  const target = await db.users.get(targetUserId);
  if (!target) throw new BusinessError('User not found.');

  const now = Date.now();
  const nextActive = !target.active;

  await db.transaction('rw', [db.users, db.auditLogs], async () => {
    await db.users.update(targetUserId, { active: nextActive });
    await db.auditLogs.add({
      id: createId(),
      userId: actor.id,
      userName: actor.name,
      action: nextActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'USER',
      entityRef: target.username,
      createdAt: now,
    });
  });
}

export async function resetUserPassword(
  actor: User | null,
  targetUserId: string,
  newPassword: string,
): Promise<void> {
  assertAdmin(actor);
  if (newPassword.length < 4) {
    throw new BusinessError('Password must be at least 4 characters.');
  }
  const target = await db.users.get(targetUserId);
  if (!target) throw new BusinessError('User not found.');

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  const now = Date.now();

  await db.transaction('rw', [db.users, db.auditLogs], async () => {
    await db.users.update(targetUserId, { passwordSalt: salt, passwordHash });
    await db.auditLogs.add({
      id: createId(),
      userId: actor.id,
      userName: actor.name,
      action: 'USER_PASSWORD_RESET',
      entityType: 'USER',
      entityRef: target.username,
      createdAt: now,
    });
  });
}

export async function saveCategory(
  actor: User | null,
  name: string,
  description: string,
): Promise<Category> {
  assertAdmin(actor);
  const cleanName = name.trim();
  if (!cleanName) throw new BusinessError('Category name is required.');

  const existing = await db.categories
    .filter((c) => c.name.toLowerCase() === cleanName.toLowerCase())
    .first();
  if (existing) {
    throw new BusinessError(`Category "${cleanName}" already exists.`);
  }

  const category: Category = {
    id: createId(),
    name: cleanName,
    description: description.trim(),
    active: true,
  };
  await db.categories.add(category);
  return category;
}

export async function updateBusinessSettings(
  actor: User | null,
  next: Omit<BusinessSettings, 'id' | 'updatedAt'>,
): Promise<BusinessSettings> {
  assertAdmin(actor);
  const updated: BusinessSettings = {
    ...next,
    id: 'default',
    businessName: next.businessName.trim() || 'NNADIX TOOLS',
    invoicePrefix: next.invoicePrefix.trim().toUpperCase() || 'INV',
    logoDataUrl: next.logoDataUrl?.trim() || '',
    logoShowWordmark: next.logoShowWordmark ?? false,
    invoiceLogoDataUrl: next.invoiceLogoDataUrl?.trim() || '',
    invoiceLogoShowWordmark: next.invoiceLogoShowWordmark ?? false,
    signatureDataUrl: next.signatureDataUrl?.trim() || '',
    partialStampDataUrl: next.partialStampDataUrl?.trim() || '',
    paidStampDataUrl: next.paidStampDataUrl?.trim() || '',
    updatedAt: Date.now(),
  };

  await db.transaction('rw', [db.settings, db.auditLogs], async () => {
    await db.settings.put(updated);
    await db.auditLogs.add({
      id: createId(),
      userId: actor.id,
      userName: actor.name,
      action: 'SETTINGS_UPDATED',
      entityType: 'SETTINGS',
      entityRef: 'default',
      createdAt: updated.updatedAt,
    });
  });

  return updated;
}

export interface BackupPayload {
  schemaVersion: number;
  app: 'NNADIX_TOOLS_PWA';
  exportedAt: number;
  data: {
    users: User[];
    categories: Category[];
    products: Product[];
    inventoryMovements: InventoryMovement[];
    restockRecords: RestockRecord[];
    customers: Customer[];
    sales: Sale[];
    saleItems: SaleItem[];
    payments: Payment[];
    auditLogs: AuditLog[];
    settings: BusinessSettings[];
    sequences: { key: string; nextValue: number }[];
  };
}

export async function exportDatabaseBackup(actor: User | null): Promise<BackupPayload> {
  assertAdmin(actor);
  const [
    users,
    categories,
    products,
    inventoryMovements,
    restockRecords,
    customers,
    sales,
    saleItems,
    payments,
    auditLogs,
    settings,
    sequences,
  ] = await Promise.all([
    db.users.toArray(),
    db.categories.toArray(),
    db.products.toArray(),
    db.inventoryMovements.toArray(),
    db.restockRecords.toArray(),
    db.customers.toArray(),
    db.sales.toArray(),
    db.saleItems.toArray(),
    db.payments.toArray(),
    db.auditLogs.toArray(),
    db.settings.toArray(),
    db.sequences.toArray(),
  ]);

  const now = Date.now();
  await db.auditLogs.add({
    id: createId(),
    userId: actor.id,
    userName: actor.name,
    action: 'BACKUP_EXPORTED',
    entityType: 'BACKUP',
    entityRef: new Date(now).toISOString(),
    createdAt: now,
  });

  return {
    schemaVersion: 1,
    app: 'NNADIX_TOOLS_PWA',
    exportedAt: now,
    data: {
      users,
      categories,
      products,
      inventoryMovements,
      restockRecords,
      customers,
      sales,
      saleItems,
      payments,
      auditLogs,
      settings,
      sequences,
    },
  };
}

export async function restoreDatabaseBackup(
  actor: User | null,
  rawJson: string,
): Promise<void> {
  assertAdmin(actor);
  let parsed: BackupPayload;
  try {
    parsed = JSON.parse(rawJson) as BackupPayload;
  } catch {
    throw new BusinessError('Invalid backup file: unreadable JSON.');
  }

  if (
    !parsed ||
    parsed.app !== 'NNADIX_TOOLS_PWA' ||
    parsed.schemaVersion !== 1 ||
    !parsed.data ||
    !Array.isArray(parsed.data.users) ||
    !Array.isArray(parsed.data.products) ||
    !Array.isArray(parsed.data.sales)
  ) {
    throw new BusinessError(
      'Backup validation failed: file does not match the NNADIX TOOLS schema.',
    );
  }

  if (parsed.data.users.length === 0) {
    throw new BusinessError('Backup validation failed: backup contains zero user accounts.');
  }

  await db.transaction(
    'rw',
    [
      db.users,
      db.categories,
      db.products,
      db.inventoryMovements,
      db.restockRecords,
      db.customers,
      db.sales,
      db.saleItems,
      db.payments,
      db.auditLogs,
      db.settings,
      db.sequences,
    ],
    async () => {
      await Promise.all([
        db.users.clear(),
        db.categories.clear(),
        db.products.clear(),
        db.inventoryMovements.clear(),
        db.restockRecords.clear(),
        db.customers.clear(),
        db.sales.clear(),
        db.saleItems.clear(),
        db.payments.clear(),
        db.auditLogs.clear(),
        db.settings.clear(),
        db.sequences.clear(),
      ]);

      await db.users.bulkPut(parsed.data.users);
      await db.categories.bulkPut(parsed.data.categories ?? []);
      await db.products.bulkPut(parsed.data.products);
      await db.inventoryMovements.bulkPut(parsed.data.inventoryMovements ?? []);
      await db.restockRecords.bulkPut(parsed.data.restockRecords ?? []);
      await db.customers.bulkPut(parsed.data.customers ?? []);
      await db.sales.bulkPut(parsed.data.sales);
      await db.saleItems.bulkPut(parsed.data.saleItems ?? []);
      await db.payments.bulkPut(parsed.data.payments ?? []);
      await db.auditLogs.bulkPut(parsed.data.auditLogs ?? []);
      await db.settings.bulkPut(parsed.data.settings ?? []);
      await db.sequences.bulkPut(parsed.data.sequences ?? []);

      await db.auditLogs.add({
        id: createId(),
        userId: actor.id,
        userName: actor.name,
        action: 'BACKUP_RESTORED',
        entityType: 'BACKUP',
        entityRef: new Date(parsed.exportedAt).toISOString(),
        createdAt: Date.now(),
      });
    },
  );
}
