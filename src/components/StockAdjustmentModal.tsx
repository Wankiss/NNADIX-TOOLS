import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { Product, User } from '../types/domain';
import { recordStockAdjustment } from '../services/businessService';

interface StockAdjustmentModalProps {
  actor: User;
  product: Product;
  onClose: () => void;
  onSuccess: () => void;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  actor,
  product,
  onClose,
  onSuccess,
}) => {
  const [direction, setDirection] = useState<'IN' | 'OUT'>('IN');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await recordStockAdjustment(actor, {
        productId: product.id,
        direction,
        quantity: parseInt(quantity || '0', 10),
        reason,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Authorized Stock Adjustment</h2>
            <p className="text-xs text-zinc-400">
              {product.name} ({product.code}) · Current Stock: {product.currentStock}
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

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0D1015] p-1">
            <button
              type="button"
              onClick={() => setDirection('IN')}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                direction === 'IN'
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Positive (+ Add)
            </button>
            <button
              type="button"
              onClick={() => setDirection('OUT')}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                direction === 'OUT'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Negative (- Deduct)
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Adjustment Quantity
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
              Mandatory Audit Reason
            </label>
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Physical stock count correction or damaged unit write-off"
              className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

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
              className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-semibold text-white hover:bg-[#ff7f24] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
