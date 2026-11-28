import Dexie, { type Table } from 'dexie';
import type {
  AuditLog,
  BusinessSettings,
  Category,
  Customer,
  InventoryMovement,
  Payment,
  Product,
  RestockRecord,
  Sale,
  SaleItem,
  SequenceCounter,
  User,
} from '../types/domain';
import { createId, generateSalt, hashPassword } from '../utils/crypto';
import { addDaysToDateKey, getLocalBusinessDate } from '../utils/date';

export class NnadixToolsDatabase extends Dexie {
  users!: Table<User, string>;
  categories!: Table<Category, string>;
  products!: Table<Product, string>;
  inventoryMovements!: Table<InventoryMovement, string>;
  restockRecords!: Table<RestockRecord, string>;
  customers!: Table<Customer, string>;
  sales!: Table<Sale, string>;
  saleItems!: Table<SaleItem, string>;
  payments!: Table<Payment, string>;
  auditLogs!: Table<AuditLog, string>;
  settings!: Table<BusinessSettings, string>;
  sequences!: Table<SequenceCounter, string>;

  constructor() {
    super('nnadix_tools_offline_db');
    this.version(1).stores({
      users: 'id, &username, role, active',
      categories: 'id, &name, active',
      products: 'id, &code, name, categoryId, active, currentStock',
      inventoryMovements: 'id, productId, type, businessDate, createdAt, reference',
      restockRecords: 'id, productId, reference, businessDate, createdAt',
      customers: 'id, name, phone',
      sales: 'id, &invoiceNumber, customerId, cashierId, businessDate, paymentStatus, createdAt',
      saleItems: 'id, saleId, productId',
      payments: 'id, saleId, invoiceNumber, businessDate, createdAt',
      auditLogs: 'id, userId, entityType, entityRef, createdAt',
      settings: 'id',
      sequences: 'key',
    });
  }
}

export const db = new NnadixToolsDatabase();

let seedPromise: Promise<void> | null = null;

export function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfNeeded().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfNeeded(): Promise<void> {
  const existingUserCount = await db.users.count();
  if (existingUserCount > 0) {
    const existingSettings = await db.settings.get('default');
    if (
      existingSettings &&
      existingSettings.invoiceFooter.includes(
        'Goods sold in good condition are not returnable.',
      )
    ) {
      await db.settings.update('default', {
        invoiceFooter: existingSettings.invoiceFooter
          .replace('Goods sold in good condition are not returnable.', '')
          .replace('Thank you for choosing NNADIX TOOLS.', '')
          .trim(),
      });
    }
    return;
  }

  const now = Date.now();
  const today = getLocalBusinessDate(now);
  const yesterday = addDaysToDateKey(today, -1);
  const twoDaysAgo = addDaysToDateKey(today, -2);
  const fourDaysAgo = addDaysToDateKey(today, -4);
  const year = new Date(now).getFullYear();

  const adminSalt = generateSalt();
  const adminHash = await hashPassword('admin123', adminSalt);
  const cashierSalt = generateSalt();
  const cashierHash = await hashPassword('cashier123', cashierSalt);

  const adminId = 'usr-admin-1';
  const cashierId = 'usr-cashier-1';

  const users: User[] = [
    {
      id: adminId,
      name: 'Admin',
      username: 'admin',
      passwordHash: adminHash,
      passwordSalt: adminSalt,
      role: 'ADMIN',
      active: true,
      createdAt: now - 86400000 * 30,
    },
    {
      id: cashierId,
      name: 'Jane',
      username: 'cashier',
      passwordHash: cashierHash,
      passwordSalt: cashierSalt,
      role: 'CASHIER',
      active: true,
      createdAt: now - 86400000 * 25,
    },
  ];

  const categories: Category[] = [
    { id: 'cat-power', name: 'Power Tools', description: 'Drills, grinders, saws, and corded/cordless tools', active: true },
    { id: 'cat-hand', name: 'Hand Tools', description: 'Wrenches, screwdrivers, tapes, and manual tools', active: true },
    { id: 'cat-safety', name: 'Safety Gear', description: 'Helmets, safety boots, gloves, and reflective jackets', active: true },
    { id: 'cat-acc', name: 'Accessories', description: 'Discs, drill bits, blades, and consumables', active: true },
    { id: 'cat-machinery', name: 'Machinery', description: 'Welding machines, generators, and heavy equipment', active: true },
    { id: 'cat-spare', name: 'Spare Parts', description: 'Carbon brushes, switches, armatures, and replacement parts', active: true },
  ];

  const products: Product[] = [
    {
      id: 'prod-bosch-drill',
      name: 'Bosch Impact Drill',
      code: 'GSB-180',
      categoryId: 'cat-power',
      costPrice: 8500000,
      currentStock: 42,
      minStockLevel: 5,
      imageRef: 'art:impact-drill',
      active: true,
      createdAt: now - 86400000 * 14,
      updatedAt: now - 86400000 * 1,
    },
    {
      id: 'prod-makita-saw',
      name: 'Makita Circular Saw',
      code: 'HS7600',
      categoryId: 'cat-power',
      costPrice: 12000000,
      currentStock: 28,
      minStockLevel: 6,
      imageRef: 'art:circular-saw',
      active: true,
      createdAt: now - 86400000 * 14,
      updatedAt: now - 86400000 * 2,
    },
    {
      id: 'prod-grinding-disc',
      name: 'Grinding Disc',
      code: 'GD-04',
      categoryId: 'cat-acc',
      costPrice: 250000,
      currentStock: 36,
      minStockLevel: 10,
      imageRef: 'art:grinding-disc',
      active: true,
      createdAt: now - 86400000 * 12,
      updatedAt: now - 86400000 * 1,
    },
    {
      id: 'prod-measuring-tape',
      name: 'Measuring Tape',
      code: 'MT-SM',
      categoryId: 'cat-hand',
      costPrice: 400000,
      currentStock: 18,
      minStockLevel: 5,
      imageRef: 'art:measuring-tape',
      active: true,
      createdAt: now - 86400000 * 12,
      updatedAt: now - 86400000 * 3,
    },
    {
      id: 'prod-screwdriver-set',
      name: 'Screwdriver Set',
      code: 'SD-SET',
      categoryId: 'cat-hand',
      costPrice: 600000,
      currentStock: 15,
      minStockLevel: 5,
      imageRef: 'art:screwdriver-set',
      active: true,
      createdAt: now - 86400000 * 10,
      updatedAt: now - 86400000 * 2,
    },
    {
      id: 'prod-safety-helmet',
      name: 'Safety Helmet',
      code: 'SH-90',
      categoryId: 'cat-safety',
      costPrice: 350000,
      currentStock: 5,
      minStockLevel: 5,
      imageRef: 'art:safety-helmet',
      active: true,
      createdAt: now - 86400000 * 10,
      updatedAt: now - 86400000 * 1,
    },
    {
      id: 'prod-welding-machine',
      name: 'INGCO Inverter Welder',
      code: 'MMA-200',
      categoryId: 'cat-machinery',
      costPrice: 14500000,
      currentStock: 9,
      minStockLevel: 3,
      imageRef: 'art:welding-machine',
      active: true,
      createdAt: now - 86400000 * 9,
      updatedAt: now - 86400000 * 1,
    },
    {
      id: 'prod-safety-boots',
      name: 'Steel-Toe Safety Boots',
      code: 'SB-44',
      categoryId: 'cat-safety',
      costPrice: 2200000,
      currentStock: 4,
      minStockLevel: 6,
      imageRef: 'art:safety-boots',
      active: true,
      createdAt: now - 86400000 * 8,
      updatedAt: now - 86400000 * 1,
    },
    {
      id: 'prod-carbon-brush',
      name: 'Armature Carbon Brush',
      code: 'CB-105',
      categoryId: 'cat-spare',
      costPrice: 180000,
      currentStock: 52,
      minStockLevel: 12,
      imageRef: 'art:carbon-brush',
      active: true,
      createdAt: now - 86400000 * 7,
      updatedAt: now - 86400000 * 1,
    },
  ];

  const customers: Customer[] = [
    {
      id: 'cust-1',
      name: 'Chidi Okafor Construction',
      phone: '+234 803 442 1900',
      whatsapp: '+234 803 442 1900',
      address: 'Plot 14 Industrial Layout, Onitsha',
      notes: 'Regular commercial contractor account',
      createdAt: now - 86400000 * 20,
    },
    {
      id: 'cust-2',
      name: 'Amina Bello Engineering',
      phone: '+234 809 711 5402',
      whatsapp: '+234 809 711 5402',
      address: '22 Steel Market Road, Abuja',
      notes: 'Prefers bank transfer invoices',
      createdAt: now - 86400000 * 15,
    },
    {
      id: 'cust-3',
      name: 'Emeka Nnadi',
      phone: '+234 812 308 8811',
      whatsapp: '+234 812 308 8811',
      address: '19 Timber Shade, Lagos',
      notes: 'Walk-in carpentry buyer',
      createdAt: now - 86400000 * 8,
    },
  ];

  const settings: BusinessSettings = {
    id: 'default',
    businessName: 'NNADIX TOOLS',
    tagline: 'Quality Tools. Reliable Results.',
    phone: '+234 800 662 3490',
    whatsapp: '+234 800 662 3490',
    email: 'sales@nnadixtools.com',
    address: 'No. 48 Hardware Plaza, Trade Fair Complex',
    invoicePrefix: 'INV',
    invoiceFooter: '',
    businessStampText: 'NNADIX TOOLS AUTHORIZED STAMP',
    defaultMinStock: 5,
    allowCashierCostView: true,
    defaultPaymentTermsDays: 7,
    logoDataUrl: '',
    logoShowWordmark: false,
    invoiceLogoDataUrl: '',
    invoiceLogoShowWordmark: false,
    signatureDataUrl: '',
    partialStampDataUrl: '',
    paidStampDataUrl: '',
    updatedAt: now,
  };

  // Seed historical movements & sales so ledger, product details, pending payments & reports are realistic
  const movements: InventoryMovement[] = [
    {
      id: createId(),
      productId: 'prod-bosch-drill',
      type: 'OPENING',
      quantityDelta: 24,
      previousStock: 0,
      newStock: 24,
      reference: 'OPEN-GSB-180',
      userId: adminId,
      userName: 'Admin',
      businessDate: fourDaysAgo,
      createdAt: now - 86400000 * 4,
      notes: 'Initial showroom stock',
    },
    {
      id: createId(),
      productId: 'prod-bosch-drill',
      type: 'RESTOCK',
      quantityDelta: 20,
      previousStock: 24,
      newStock: 44,
      reference: `RST-${year}-00001`,
      userId: adminId,
      userName: 'Admin',
      businessDate: yesterday,
      createdAt: now - 86400000 * 1 - 3600000 * 2,
      notes: 'Supplier restock batch',
    },
    {
      id: createId(),
      productId: 'prod-bosch-drill',
      type: 'SALE',
      quantityDelta: -2,
      previousStock: 44,
      newStock: 42,
      reference: `INV-${year}-00001`,
      userId: cashierId,
      userName: 'Jane',
      businessDate: today,
      createdAt: now - 3600000 * 3,
      notes: 'Sold on invoice',
    },
    {
      id: createId(),
      productId: 'prod-makita-saw',
      type: 'OPENING',
      quantityDelta: 30,
      previousStock: 0,
      newStock: 30,
      reference: 'OPEN-HS7600',
      userId: adminId,
      userName: 'Admin',
      businessDate: fourDaysAgo,
      createdAt: now - 86400000 * 4,
      notes: 'Initial showroom stock',
    },
    {
      id: createId(),
      productId: 'prod-makita-saw',
      type: 'SALE',
      quantityDelta: -2,
      previousStock: 30,
      newStock: 28,
      reference: `INV-${year}-00002`,
      userId: adminId,
      userName: 'Admin',
      businessDate: yesterday,
      createdAt: now - 86400000 * 1,
      notes: 'Contractor order',
    },
    {
      id: createId(),
      productId: 'prod-welding-machine',
      type: 'OPENING',
      quantityDelta: 10,
      previousStock: 0,
      newStock: 10,
      reference: 'OPEN-MMA-200',
      userId: adminId,
      userName: 'Admin',
      businessDate: fourDaysAgo,
      createdAt: now - 86400000 * 4,
      notes: 'Initial stock',
    },
    {
      id: createId(),
      productId: 'prod-welding-machine',
      type: 'SALE',
      quantityDelta: -1,
      previousStock: 10,
      newStock: 9,
      reference: `INV-${year}-00003`,
      userId: cashierId,
      userName: 'Jane',
      businessDate: twoDaysAgo,
      createdAt: now - 86400000 * 2,
      notes: 'Part-payment sale',
    },
  ];

  // Add opening records for remaining products so ledger totals reconcile cleanly
  for (const p of products) {
    if (
      p.id !== 'prod-bosch-drill' &&
      p.id !== 'prod-makita-saw' &&
      p.id !== 'prod-welding-machine'
    ) {
      movements.push({
        id: createId(),
        productId: p.id,
        type: 'OPENING',
        quantityDelta: p.currentStock,
        previousStock: 0,
        newStock: p.currentStock,
        reference: `OPEN-${p.code}`,
        userId: adminId,
        userName: 'Admin',
        businessDate: fourDaysAgo,
        createdAt: now - 86400000 * 4,
        notes: 'Initial opening stock',
      });
    }
  }

  const restockRecords: RestockRecord[] = [
    {
      id: createId(),
      reference: `RST-${year}-00001`,
      productId: 'prod-bosch-drill',
      quantity: 20,
      unitPurchaseCost: 8500000,
      totalPurchaseCost: 170000000,
      supplierName: 'Bosch West Africa Distributors',
      userId: adminId,
      userName: 'Admin',
      businessDate: yesterday,
      createdAt: now - 86400000 * 1 - 3600000 * 2,
      notes: 'Main warehouse replenishment',
    },
  ];

  const sale1Id = 'sale-seed-1';
  const sale2Id = 'sale-seed-2';
  const sale3Id = 'sale-seed-3';

  const sales: Sale[] = [
    {
      id: sale1Id,
      invoiceNumber: `INV-${year}-00001`,
      customerId: 'cust-1',
      customerName: 'Chidi Okafor Construction',
      customerPhone: '+234 803 442 1900',
      cashierId,
      cashierName: 'Jane',
      businessDate: today,
      createdAt: now - 3600000 * 3,
      dueDate: null,
      totalAmount: 21000000,
      totalCost: 17000000,
      grossProfit: 4000000,
      amountPaid: 21000000,
      paymentStatus: 'PAID',
      notes: 'Paid in full at counter',
    },
    {
      id: sale2Id,
      invoiceNumber: `INV-${year}-00002`,
      customerId: 'cust-2',
      customerName: 'Amina Bello Engineering',
      customerPhone: '+234 809 711 5402',
      cashierId: adminId,
      cashierName: 'Admin',
      businessDate: yesterday,
      createdAt: now - 86400000 * 1,
      dueDate: addDaysToDateKey(yesterday, 7),
      totalAmount: 29000000,
      totalCost: 24000000,
      grossProfit: 5000000,
      amountPaid: 15000000,
      paymentStatus: 'PARTIALLY_PAID',
      notes: 'Initial deposit paid; balance due in 7 days',
    },
    {
      id: sale3Id,
      invoiceNumber: `INV-${year}-00003`,
      customerId: 'cust-3',
      customerName: 'Emeka Nnadi',
      customerPhone: '+234 812 308 8811',
      cashierId,
      cashierName: 'Jane',
      businessDate: twoDaysAgo,
      createdAt: now - 86400000 * 2,
      dueDate: yesterday,
      totalAmount: 17500000,
      totalCost: 14500000,
      grossProfit: 3000000,
      amountPaid: 10000000,
      paymentStatus: 'OVERDUE',
      notes: 'Balance overdue by 1 day',
    },
  ];

  const saleItems: SaleItem[] = [
    {
      id: createId(),
      saleId: sale1Id,
      productId: 'prod-bosch-drill',
      productName: 'Bosch Impact Drill',
      productCode: 'GSB-180',
      quantity: 2,
      unitCostSnapshot: 8500000,
      unitSellingPrice: 10500000,
      lineTotal: 21000000,
      lineGrossProfit: 4000000,
    },
    {
      id: createId(),
      saleId: sale2Id,
      productId: 'prod-makita-saw',
      productName: 'Makita Circular Saw',
      productCode: 'HS7600',
      quantity: 2,
      unitCostSnapshot: 12000000,
      unitSellingPrice: 14500000,
      lineTotal: 29000000,
      lineGrossProfit: 5000000,
    },
    {
      id: createId(),
      saleId: sale3Id,
      productId: 'prod-welding-machine',
      productName: 'INGCO Inverter Welder',
      productCode: 'MMA-200',
      quantity: 1,
      unitCostSnapshot: 14500000,
      unitSellingPrice: 17500000,
      lineTotal: 17500000,
      lineGrossProfit: 3000000,
    },
  ];

  const payments: Payment[] = [
    {
      id: createId(),
      saleId: sale1Id,
      invoiceNumber: `INV-${year}-00001`,
      amount: 21000000,
      method: 'TRANSFER',
      userId: cashierId,
      userName: 'Jane',
      businessDate: today,
      createdAt: now - 3600000 * 3,
      notes: 'Full payment',
    },
    {
      id: createId(),
      saleId: sale2Id,
      invoiceNumber: `INV-${year}-00002`,
      amount: 15000000,
      method: 'POS_CARD',
      userId: adminId,
      userName: 'Admin',
      businessDate: yesterday,
      createdAt: now - 86400000 * 1,
      notes: 'First installment',
    },
    {
      id: createId(),
      saleId: sale3Id,
      invoiceNumber: `INV-${year}-00003`,
      amount: 10000000,
      method: 'CASH',
      userId: cashierId,
      userName: 'Jane',
      businessDate: twoDaysAgo,
      createdAt: now - 86400000 * 2,
      notes: 'Part payment at pickup',
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: createId(),
      userId: adminId,
      userName: 'Admin',
      action: 'RESTOCK_RECORDED',
      entityType: 'RESTOCK',
      entityRef: `RST-${year}-00001`,
      previousValue: '24 units',
      newValue: '44 units (+20)',
      reason: 'Bosch Impact Drill restocked',
      createdAt: now - 86400000 * 1 - 3600000 * 2,
    },
    {
      id: createId(),
      userId: cashierId,
      userName: 'Jane',
      action: 'SALE_COMPLETED',
      entityType: 'SALE',
      entityRef: `INV-${year}-00001`,
      newValue: '₦210,000 (PAID)',
      createdAt: now - 3600000 * 3,
    },
  ];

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
      await db.users.bulkAdd(users);
      await db.categories.bulkAdd(categories);
      await db.products.bulkAdd(products);
      await db.inventoryMovements.bulkAdd(movements);
      await db.restockRecords.bulkAdd(restockRecords);
      await db.customers.bulkAdd(customers);
      await db.sales.bulkAdd(sales);
      await db.saleItems.bulkAdd(saleItems);
      await db.payments.bulkAdd(payments);
      await db.auditLogs.bulkAdd(auditLogs);
      await db.settings.put(settings);
      await db.sequences.bulkPut([
        { key: `INV-${year}`, nextValue: 4 },
        { key: `RST-${year}`, nextValue: 2 },
      ]);
    },
  );
}
