import React, { useMemo, useState } from 'react';
import { AlertCircle, FileSearch, Search } from 'lucide-react';
import type {
  BusinessSettings,
  Payment,
  Sale,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira } from '../utils/currency';
import { formatDisplayDateTime } from '../utils/date';
import { InvoiceModal } from '../components/InvoiceModal';

interface TrackInvoicePageProps {
  actor: User;
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  settings: BusinessSettings;
  initialFilterText?: string;
}

export const TrackInvoicePage: React.FC<TrackInvoicePageProps> = ({
  actor,
  sales,
  saleItems,
  payments,
  settings,
  initialFilterText = '',
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const [refInput, setRefInput] = useState('');
  const [tableFilter, setTableFilter] = useState(initialFilterText);
  const [notFoundOpen, setNotFoundOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  const handleTrackSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = refInput.trim().toUpperCase();
    if (!q) return;
    const match = sales.find((s) => s.invoiceNumber.toUpperCase() === q);
    if (!match) {
      setNotFoundOpen(true);
      return;
    }
    setSelectedSale(match);
  };

  const filteredHistory = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    return [...sales]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((s) => {
        if (!q) return true;
        const lines = saleItems.filter((i) => i.saleId === s.id);
        return (
          s.invoiceNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          lines.some(
            (l) =>
              l.productCode.toLowerCase().includes(q) ||
              l.productName.toLowerCase().includes(q),
          )
        );
      });
  }, [sales, saleItems, tableFilter]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-zinc-400">
          Document Lookup & Complete Sales History
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">
          Track Invoice
        </h1>
      </div>

      {/* Exact Reference Search Box */}
      <form
        onSubmit={handleTrackSearch}
        className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5"
      >
        <label className="mb-2 block text-xs font-medium text-zinc-300">
          Enter Exact Invoice Number (e.g. INV-{new Date().getFullYear()}-00001)
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <FileSearch className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FF6B00]" />
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder={`INV-${new Date().getFullYear()}-00001`}
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] py-3 pl-11 pr-4 font-mono text-sm uppercase text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#FF6B00] px-6 py-3 text-sm font-bold text-white hover:bg-[#ff7f24] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retrieve Invoice
          </button>
        </div>
      </form>

      {/* Sales History Archive */}
      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-white">
            Sales Invoices Archive
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filter by invoice, customer, SKU..."
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Invoice #</th>
                <th className="py-2.5 px-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Customer</th>
                <th className="py-2.5 px-3 font-medium">Cashier</th>
                <th className="py-2.5 px-3 text-right font-medium">Total</th>
                {isAdmin && (
                  <th className="py-2.5 px-3 text-right font-medium">
                    Gross Profit
                  </th>
                )}
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredHistory.map((sale) => (
                <tr key={sale.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#FF8C2A]">
                    {sale.invoiceNumber}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs tabular-nums text-zinc-400">
                    {formatDisplayDateTime(sale.createdAt)}
                  </td>
                  <td className="py-3 px-3 font-medium text-white">
                    {sale.customerName}
                  </td>
                  <td className="py-3 px-3 text-zinc-300">{sale.cashierName}</td>
                  <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-white">
                    {formatNaira(sale.totalAmount)}
                  </td>
                  {isAdmin && (
                    <td
                      className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                        sale.grossProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatNaira(sale.grossProfit)}
                    </td>
                  )}
                  <td className="py-3 px-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        sale.paymentStatus === 'PAID'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : sale.paymentStatus === 'OVERDUE'
                          ? 'bg-red-500/15 text-red-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {sale.paymentStatus.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedSale(sale)}
                      className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#FF6B00]/50 hover:text-white cursor-pointer"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exact PRD 15.4 Error Modal */}
      {notFoundOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Invoice not found</h3>
                <p className="mt-1.5 text-sm text-zinc-300">
                  Check the invoice number and try again.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotFoundOpen(false)}
              className="mt-5 w-full rounded-xl bg-[#FF6B00] py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {selectedSale && (
        <InvoiceModal
          sale={selectedSale}
          items={saleItems.filter((i) => i.saleId === selectedSale.id)}
          payments={payments.filter((p) => p.saleId === selectedSale.id)}
          settings={settings}
          onClose={() => setSelectedSale(null)}
        />
      )}
    </div>
  );
};
