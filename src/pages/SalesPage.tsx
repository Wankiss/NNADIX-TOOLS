import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import type {
  BusinessSettings,
  CartDraftLine,
  Category,
  Customer,
  Payment,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira, koboToNaira, nairaToKobo } from '../utils/currency';
import { createSaleTransaction } from '../services/businessService';
import { ProductArtwork } from '../components/ProductArtwork';
import { InvoiceModal } from '../components/InvoiceModal';

interface SalesPageProps {
  actor: User;
  products: Product[];
  categories: Category[];
  customers: Customer[];
  settings: BusinessSettings;
  globalSearch: string;
  onSaleCompleted: () => void;
}

interface PriceWarningState {
  type: 'BELOW_COST' | 'BREAK_EVEN';
  productNames: string[];
}

export const SalesPage: React.FC<SalesPageProps> = ({
  actor,
  products,
  categories,
  customers,
  settings,
  globalSearch,
  onSaleCompleted,
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const showCost = isAdmin || settings.allowCashierCostView;

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<CartDraftLine[]>([]);

  const [customerId, setCustomerId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const [paymentMode, setPaymentMode] = useState<'FULL' | 'PARTIAL'>('FULL');
  const [initialPaidNaira, setInitialPaidNaira] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [priceWarning, setPriceWarning] = useState<PriceWarningState | null>(
    null,
  );

  const [completedInvoice, setCompletedInvoice] = useState<{
    sale: Sale;
    items: SaleItem[];
    payments: Payment[];
  } | null>(null);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const visibleProducts = useMemo(() => {
    return products
      .filter((p) => p.active)
      .filter((p) =>
        selectedCategory === 'ALL' ? true : p.categoryId === selectedCategory,
      )
      .filter((p) => {
        if (!effectiveSearch) return true;
        return (
          p.name.toLowerCase().includes(effectiveSearch) ||
          p.code.toLowerCase().includes(effectiveSearch)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, selectedCategory, effectiveSearch]);

  const addToCart = (product: Product) => {
    setError(null);
    if (product.currentStock <= 0) {
      setError(`${product.name} is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.currentStock) {
          setError(`Cannot exceed available stock (${product.currentStock}) for ${product.name}.`);
          return prev;
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          sellingPriceNaira: '',
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setError(null);
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = l.quantity + delta;
          if (next > l.product.currentStock) {
            setError(`Only ${l.product.currentStock} units of ${l.product.name} available.`);
            return l;
          }
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0),
    );
  };

  const updateCartPrice = (productId: string, val: string) => {
    setError(null);
    setCart((prev) =>
      prev.map((l) =>
        l.product.id === productId ? { ...l, sellingPriceNaira: val } : l,
      ),
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
    } else {
      setCustomerName('');
      setCustomerPhone('');
    }
  };

  const cartSummary = useMemo(() => {
    let totalAmountKobo = 0;
    let totalCostKobo = 0;
    for (const line of cart) {
      const unitSell = nairaToKobo(line.sellingPriceNaira);
      totalAmountKobo += unitSell * line.quantity;
      totalCostKobo += line.product.costPrice * line.quantity;
    }
    return {
      totalAmountKobo,
      totalCostKobo,
      grossProfitKobo: totalAmountKobo - totalCostKobo,
    };
  }, [cart]);

  const executeSaleCommit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const paidKobo =
        paymentMode === 'FULL'
          ? cartSummary.totalAmountKobo
          : nairaToKobo(initialPaidNaira || '0');

      const result = await createSaleTransaction(actor, {
        lines: cart.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          unitSellingPriceKobo: nairaToKobo(l.sellingPriceNaira),
        })),
        customerId: customerId || null,
        customerName: customerName || 'Walk-in Customer',
        customerPhone,
        initialPaymentKobo: paidKobo,
        paymentMethod,
        dueDate: dueDate || null,
        notes,
      });

      setCart([]);
      setCustomerId('');
      setCustomerName('');
      setCustomerPhone('');
      setPaymentMode('FULL');
      setInitialPaidNaira('');
      setDueDate('');
      setNotes('');
      setPriceWarning(null);
      setCompletedInvoice(result);
      onSaleCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewAndConfirm = () => {
    setError(null);
    if (cart.length === 0) {
      setError('Add at least one product to the sale.');
      return;
    }

    for (const line of cart) {
      const unitSell = nairaToKobo(line.sellingPriceNaira);
      if (unitSell <= 0) {
        setError(`Enter the actual selling price for ${line.product.name}.`);
        return;
      }
      if (line.quantity > line.product.currentStock) {
        setError(`Insufficient stock for ${line.product.name}.`);
        return;
      }
    }

    const belowCostItems = cart.filter(
      (l) => nairaToKobo(l.sellingPriceNaira) < l.product.costPrice,
    );
    if (belowCostItems.length > 0) {
      setPriceWarning({
        type: 'BELOW_COST',
        productNames: belowCostItems.map((i) => i.product.name),
      });
      return;
    }

    const breakEvenItems = cart.filter(
      (l) => nairaToKobo(l.sellingPriceNaira) === l.product.costPrice,
    );
    if (breakEvenItems.length > 0) {
      setPriceWarning({
        type: 'BREAK_EVEN',
        productNames: breakEvenItems.map((i) => i.product.name),
      });
      return;
    }

    void executeSaleCommit();
  };

  return (
    <div className="space-y-5">
      {/* Header matching Sales Page screenshot */}
      <div>
        <p className="text-xs text-zinc-400">
          Sales <span className="mx-1 text-zinc-600">/</span>{' '}
          <span className="text-zinc-200">New Sale</span>
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
          New Sale
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Catalog Area matching exact Sales Screenshot */}
        <div className="space-y-4 xl:col-span-8">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Name, SKU, or Barcode..."
              className="w-full rounded-xl border border-white/10 bg-[#161920]/90 py-3 pl-11 pr-12 text-sm text-white placeholder-zinc-500 transition focus:border-[#FF6B00] focus:outline-none"
            />
            <ScanBarcode className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FF6B00]/75" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-white shadow-[0_0_16px_rgba(255,107,0,0.18)]'
                  : 'border-white/10 bg-[#171B22] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              All Items
            </button>
            {categories
              .filter((c) => c.active)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-white shadow-[0_0_16px_rgba(255,107,0,0.18)]'
                      : 'border-white/10 bg-[#171B22] text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => {
              const out = product.currentStock === 0;
              const low = product.currentStock <= product.minStockLevel;
              const barColor = out
                ? 'bg-red-500'
                : low
                ? 'bg-amber-400'
                : 'bg-emerald-500';

              return (
                <div
                  key={product.id}
                  className="flex flex-col rounded-2xl border border-white/10 bg-[#15181F]/90 p-3.5 transition hover:border-[#FF6B00]/40"
                >
                  <div className="relative h-36 w-full overflow-hidden rounded-xl bg-white">
                    <ProductArtwork imageRef={product.imageRef} alt={product.name} />
                  </div>

                  <div className="mt-3 flex-1 space-y-1.5 px-0.5">
                    <h2 className="truncate font-display text-base font-bold text-white">
                      {product.name}
                    </h2>

                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-mono">SKU: {product.code}</span>
                      <div className="flex items-end gap-0.5" aria-hidden="true">
                        <span className={`h-1.5 w-1 rounded-sm ${barColor}`} />
                        <span
                          className={`h-2.5 w-1 rounded-sm ${
                            out ? 'bg-zinc-700' : barColor
                          }`}
                        />
                        <span
                          className={`h-3.5 w-1 rounded-sm ${
                            !out && !low ? barColor : 'bg-zinc-700'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">
                        {showCost ? (
                          <>
                            Cost:{' '}
                            <span className="font-mono font-bold tabular-nums text-white">
                              {formatNaira(product.costPrice)}
                            </span>
                          </>
                        ) : (
                          'Dynamic Price'
                        )}
                      </span>
                      <div
                        className="h-2 w-8 overflow-hidden rounded-full bg-zinc-800"
                        aria-hidden="true"
                      >
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(18, (product.currentStock / Math.max(1, product.minStockLevel * 4)) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>
                        Stock:{' '}
                        <span className="font-mono font-semibold tabular-nums text-zinc-100">
                          {product.currentStock}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 font-mono tabular-nums">
                        <span className={low ? 'font-semibold text-[#FF8C2A]' : 'text-zinc-400'}>
                          Min {product.minStockLevel}
                        </span>
                        <span className="h-2 w-3 rounded-sm bg-[#FF6B00]/80" />
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={out}
                    onClick={() => addToCart(product)}
                    className="mt-3.5 w-full rounded-xl bg-[#FF6B00] py-2.5 text-xs font-bold text-white transition hover:bg-[#ff7f24] disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer"
                  >
                    {out ? 'Out of Stock' : 'Add to Sale'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sticky POS Checkout Drawer */}
        <div className="xl:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-white/10 bg-[#14171D]/95 p-5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-[#FF6B00]" />
                <h2 className="font-display text-base font-bold text-white">
                  Current Transaction
                </h2>
              </div>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {cart.reduce((s, l) => s + l.quantity, 0)} items
              </span>
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            {/* Cart Lines with Dynamic Selling Price Input */}
            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 py-8 text-center text-xs text-zinc-500">
                  Select products on the left to build an invoice.
                </div>
              ) : (
                cart.map((line) => {
                  const sellKobo = nairaToKobo(line.sellingPriceNaira);
                  const lineTotal = sellKobo * line.quantity;
                  const lineProfit =
                    (sellKobo - line.product.costPrice) * line.quantity;
                  const hasPrice = sellKobo > 0;

                  return (
                    <div
                      key={line.product.id}
                      className="rounded-xl border border-white/10 bg-[#0D1015] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {line.product.name}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-500">
                            {line.product.code} · Avail: {line.product.currentStock}
                            {showCost &&
                              ` · Cost: ${formatNaira(line.product.costPrice)}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.product.id)}
                          className="rounded p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="flex items-center rounded-lg border border-white/10 bg-[#161920]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.product.id, -1)}
                            className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums text-white">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.product.id, 1)}
                            className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-400">
                            ₦
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={line.sellingPriceNaira}
                            onChange={(e) =>
                              updateCartPrice(line.product.id, e.target.value)
                            }
                            placeholder="Selling Price"
                            className="w-full rounded-lg border border-white/12 bg-[#161920] py-1.5 pl-6 pr-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                          />
                        </div>
                      </div>

                      {hasPrice && (
                        <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-zinc-400">
                            Line:{' '}
                            <span className="font-mono font-semibold text-zinc-200">
                              {formatNaira(lineTotal)}
                            </span>
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              lineProfit > 0
                                ? 'text-emerald-400'
                                : lineProfit === 0
                                ? 'text-amber-400'
                                : 'text-red-400'
                            }`}
                          >
                            {lineProfit > 0
                              ? `+${formatNaira(lineProfit)} profit`
                              : lineProfit === 0
                              ? 'Break-even (₦0)'
                              : `${formatNaira(lineProfit)} loss`}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Customer Details */}
            <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="">Walk-in / Custom Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>

              {!customerId && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone / WhatsApp"
                    className="rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Payment Mode & Totals */}
            <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0D1015] p-1">
                <button
                  type="button"
                  onClick={() => setPaymentMode('FULL')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                    paymentMode === 'FULL'
                      ? 'bg-[#FF6B00] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Full Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('PARTIAL')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                    paymentMode === 'PARTIAL'
                      ? 'bg-amber-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Part Payment
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="CASH">Cash</option>
                  <option value="TRANSFER">Bank Transfer</option>
                  <option value="POS_CARD">POS Card</option>
                </select>

                {paymentMode === 'PARTIAL' ? (
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={initialPaidNaira}
                    onChange={(e) => setInitialPaidNaira(e.target.value)}
                    placeholder="Amount Paid Now (₦)"
                    className="rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 font-mono text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Sale note (optional)"
                    className="rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                )}
              </div>

              {paymentMode === 'PARTIAL' && (
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Balance Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5 rounded-xl bg-[#0D1015] p-3 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Invoice Total</span>
                  <span className="font-mono text-base font-bold tabular-nums text-white">
                    {formatNaira(cartSummary.totalAmountKobo)}
                  </span>
                </div>
                {isAdmin && (
                  <div className="flex justify-between text-zinc-400">
                    <span>Expected Gross Profit</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        cartSummary.grossProfitKobo >= 0
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }`}
                    >
                      {formatNaira(cartSummary.grossProfitKobo)}
                    </span>
                  </div>
                )}
                {paymentMode === 'PARTIAL' && (
                  <div className="flex justify-between text-zinc-400">
                    <span>Balance Due</span>
                    <span className="font-mono font-semibold tabular-nums text-amber-400">
                      {formatNaira(
                        Math.max(
                          0,
                          cartSummary.totalAmountKobo -
                            nairaToKobo(initialPaidNaira || '0'),
                        ),
                      )}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={handleReviewAndConfirm}
                className="w-full rounded-xl bg-[#FF6B00] py-3 text-sm font-bold text-white shadow-[0_6px_22px_rgba(255,107,0,0.3)] transition hover:bg-[#ff7f24] disabled:opacity-45 cursor-pointer"
              >
                {submitting ? 'Processing...' : 'Complete Sale & Invoice'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Below-Cost / Break-Even Confirmation Modal (PRD 9.5 & 9.6) */}
      {priceWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  priceWarning.type === 'BELOW_COST'
                    ? 'bg-red-500/15 text-red-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {priceWarning.type === 'BELOW_COST'
                    ? 'Below-Cost Sale Warning'
                    : 'No Profit on This Sale'}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {priceWarning.type === 'BELOW_COST'
                    ? `This sale is below the cost price of ${priceWarning.productNames.join(', ')}. Are you sure you want to continue?`
                    : `The selling price of ${priceWarning.productNames.join(', ')} is equal to its cost price. You are about to make a sale without profit. Are you sure you want to continue?`}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPriceWarning(null)}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void executeSaleCommit()}
                className={`rounded-xl px-5 py-2 text-sm font-bold text-white cursor-pointer ${
                  priceWarning.type === 'BELOW_COST'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {completedInvoice && (
        <InvoiceModal
          sale={completedInvoice.sale}
          items={completedInvoice.items}
          payments={completedInvoice.payments}
          settings={settings}
          onClose={() => setCompletedInvoice(null)}
        />
      )}
    </div>
  );
};
