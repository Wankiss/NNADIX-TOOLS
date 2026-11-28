import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  Calendar,
  ChevronDown,
  Clock,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Search,
  Settings as SettingsIcon,
  ShoppingCart,
  Users as UsersIcon,
  UserSquare2,
  X,
} from 'lucide-react';
import { db, ensureDatabaseSeeded } from './db/database';
import type {
  AppPage,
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
  User,
} from './types/domain';
import { formatHeaderDate } from './utils/date';
import { BrandMark } from './components/BrandMark';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { SalesPage } from './pages/SalesPage';
import { RestockPage } from './pages/RestockPage';
import { InventoryLedgerPage } from './pages/InventoryLedgerPage';
import { PendingPaymentsPage } from './pages/PendingPaymentsPage';
import { TrackInvoicePage } from './pages/TrackInvoicePage';
import { CustomersPage } from './pages/CustomersPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';

const SESSION_STORAGE_KEY = 'nnadix_tools_session_uid';

interface AppSnapshot {
  users: User[];
  categories: Category[];
  products: Product[];
  movements: InventoryMovement[];
  restocks: RestockRecord[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  auditLogs: AuditLog[];
  settings: BusinessSettings;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [page, setPage] = useState<AppPage>('dashboard');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [invoiceFilterText, setInvoiceFilterText] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const loadSnapshot = useCallback(async () => {
    await ensureDatabaseSeeded();
    const [
      users,
      categories,
      products,
      movements,
      restocks,
      customers,
      sales,
      saleItems,
      payments,
      auditLogs,
      settingsRow,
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
      db.settings.get('default'),
    ]);

    const settings: BusinessSettings = settingsRow ?? {
      id: 'default',
      businessName: 'NNADIX TOOLS',
      tagline: 'Quality Tools. Reliable Results.',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      invoicePrefix: 'INV',
      invoiceFooter: '',
      businessStampText: 'NNADIX TOOLS',
      defaultMinStock: 5,
      allowCashierCostView: true,
      defaultPaymentTermsDays: 7,
      updatedAt: Date.now(),
    };

    setSnapshot({
      users,
      categories,
      products,
      movements,
      restocks,
      customers,
      sales,
      saleItems,
      payments,
      auditLogs,
      settings,
    });

    return users;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const users = await loadSnapshot();
        const savedUid = localStorage.getItem(SESSION_STORAGE_KEY);
        if (mounted && savedUid) {
          const found = users.find((u) => u.id === savedUid && u.active);
          if (found) setCurrentUser(found);
        }
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadSnapshot]);

  useEffect(() => {
    const logoHref = snapshot?.settings.logoDataUrl?.trim() || '/icon.svg';
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = logoHref;
  }, [snapshot?.settings.logoDataUrl]);

  const handleLoginSuccess = (user: User, remember: boolean) => {
    setCurrentUser(user);
    if (remember) {
      localStorage.setItem(SESSION_STORAGE_KEY, user.id);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    setPage(user.role === 'ADMIN' ? 'dashboard' : 'sales');
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setCurrentUser(null);
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  };

  const handleNavigate = (nextPage: AppPage) => {
    if (nextPage !== 'track-invoice') setInvoiceFilterText('');
    setPage(nextPage);
    setMobileMenuOpen(false);
    setBellOpen(false);
    setUserMenuOpen(false);
  };

  const handleOpenProductDetails = (productId: string) => {
    setSelectedProductId(productId);
    setPage('product-details');
    setBellOpen(false);
    setMobileMenuOpen(false);
  };

  const handleViewSalesForProduct = (code: string) => {
    setInvoiceFilterText(code);
    setPage('track-invoice');
  };

  const lowStockProducts = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.products.filter(
      (p) => p.active && p.currentStock <= p.minStockLevel,
    );
  }, [snapshot]);

  const pendingCount = useMemo(() => {
    if (!snapshot) return 0;
    return snapshot.sales.filter((s) => s.amountPaid < s.totalAmount).length;
  }, [snapshot]);

  // Minimal Splash Screen while IndexedDB initializes
  if (booting || !snapshot) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D10] px-6 text-center">
        <BrandMark
          size="lg"
          logoDataUrl={snapshot?.settings.logoDataUrl}
          showWordmark={snapshot?.settings.logoShowWordmark}
          businessName={snapshot?.settings.businessName}
        />
        <p className="mt-4 text-sm font-medium tracking-wide text-zinc-400">
          {snapshot?.settings.tagline || 'Quality Tools. Reliable Results.'}
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage
          settings={snapshot.settings}
          onLoginSuccess={handleLoginSuccess}
        />
        <OfflineIndicator />
      </>
    );
  }

  const isAdmin = currentUser.role === 'ADMIN';

  type NavItem = {
    id: AppPage;
    label: string;
    icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
    badge?: number;
  };

  const allNavItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'restock', label: 'Restock', icon: PackagePlus, adminOnly: true },
    { id: 'sales', label: 'Sales', icon: ShoppingCart },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    {
      id: 'pending',
      label: 'Pending Payments',
      icon: Clock,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'track-invoice', label: 'Track Invoice', icon: FileSearch },
    { id: 'customers', label: 'Customers', icon: UserSquare2 },
    { id: 'reports', label: 'Reports', icon: BarChart3, adminOnly: true },
    { id: 'users', label: 'Users', icon: UsersIcon, adminOnly: true },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, adminOnly: true },
  ];

  const navItems = allNavItems.filter((item) =>
    !item.adminOnly ? true : isAdmin,
  );

  const selectedProduct = snapshot.products.find(
    (p) => p.id === selectedProductId,
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E1015] px-3.5 py-5">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2">
          <BrandMark
            size="md"
            logoDataUrl={snapshot.settings.logoDataUrl}
            showWordmark={snapshot.settings.logoShowWordmark}
            businessName={snapshot.settings.businessName}
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-zinc-400 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              page === item.id ||
              (item.id === 'products' && page === 'product-details');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border border-[#FF6B00]/45 bg-gradient-to-r from-[#FF6B00]/22 to-[#FF6B00]/5 text-white shadow-[0_0_20px_rgba(255,107,0,0.12)]'
                    : 'border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#FF8C2A]' : 'text-zinc-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4">
        {/* Sidebar Brand Card matching reference Sales screenshot */}
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#15181F] p-4">
          <img
            src="/assets/aistudio/Designing_NNADIX_TOOLS_login_screen_20261009010947_135bf8d6.jpg"
            alt="NNADIX TOOLS workshop"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-[200%] max-w-none object-cover object-left opacity-30"
          />
          <div className="relative z-10">
            <p className="font-display text-xs font-bold leading-snug text-white">
              Build Better
              <br />
              With Nnadix Tools
            </p>
            <p className="mt-1 text-[10px] text-zinc-300">
              Quality Tools. Reliable Results.
            </p>
          </div>
        </div>

        {/* Bottom Profile & Sign Out */}
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#14171D] px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-display text-xs font-bold text-emerald-300">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                {currentUser.name}
              </p>
              <p className="truncate text-[10px] text-zinc-400">
                {isAdmin ? 'Administrator' : 'Cashier'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-red-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0D10] text-zinc-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-white/8 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-white/10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar matching reference screenshots */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/8 bg-[#0B0D10]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-white/10 bg-[#15181F] p-2 text-zinc-300 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    if (globalSearch.trim().toUpperCase().startsWith('INV-')) {
                      setInvoiceFilterText(globalSearch.trim());
                      setPage('track-invoice');
                    } else if (page !== 'sales' && page !== 'products') {
                      setPage('products');
                    }
                  }
                }}
                placeholder="Search for products, sales, or customers..."
                className="w-full rounded-full border border-white/10 bg-[#15181F] py-2 pl-10 pr-4 text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />

            <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-[#15181F] px-3 py-2 text-xs text-zinc-300 md:flex whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              <span>{formatHeaderDate()}</span>
            </div>

            {/* Low-Stock Alert Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                className="relative rounded-xl border border-white/10 bg-[#15181F] p-2.5 text-zinc-300 hover:border-white/25 cursor-pointer"
                aria-label="Low stock alerts"
              >
                <Bell className="h-4 w-4" />
                {lowStockProducts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF6B00] px-1 font-mono text-[10px] font-bold text-white">
                    {lowStockProducts.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/12 bg-[#14171D] p-4 shadow-2xl">
                  <p className="text-xs font-bold text-white">
                    Low Stock Alerts ({lowStockProducts.length})
                  </p>
                  {lowStockProducts.length === 0 ? (
                    <p className="mt-2 text-xs text-emerald-400">
                      All products are adequately stocked.
                    </p>
                  ) : (
                    <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto">
                      {lowStockProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleOpenProductDetails(p.id)}
                          className="flex w-full items-center justify-between rounded-xl bg-[#0D1015] px-3 py-2 text-left text-xs hover:border-[#FF6B00]/40 cursor-pointer"
                        >
                          <span className="truncate font-medium text-white">
                            {p.name}
                          </span>
                          <span className="ml-2 shrink-0 font-mono font-bold text-amber-400">
                            {p.currentStock}/{p.minStockLevel}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right Profile Chip */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setBellOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#15181F] px-2.5 py-1.5 text-left hover:border-white/25 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-xs font-bold text-black">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-white">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {isAdmin ? 'Administrator' : 'Cashier'}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-white/12 bg-[#14171D] p-2 shadow-2xl">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNavigate('settings')}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/5 cursor-pointer"
                    >
                      <SettingsIcon className="h-3.5 w-3.5" />
                      Settings & Backups
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {page === 'dashboard' && (
            <DashboardPage
              actor={currentUser}
              products={snapshot.products}
              categories={snapshot.categories}
              sales={snapshot.sales}
              saleItems={snapshot.saleItems}
              movements={snapshot.movements}
              restocks={snapshot.restocks}
              onNavigate={handleNavigate}
              onOpenProductDetails={handleOpenProductDetails}
            />
          )}

          {page === 'products' && (
            <ProductsPage
              actor={currentUser}
              products={snapshot.products}
              categories={snapshot.categories}
              settings={snapshot.settings}
              globalSearch={globalSearch}
              onOpenProductDetails={handleOpenProductDetails}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'product-details' && selectedProduct && (
            <ProductDetailsPage
              actor={currentUser}
              product={selectedProduct}
              allProducts={snapshot.products}
              categories={snapshot.categories}
              movements={snapshot.movements}
              saleItems={snapshot.saleItems}
              settings={snapshot.settings}
              onBackToProducts={() => handleNavigate('products')}
              onViewSalesForProduct={handleViewSalesForProduct}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'product-details' && !selectedProduct && (
            <ProductsPage
              actor={currentUser}
              products={snapshot.products}
              categories={snapshot.categories}
              settings={snapshot.settings}
              globalSearch={globalSearch}
              onOpenProductDetails={handleOpenProductDetails}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'sales' && (
            <SalesPage
              actor={currentUser}
              products={snapshot.products}
              categories={snapshot.categories}
              customers={snapshot.customers}
              settings={snapshot.settings}
              globalSearch={globalSearch}
              onSaleCompleted={() => void loadSnapshot()}
            />
          )}

          {page === 'restock' && isAdmin && (
            <RestockPage
              actor={currentUser}
              products={snapshot.products}
              restocks={snapshot.restocks}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'inventory' && (
            <InventoryLedgerPage
              actor={currentUser}
              products={snapshot.products}
              movements={snapshot.movements}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'pending' && (
            <PendingPaymentsPage
              actor={currentUser}
              sales={snapshot.sales}
              saleItems={snapshot.saleItems}
              payments={snapshot.payments}
              settings={snapshot.settings}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'track-invoice' && (
            <TrackInvoicePage
              actor={currentUser}
              sales={snapshot.sales}
              saleItems={snapshot.saleItems}
              payments={snapshot.payments}
              settings={snapshot.settings}
              initialFilterText={invoiceFilterText}
            />
          )}

          {page === 'customers' && (
            <CustomersPage
              actor={currentUser}
              customers={snapshot.customers}
              sales={snapshot.sales}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'reports' && isAdmin && (
            <ReportsPage
              actor={currentUser}
              products={snapshot.products}
              categories={snapshot.categories}
              sales={snapshot.sales}
              saleItems={snapshot.saleItems}
              users={snapshot.users}
            />
          )}

          {page === 'users' && isAdmin && (
            <UsersPage
              actor={currentUser}
              users={snapshot.users}
              onDataChanged={() => void loadSnapshot()}
            />
          )}

          {page === 'settings' && isAdmin && (
            <SettingsPage
              actor={currentUser}
              settings={snapshot.settings}
              categories={snapshot.categories}
              auditLogs={snapshot.auditLogs}
              onDataChanged={() => void loadSnapshot()}
            />
          )}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
}
