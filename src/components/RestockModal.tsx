import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { Product, User } from '../types/domain';
import { formatNaira, koboToNaira, nairaToKobo } from '../utils/currency';
import { recordRestock } from '../services/businessService';

interface RestockModalProps {
  actor: User;
  products: Product[];
  initialProductId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const RestockModal: React.FC<RestockModalProps> = ({
  actor,
  products,
  initialProductId,
  onClose,
  onSuccess,
}) => {
  const activeProducts = products.filter((p) => p.active);
  const [productId, setProductId] = useState(
    initialProductId || activeProducts[0]?.id || '',
  );
  const selected = activeProducts.find((p) => p.id === productId);

  const [quantity, setQuantity] = useState('10');
  const [unitCostNaira, setUnitCostNaira] = useState(
    selected ? String(koboToNaira(selected.costPrice)) : '',
  );
  const [supplierName, setSupplierName] = useState('');
  const [notes, setNotes] = useState('');
  const [updateCurrentCost, setUpdateCurrentCost] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleProductChange = (id: string) => {
    setProductId(id);
    const p = activeProducts.find((item) => item.id === id);
    if (p) setUnitCostNaira(String(koboToNaira(p.costPrice)));
  };

  const qtyNum = Math.max(0, parseInt(quantity || '0', 10) || 0);
  const unitKobo = nairaToKobo(unitCostNaira);
  const totalCostKobo = qtyNum * unitKobo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await recordRestock(actor, {
        productId,
        quantity: qtyNum,
        unitPurchaseCostKobo: unitKobo,
        supplierName,
        notes,
        updateProductCurrentCost: updateCurrentCost,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record restock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Record Stock Purchase</h2>
            <p className="text-xs text-zinc-400">
              Adds a traceable restock ledger entry and preserves purchase cost history.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Product
            </label>
            <select
              value={productId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code}) — Current: {p.currentStock}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Quantity Purchased
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Unit Purchase Cost (₦)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={unitCostNaira}
                onChange={(e) => setUnitCostNaira(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          {selected && (
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[#0D1015] p-3 text-center">
              <div>
                <p className="text-[11px] text-zinc-500">Previous Stock</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-zinc-200">
                  {selected.currentStock}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-zinc-500">New Balance</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-emerald-400">
                  {selected.currentStock + qtyNum}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-zinc-500">Total Purchase</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-[#FF8C2A]">
                  {formatNaira(totalCostKobo)}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Supplier Name
            </label>
            <input
              type="text"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="e.g. INGCO Hardware Distributors"
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Batch number or delivery reference"
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={updateCurrentCost}
              onChange={(e) => setUpdateCurrentCost(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-[#0D1015] accent-[#FF6B00]"
            />
            <span>
              Update product&apos;s current cost price to this unit purchase cost for future sales
            </span>
          </label>

          <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#ff7f24] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Recording...' : 'Confirm Restock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
