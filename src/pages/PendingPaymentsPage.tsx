import React, { useMemo, useState } from 'react';
import { CreditCard, Search, X } from 'lucide-react';
import type {
  BusinessSettings,
  Payment,
  PaymentMethod,
  Sale,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira, koboToNaira, nairaToKobo } from '../utils/currency';
import { formatDisplayDateTime } from '../utils/date';
import { recordInstallmentPayment } from '../services/businessService';
import { InvoiceModal } from '../components/InvoiceModal';

interface PendingPaymentsPageProps {
  actor: User;
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  settings: BusinessSettings;
  onDataChanged: () => void;
}

export const PendingPaymentsPage: React.FC<PendingPaymentsPageProps> = ({
  actor,
  sales,
  saleItems,
  payments,
  settings,
  onDataChanged,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PARTIALLY_PAID' | 'UNPAID' | 'OVERDUE'
  >('ALL');

  const [payingSale, setPayingSale] = useState<Sale | null>(null);
  const [payAmountNaira, setPayAmountNaira] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [savingPay, setSavingPay] = useState(false);

  const [previewSale, setPreviewSale] = useState<Sale | null>(null);

  const pendingSales = useMemo(
    () =>
      sales
        .filter((s) => s.amountPaid < s.totalAmount)
        .sort((a, b) => b.createdAt - a.createdAt),
    [sales],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingSales
      .filter((s) =>
        statusFilter === 'ALL' ? true : s.paymentStatus === statusFilter,
      )
      .filter((s) => {
        if (!q) return true;
        return (
          s.invoiceNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          s.customerPhone.toLowerCase().includes(q)
        );
      });
  }, [pendingSales, statusFilter, search]);

  const summary = useMemo(() => {
    const totalPendingCount = pendingSales.length;
    const totalOutstanding = pendingSales.reduce(
      (s, x) => s + Math.max(0, x.totalAmount - x.amountPaid),
      0,
    );
    const overdueCount = pendingSales.filter(
      (s) => s.paymentStatus === 'OVERDUE',
    ).length;
    const partialPaidSum = pendingSales.reduce((s, x) => s + x.amountPaid, 0);
    return { totalPendingCount, totalOutstanding, overdueCount, partialPaidSum };
  }, [pendingSales]);

  const openPaymentModal = (sale: Sale) => {
    const remaining = Math.max(0, sale.totalAmount - sale.amountPaid);
    setPayingSale(sale);
    setPayAmountNaira(String(koboToNaira(remaining)));
    setPayMethod('CASH');
    setPayNotes('');
    setPayError(null);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingSale) return;
    setPayError(null);
    setSavingPay(true);
    try {
      await recordInstallmentPayment(actor, {
        saleId: payingSale.id,
        amountKobo: nairaToKobo(payAmountNaira),
        method: payMethod,
        notes: payNotes,
      });
      setPayingSale(null);
      onDataChanged();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setSavingPay(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-zinc-400">
          Part-Payment Invoices & Outstanding Customer Balances
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">
          Pending Payments
        </h1>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Pending Invoices</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {summary.totalPendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Outstanding Balance</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-400">
            {formatNaira(summary.totalOutstanding)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Installments Collected</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {formatNaira(summary.partialPaidSum)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#15181F]/90 p-4">
          <p className="text-xs text-zinc-400">Overdue Invoices</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-400">
            {summary.overdueCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number or customer..."
            className="w-full rounded-xl border border-white/10 bg-[#161920] py-2.5 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(
              e.target.value as 'ALL' | 'PARTIALLY_PAID' | 'UNPAID' | 'OVERDUE',
            )
          }
          className="rounded-xl border border-white/10 bg-[#161920] px-4 py-2.5 text-xs font-medium text-white focus:border-[#FF6B00] focus:outline-none"
        >
          <option value="ALL">All Pending Statuses</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="UNPAID">Unpaid</option>
          <option value="OVERDUE">Overdue</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Invoice</th>
                <th className="py-2.5 px-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Customer</th>
                <th className="py-2.5 px-3 text-right font-medium">Total</th>
                <th className="py-2.5 px-3 text-right font-medium">Paid</th>
                <th className="py-2.5 px-3 text-right font-medium">Balance Due</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-zinc-500">
                    No pending part-payment invoices found.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => {
                  const balance = Math.max(0, sale.totalAmount - sale.amountPaid);
                  return (
                    <tr key={sale.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#FF8C2A]">
                        {sale.invoiceNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-zinc-400">
                        {formatDisplayDateTime(sale.createdAt)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-white">
                          {sale.customerName}
                        </div>
                        {sale.customerPhone && (
                          <div className="text-xs text-zinc-500">
                            {sale.customerPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                        {formatNaira(sale.totalAmount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-400">
                        {formatNaira(sale.amountPaid)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-amber-400">
                        {formatNaira(balance)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            sale.paymentStatus === 'OVERDUE'
                              ? 'bg-red-500/15 text-red-400'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {sale.paymentStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewSale(sale)}
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                          >
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(sale)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FF6B00] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
                          >
                            <CreditCard className="h-3 w-3" />
                            Pay
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Record Installment Payment
                </h2>
                <p className="font-mono text-xs text-[#FF8C2A]">
                  {payingSale.invoiceNumber} · {payingSale.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingSale(null)}
                className="rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="mt-4 space-y-4">
              {payError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {payError}
                </div>
              )}

              <div className="rounded-xl bg-[#0D1015] p-3 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Outstanding Balance</span>
                  <span className="font-mono font-bold tabular-nums text-amber-400">
                    {formatNaira(payingSale.totalAmount - payingSale.amountPaid)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Payment Amount (₦)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={payAmountNaira}
                  onChange={(e) => setPayAmountNaira(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Payment Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="CASH">Cash</option>
                  <option value="TRANSFER">Bank Transfer</option>
                  <option value="POS_CARD">POS Card</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Notes
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Optional receipt or transfer ref"
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingSale(null)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
                >
                  {savingPay ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewSale && (
        <InvoiceModal
          sale={previewSale}
          items={saleItems.filter((i) => i.saleId === previewSale.id)}
          payments={payments.filter((p) => p.saleId === previewSale.id)}
          settings={settings}
          onClose={() => setPreviewSale(null)}
          onRecordPayment={(s) => {
            setPreviewSale(null);
            openPaymentModal(s);
          }}
        />
      )}
    </div>
  );
};
