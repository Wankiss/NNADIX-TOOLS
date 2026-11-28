import React, { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import type {
  Category,
  Product,
  Sale,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira, formatPdfNaira } from '../utils/currency';
import {
  type DatePeriodPreset,
  formatDisplayDateTime,
  getDateRangeForPreset,
  getLocalBusinessDate,
} from '../utils/date';
import { exportCsv, exportReportPdf } from '../utils/exporters';

interface ReportsPageProps {
  actor: User;
  products: Product[];
  categories: Category[];
  sales: Sale[];
  saleItems: SaleItem[];
  users: User[];
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  products,
  sales,
  saleItems,
}) => {
  const today = getLocalBusinessDate();
  const [preset, setPreset] = useState<DatePeriodPreset>('month');
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);
  const [activeTab, setActiveTab] = useState<
    'PROFIT' | 'PRODUCTS' | 'CASHIERS' | 'VALUATION'
  >('PROFIT');

  const range = useMemo(
    () => getDateRangeForPreset(preset, customStart, customEnd),
    [preset, customStart, customEnd],
  );

  const periodSales = useMemo(
    () =>
      sales
        .filter(
          (s) => s.businessDate >= range.start && s.businessDate <= range.end,
        )
        .sort((a, b) => b.createdAt - a.createdAt),
    [sales, range],
  );

  const periodSaleIds = useMemo(
    () => new Set(periodSales.map((s) => s.id)),
    [periodSales],
  );

  const periodItems = useMemo(
    () => saleItems.filter((i) => periodSaleIds.has(i.saleId)),
    [saleItems, periodSaleIds],
  );

  const financialSummary = useMemo(() => {
    const revenue = periodSales.reduce((s, x) => s + x.totalAmount, 0);
    const cogs = periodSales.reduce((s, x) => s + x.totalCost, 0);
    const grossProfit = periodSales.reduce((s, x) => s + x.grossProfit, 0);
    const pendingSales = periodSales.filter((x) => x.amountPaid < x.totalAmount);
    const pendingPayments = pendingSales.reduce(
      (s, x) => s + Math.max(0, x.totalAmount - x.amountPaid),
      0,
    );
    const pendingCount = pendingSales.length;
    const unitsSold = periodItems.reduce((s, i) => s + i.quantity, 0);
    const lossLines = periodItems.filter((i) => i.lineGrossProfit < 0).length;
    return {
      revenue,
      cogs,
      grossProfit,
      pendingPayments,
      pendingCount,
      unitsSold,
      lossLines,
    };
  }, [periodSales, periodItems]);

  const productProfitRows = useMemo(() => {
    const agg = new Map<
      string,
      {
        code: string;
        name: string;
        qty: number;
        revenue: number;
        cost: number;
        grossProfit: number;
        belowCostCount: number;
      }
    >();
    for (const item of periodItems) {
      const cur = agg.get(item.productId) ?? {
        code: item.productCode,
        name: item.productName,
        qty: 0,
        revenue: 0,
        cost: 0,
        grossProfit: 0,
        belowCostCount: 0,
      };
      cur.qty += item.quantity;
      cur.revenue += item.lineTotal;
      cur.cost += item.unitCostSnapshot * item.quantity;
      cur.grossProfit += item.lineGrossProfit;
      if (item.lineGrossProfit < 0) cur.belowCostCount += 1;
      agg.set(item.productId, cur);
    }
    return Array.from(agg.values()).sort((a, b) => b.grossProfit - a.grossProfit);
  }, [periodItems]);

  const cashierRows = useMemo(() => {
    const agg = new Map<
      string,
      { name: string; count: number; revenue: number; grossProfit: number; collected: number }
    >();
    for (const s of periodSales) {
      const cur = agg.get(s.cashierId) ?? {
        name: s.cashierName,
        count: 0,
        revenue: 0,
        grossProfit: 0,
        collected: 0,
      };
      cur.count += 1;
      cur.revenue += s.totalAmount;
      cur.grossProfit += s.grossProfit;
      cur.collected += s.amountPaid;
      agg.set(s.cashierId, cur);
    }
    return Array.from(agg.values()).sort((a, b) => b.revenue - a.revenue);
  }, [periodSales]);

  const inventoryValuation = useMemo(() => {
    const active = products.filter((p) => p.active);
    const totalValue = active.reduce(
      (s, p) => s + p.costPrice * p.currentStock,
      0,
    );
    return { active, totalValue };
  }, [products]);

  const handleExportCsv = () => {
    if (activeTab === 'PROFIT') {
      exportCsv(
        `nnadix-sales-profit-${range.start}-to-${range.end}.csv`,
        ['Invoice', 'Date', 'Customer', 'Cashier', 'Revenue', 'COGS', 'Gross Profit', 'Paid', 'Status'],
        periodSales.map((s) => [
          s.invoiceNumber,
          formatDisplayDateTime(s.createdAt),
          s.customerName,
          s.cashierName,
          formatPdfNaira(s.totalAmount),
          formatPdfNaira(s.totalCost),
          formatPdfNaira(s.grossProfit),
          formatPdfNaira(s.amountPaid),
          s.paymentStatus,
        ]),
      );
    } else if (activeTab === 'PRODUCTS') {
      exportCsv(
        `nnadix-product-profit-${range.start}-to-${range.end}.csv`,
        ['SKU', 'Product', 'Units Sold', 'Revenue', 'COGS', 'Gross Profit'],
        productProfitRows.map((r) => [
          r.code,
          r.name,
          r.qty,
          formatPdfNaira(r.revenue),
          formatPdfNaira(r.cost),
          formatPdfNaira(r.grossProfit),
        ]),
      );
    } else if (activeTab === 'CASHIERS') {
      exportCsv(
        `nnadix-cashier-report-${range.start}-to-${range.end}.csv`,
        ['Cashier', 'Invoices', 'Sales Revenue', 'Gross Profit', 'Cash Collected'],
        cashierRows.map((r) => [
          r.name,
          r.count,
          formatPdfNaira(r.revenue),
          formatPdfNaira(r.grossProfit),
          formatPdfNaira(r.collected),
        ]),
      );
    } else {
      exportCsv(
        `nnadix-inventory-valuation-${today}.csv`,
        ['SKU', 'Product', 'Stock', 'Unit Cost', 'Stock Value'],
        inventoryValuation.active.map((p) => [
          p.code,
          p.name,
          p.currentStock,
          formatPdfNaira(p.costPrice),
          formatPdfNaira(p.costPrice * p.currentStock),
        ]),
      );
    }
  };

  const handleExportPdf = () => {
    const kpis = [
      { label: 'Sales Revenue', value: formatPdfNaira(financialSummary.revenue) },
      { label: 'Cost of Goods Sold', value: formatPdfNaira(financialSummary.cogs) },
      { label: 'Gross Profit', value: formatPdfNaira(financialSummary.grossProfit) },
      { label: 'Pending Payments', value: formatPdfNaira(financialSummary.pendingPayments) },
    ];
    exportReportPdf(
      'Sales & Gross Profit Report',
      `Period: ${range.start} to ${range.end}`,
      kpis,
      ['Invoice #', 'Customer', 'Revenue', 'COGS', 'Gross Profit', 'Status'],
      periodSales.map((s) => [
        s.invoiceNumber,
        s.customerName,
        formatPdfNaira(s.totalAmount),
        formatPdfNaira(s.totalCost),
        formatPdfNaira(s.grossProfit),
        s.paymentStatus,
      ]),
      `nnadix-report-${range.start}-to-${range.end}.pdf`,
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            Financial Performance, Gross Profit & Stock Valuation
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Reports & Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#161920] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-white/30 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#14171D]/90 p-3">
        {(['today', 'week', 'month', 'year', 'custom'] as DatePeriodPreset[]).map(
          (p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                preset === p
                  ? 'bg-[#FF6B00] text-white'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              {p === 'week'
                ? 'This Week'
                : p === 'month'
                ? 'This Month'
                : p === 'year'
                ? 'This Year'
                : p}
            </button>
          ),
        )}

        {preset === 'custom' && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0D1015] px-2.5 py-1.5 text-xs text-white"
            />
            <span className="text-xs text-zinc-500">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0D1015] px-2.5 py-1.5 text-xs text-white"
            />
          </div>
        )}
      </div>

      {/* Financial Terminology KPIs (PRD 9.8 & 9.9) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Sales Revenue</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {formatNaira(financialSummary.revenue)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
            {periodSales.length} transactions · {financialSummary.unitsSold} units
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Cost of Goods Sold (COGS)</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-200">
            {formatNaira(financialSummary.cogs)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Historical cost basis at time of sale
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Gross Profit</p>
          <p
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              financialSummary.grossProfit >= 0
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {formatNaira(financialSummary.grossProfit)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {financialSummary.lossLines} below-cost line(s) in period
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Pending Payments</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#FF8C2A]">
            {formatNaira(financialSummary.pendingPayments)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
            {financialSummary.pendingCount} unpaid/partial invoice(s) in period
          </p>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['PROFIT', 'Transactions & Gross Profit'],
            ['PRODUCTS', 'Profit by Product'],
            ['CASHIERS', 'Cashier Activity'],
            ['VALUATION', 'Inventory Valuation'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === key
                ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-white'
                : 'border-white/10 bg-[#14171D] text-zinc-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Report Tables */}
      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="overflow-x-auto">
          {activeTab === 'PROFIT' && (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Invoice</th>
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Customer</th>
                  <th className="py-2.5 px-3 text-right font-medium">Revenue</th>
                  <th className="py-2.5 px-3 text-right font-medium">COGS</th>
                  <th className="py-2.5 px-3 text-right font-medium">Gross Profit</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {periodSales.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#FF8C2A]">
                      {s.invoiceNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-zinc-400">
                      {formatDisplayDateTime(s.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 text-white">{s.customerName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                      {formatNaira(s.totalAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-400">
                      {formatNaira(s.totalCost)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                        s.grossProfit > 0
                          ? 'text-emerald-400'
                          : s.grossProfit === 0
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }`}
                    >
                      {formatNaira(s.grossProfit)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-zinc-300">
                      {formatNaira(s.amountPaid)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'PRODUCTS' && (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">SKU</th>
                  <th className="py-2.5 px-3 font-medium">Product</th>
                  <th className="py-2.5 px-3 text-right font-medium">Units Sold</th>
                  <th className="py-2.5 px-3 text-right font-medium">Revenue</th>
                  <th className="py-2.5 px-3 text-right font-medium">COGS</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {productProfitRows.map((r) => (
                  <tr key={r.code}>
                    <td className="py-2.5 pr-4 font-mono text-xs text-zinc-400">
                      {r.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {r.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200">
                      {r.qty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                      {formatNaira(r.revenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-400">
                      {formatNaira(r.cost)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-mono font-bold tabular-nums ${
                        r.grossProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatNaira(r.grossProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'CASHIERS' && (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Staff Member</th>
                  <th className="py-2.5 px-3 text-right font-medium">Invoices</th>
                  <th className="py-2.5 px-3 text-right font-medium">Sales Revenue</th>
                  <th className="py-2.5 px-3 text-right font-medium">Gross Profit</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {cashierRows.map((r) => (
                  <tr key={r.name}>
                    <td className="py-2.5 pr-4 font-medium text-white">{r.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-300">
                      {r.count}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                      {formatNaira(r.revenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                      {formatNaira(r.grossProfit)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-zinc-300">
                      {formatNaira(r.collected)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'VALUATION' && (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">SKU</th>
                  <th className="py-2.5 px-3 font-medium">Product</th>
                  <th className="py-2.5 px-3 text-right font-medium">Current Stock</th>
                  <th className="py-2.5 px-3 text-right font-medium">Unit Cost</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Stock Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {inventoryValuation.active.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs text-zinc-400">
                      {p.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">{p.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200">
                      {p.currentStock}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-300">
                      {formatNaira(p.costPrice)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-[#FF8C2A]">
                      {formatNaira(p.costPrice * p.currentStock)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
