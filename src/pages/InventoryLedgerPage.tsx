import React, { useMemo, useState } from 'react';
import { Download, Search, SlidersHorizontal } from 'lucide-react';
import type { InventoryMovement, MovementType, Product, User } from '../types/domain';
import { formatDisplayDateTime } from '../utils/date';
import { exportCsv } from '../utils/exporters';
import { StockAdjustmentModal } from '../components/StockAdjustmentModal';

interface InventoryLedgerPageProps {
  actor: User;
  products: Product[];
  movements: InventoryMovement[];
  onDataChanged: () => void;
}

export const InventoryLedgerPage: React.FC<InventoryLedgerPageProps> = ({
  actor,
  products,
  movements,
  onDataChanged,
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | MovementType>('ALL');
  const [adjustProductId, setAdjustProductId] = useState<string | null>(null);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...movements]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((m) => (typeFilter === 'ALL' ? true : m.type === typeFilter))
      .filter((m) => {
        if (!q) return true;
        const p = productMap.get(m.productId);
        return (
          m.reference.toLowerCase().includes(q) ||
          m.notes.toLowerCase().includes(q) ||
          (p?.name.toLowerCase().includes(q) ?? false) ||
          (p?.code.toLowerCase().includes(q) ?? false)
        );
      });
  }, [movements, typeFilter, search, productMap]);

  const selectedAdjustProduct = products.find((p) => p.id === adjustProductId);

  const handleExportCsv = () => {
    exportCsv(
      `nnadix-inventory-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Product', 'SKU', 'Movement', 'Reference', 'Prev', 'Delta', 'New Balance', 'User', 'Notes'],
      filtered.map((m) => {
        const p = productMap.get(m.productId);
        return [
          formatDisplayDateTime(m.createdAt),
          p?.name ?? '',
          p?.code ?? '',
          m.type,
          m.reference,
          m.previousStock,
          m.quantityDelta,
          m.newStock,
          m.userName,
          m.notes,
        ];
      }),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">Traceable Stock Movement Ledger</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Inventory Ledger
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && products.length > 0 && (
            <button
              type="button"
              onClick={() => setAdjustProductId(products[0].id)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#161920] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FF6B00]/50 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF6B00]" />
              Stock Adjustment
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, SKU, reference, or note..."
            className="w-full rounded-xl border border-white/10 bg-[#161920] py-2.5 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | MovementType)}
          className="rounded-xl border border-white/10 bg-[#161920] px-4 py-2.5 text-xs font-medium text-white focus:border-[#FF6B00] focus:outline-none"
        >
          <option value="ALL">All Movement Types</option>
          <option value="OPENING">Opening Stock</option>
          <option value="RESTOCK">Restock</option>
          <option value="SALE">Sale</option>
          <option value="ADJUSTMENT_IN">Adjustment (+)</option>
          <option value="ADJUSTMENT_OUT">Adjustment (-)</option>
        </select>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Product</th>
                <th className="py-2.5 px-3 font-medium">Movement</th>
                <th className="py-2.5 px-3 font-medium">Reference</th>
                <th className="py-2.5 px-3 text-right font-medium">Prev</th>
                <th className="py-2.5 px-3 text-right font-medium">Change</th>
                <th className="py-2.5 px-3 text-right font-medium">Balance</th>
                <th className="py-2.5 px-3 font-medium">User</th>
                <th className="py-2.5 pl-3 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((m) => {
                const p = productMap.get(m.productId);
                return (
                  <tr key={m.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-zinc-400">
                      {formatDisplayDateTime(m.createdAt)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-white">
                        {p?.name ?? 'Product'}
                      </span>
                      <span className="ml-1.5 font-mono text-xs text-zinc-500">
                        {p?.code}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-zinc-300">
                      {m.type.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#FF8C2A]">
                      {m.reference}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-400">
                      {m.previousStock}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                        m.quantityDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-white">
                      {m.newStock}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-300">{m.userName}</td>
                    <td className="py-2.5 pl-3 text-xs text-zinc-400">{m.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedAdjustProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-5 shadow-2xl">
            <label className="mb-2 block text-xs font-medium text-zinc-300">
              Select Product to Adjust
            </label>
            <select
              value={adjustProductId ?? ''}
              onChange={(e) => setAdjustProductId(e.target.value)}
              className="mb-4 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white"
            >
              {products
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) — Stock: {p.currentStock}
                  </option>
                ))}
            </select>
            <StockAdjustmentModal
              actor={actor}
              product={selectedAdjustProduct}
              onClose={() => setAdjustProductId(null)}
              onSuccess={() => {
                setAdjustProductId(null);
                onDataChanged();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
