import React, { useMemo, useState } from 'react';
import { PackagePlus, Search } from 'lucide-react';
import type { Product, RestockRecord, User } from '../types/domain';
import { formatNaira } from '../utils/currency';
import { formatDisplayDateTime } from '../utils/date';
import { RestockModal } from '../components/RestockModal';

interface RestockPageProps {
  actor: User;
  products: Product[];
  restocks: RestockRecord[];
  onDataChanged: () => void;
}

export const RestockPage: React.FC<RestockPageProps> = ({
  actor,
  products,
  restocks,
  onDataChanged,
}) => {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...restocks]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((r) => {
        if (!q) return true;
        const p = productMap.get(r.productId);
        return (
          r.reference.toLowerCase().includes(q) ||
          r.supplierName.toLowerCase().includes(q) ||
          (p?.name.toLowerCase().includes(q) ?? false) ||
          (p?.code.toLowerCase().includes(q) ?? false)
        );
      });
  }, [restocks, search, productMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">Inventory Replenishment</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Restocking
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(255,107,0,0.28)] hover:bg-[#ff7f24] cursor-pointer"
        >
          <PackagePlus className="h-4 w-4" />
          Record New Restock
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by reference, product, SKU, or supplier..."
          className="w-full rounded-xl border border-white/10 bg-[#161920] py-3 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
        />
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Reference</th>
                <th className="py-2.5 px-3 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Product</th>
                <th className="py-2.5 px-3 font-medium">Supplier</th>
                <th className="py-2.5 px-3 text-right font-medium">Qty</th>
                <th className="py-2.5 px-3 text-right font-medium">Unit Cost</th>
                <th className="py-2.5 px-3 text-right font-medium">Total Cost</th>
                <th className="py-2.5 pl-3 font-medium">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-zinc-500">
                    No restocking records found.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const p = productMap.get(r.productId);
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#FF8C2A]">
                        {r.reference}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-zinc-400">
                        {formatDisplayDateTime(r.createdAt)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-white">
                          {p?.name ?? 'Product'}
                        </span>
                        <span className="ml-2 font-mono text-xs text-zinc-500">
                          {p?.code}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-zinc-300">{r.supplierName}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                        +{r.quantity}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                        {formatNaira(r.unitPurchaseCost)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-white">
                        {formatNaira(r.totalPurchaseCost)}
                      </td>
                      <td className="py-3 pl-3 text-zinc-300">{r.userName}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <RestockModal
          actor={actor}
          products={products}
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            onDataChanged();
          }}
        />
      )}
    </div>
  );
};
