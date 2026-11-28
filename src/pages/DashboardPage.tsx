import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Clock,
  DollarSign,
  Package,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import type {
  AppPage,
  Category,
  InventoryMovement,
  Product,
  RestockRecord,
  Sale,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira } from '../utils/currency';
import {
  addDaysToDateKey,
  formatDisplayDateTime,
  getLocalBusinessDate,
} from '../utils/date';

interface DashboardPageProps {
  actor: User;
  products: Product[];
  categories: Category[];
  sales: Sale[];
  saleItems: SaleItem[];
  movements: InventoryMovement[];
  restocks: RestockRecord[];
  onNavigate: (page: AppPage) => void;
  onOpenProductDetails: (productId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  actor,
  products,
  categories,
  sales,
  saleItems,
  movements,
  restocks,
  onNavigate,
  onOpenProductDetails,
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const today = getLocalBusinessDate();

  const metrics = useMemo(() => {
    const activeProducts = products.filter((p) => p.active);
    const totalUnits = activeProducts.reduce((s, p) => s + p.currentStock, 0);
    const lowStock = activeProducts.filter(
      (p) => p.currentStock <= p.minStockLevel,
    );

    const todaySales = sales.filter((s) => s.businessDate === today);
    const salesTodayAmount = todaySales.reduce((s, x) => s + x.totalAmount, 0);
    const profitTodayAmount = todaySales.reduce((s, x) => s + x.grossProfit, 0);

    const pendingSales = sales.filter((s) => s.amountPaid < s.totalAmount);
    const pendingBalance = pendingSales.reduce(
      (s, x) => s + Math.max(0, x.totalAmount - x.amountPaid),
      0,
    );

    return {
      totalProducts: activeProducts.length,
      totalUnits,
      lowStock,
      salesTodayCount: todaySales.length,
      salesTodayAmount,
      profitTodayAmount,
      pendingCount: pendingSales.length,
      pendingBalance,
      totalRestocks: restocks.length,
    };
  }, [products, sales, restocks, today]);

  // 7-day sales & gross profit bar chart data
  const sevenDayTrend = useMemo(() => {
    const days: Array<{
      dateKey: string;
      label: string;
      revenue: number;
      profit: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const key = addDaysToDateKey(today, -i);
      const daySales = sales.filter((s) => s.businessDate === key);
      const dt = new Date(`${key}T00:00:00`);
      days.push({
        dateKey: key,
        label: dt.toLocaleString('en-US', { weekday: 'short' }),
        revenue: daySales.reduce((s, x) => s + x.totalAmount, 0),
        profit: daySales.reduce((s, x) => s + x.grossProfit, 0),
      });
    }
    const maxVal = Math.max(
      1,
      ...days.map((d) => Math.max(d.revenue, d.profit)),
    );
    return { days, maxVal };
  }, [sales, today]);

  // Revenue by Category
  const categoryRevenue = useMemo(() => {
    const productById = new Map(products.map((p) => [p.id, p]));
    const catTotals = new Map<string, number>();

    for (const item of saleItems) {
      const prod = productById.get(item.productId);
      if (!prod) continue;
      catTotals.set(
        prod.categoryId,
        (catTotals.get(prod.categoryId) ?? 0) + item.lineTotal,
      );
    }

    const totalAll = Array.from(catTotals.values()).reduce((a, b) => a + b, 0);
    return categories
      .map((c) => {
        const rev = catTotals.get(c.id) ?? 0;
        return {
          id: c.id,
          name: c.name,
          revenue: rev,
          pct: totalAll > 0 ? Math.round((rev / totalAll) * 100) : 0,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [products, categories, saleItems]);

  const recentMovements = useMemo(
    () => [...movements].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6),
    [movements],
  );

  const productNameMap = useMemo(
    () => new Map(products.map((p) => [p.id, p.name])),
    [products],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            {isAdmin ? 'Administrator Overview' : 'Cashier Operations'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(255,107,0,0.28)] transition hover:bg-[#ff7f24] cursor-pointer"
          >
            New Sale
            <ArrowUpRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('track-invoice')}
            className="rounded-xl border border-white/10 bg-[#161920] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-white/25 cursor-pointer"
          >
            Track Invoice
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Sales Today</span>
            <DollarSign className="h-4 w-4 text-[#FF6B00]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {formatNaira(metrics.salesTodayAmount)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {metrics.salesTodayCount} invoice{metrics.salesTodayCount === 1 ? '' : 's'} today
          </p>
        </div>

        {isAdmin ? (
          <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Gross Profit Today</span>
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {formatNaira(metrics.profitTodayAmount)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Based on historical sale cost snapshots
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Catalog Products</span>
              <Package className="h-4 w-4 text-[#FF6B00]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
              {metrics.totalProducts}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              {metrics.totalUnits} total units available
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Pending Payments</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-400">
            {formatNaira(metrics.pendingBalance)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {metrics.pendingCount} unpaid / partial invoice{metrics.pendingCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Inventory Units</span>
            <Boxes className="h-4 w-4 text-zinc-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {metrics.totalUnits}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {metrics.totalProducts} active SKUs · {metrics.lowStock.length} low stock
          </p>
        </div>
      </div>

      {/* Main Analytics + Alerts Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 7-Day Revenue & Gross Profit Chart */}
        <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                7-Day Sales{isAdmin ? ' & Gross Profit' : ''}
              </h2>
              <p className="text-xs text-zinc-400">
                Calculated from saved local transactions
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#FF6B00]" />
                Revenue
              </span>
              {isAdmin && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  Gross Profit
                </span>
              )}
            </div>
          </div>

          <div className="mt-6 flex h-52 items-end justify-between gap-3">
            {sevenDayTrend.days.map((d) => {
              const revPct = Math.max(
                4,
                Math.round((d.revenue / sevenDayTrend.maxVal) * 100),
              );
              const profPct = Math.max(
                2,
                Math.round((Math.max(0, d.profit) / sevenDayTrend.maxVal) * 100),
              );
              return (
                <div
                  key={d.dateKey}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <div className="flex h-40 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Revenue: ${formatNaira(d.revenue)}`}
                      className="w-3.5 rounded-t-md bg-[#FF6B00] transition-all sm:w-5"
                      style={{ height: `${d.revenue > 0 ? revPct : 3}%` }}
                    />
                    {isAdmin && (
                      <div
                        title={`Gross Profit: ${formatNaira(d.profit)}`}
                        className="w-3.5 rounded-t-md bg-emerald-500/85 transition-all sm:w-5"
                        style={{ height: `${d.profit > 0 ? profPct : 2}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-zinc-400">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low Stock Alerts + Category Revenue */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Low Stock Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="text-xs font-semibold text-[#FF8C2A] hover:underline cursor-pointer"
              >
                View Catalog
              </button>
            </div>

            {metrics.lowStock.length === 0 ? (
              <p className="py-4 text-xs text-emerald-400">
                All active products are above minimum stock levels.
              </p>
            ) : (
              <div className="divide-y divide-white/5">
                {metrics.lowStock.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProductDetails(p.id)}
                    className="flex w-full items-center justify-between py-2.5 text-left hover:bg-white/[0.02] cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-semibold text-white">{p.name}</p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {p.code} · Min {p.minStockLevel}
                      </p>
                    </div>
                    <span className="rounded-md bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-amber-300">
                      {p.currentStock} left
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
            <h2 className="font-display text-base font-bold text-white">
              Revenue by Category
            </h2>
            <div className="mt-3 space-y-2.5">
              {categoryRevenue.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-300">{cat.name}</span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {formatNaira(cat.revenue)} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-[#FF6B00]"
                      style={{ width: `${Math.max(cat.pct, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Business Activities */}
      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#FF6B00]" />
            <h2 className="font-display text-base font-bold text-white">
              Recent Inventory & Sales Activity
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-xs font-semibold text-[#FF8C2A] hover:underline cursor-pointer"
          >
            Open Ledger
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-zinc-400">
                <th className="py-2 pr-4 font-medium">Time</th>
                <th className="py-2 px-3 font-medium">Product</th>
                <th className="py-2 px-3 font-medium">Type</th>
                <th className="py-2 px-3 font-medium">Reference</th>
                <th className="py-2 px-3 font-medium">Delta</th>
                <th className="py-2 pl-3 font-medium">User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {recentMovements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-4 font-mono tabular-nums text-zinc-400">
                    {formatDisplayDateTime(m.createdAt)}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-white">
                    {productNameMap.get(m.productId) ?? 'Product'}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-300">{m.type}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-400">
                    {m.reference}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono font-bold tabular-nums ${
                      m.quantityDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </td>
                  <td className="py-2.5 pl-3 text-zinc-300">{m.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
