import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { Category, Product, User } from '../types/domain';
import { koboToNaira, nairaToKobo } from '../utils/currency';
import {
  createProductWithOpeningStock,
  updateProductDetails,
} from '../services/businessService';
import { ARTWORK_OPTIONS, ProductArtwork } from './ProductArtwork';

interface ProductFormModalProps {
  actor: User;
  categories: Category[];
  defaultMinStock: number;
  product?: Product | null;
  onClose: () => void;
  onSaved: (product: Product) => void;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Failed to decode image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  actor,
  categories,
  defaultMinStock,
  product,
  onClose,
  onSaved,
}) => {
  const isEditing = !!product;
  const activeCategories = categories.filter((c) => c.active);

  const [name, setName] = useState(product?.name ?? '');
  const [code, setCode] = useState(product?.code ?? '');
  const [categoryId, setCategoryId] = useState(
    product?.categoryId ?? activeCategories[0]?.id ?? '',
  );
  const [costNaira, setCostNaira] = useState(
    product ? String(koboToNaira(product.costPrice)) : '',
  );
  const [openingStock, setOpeningStock] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState(
    product ? String(product.minStockLevel) : String(defaultMinStock),
  );
  const [imageRef, setImageRef] = useState(
    product?.imageRef ?? 'art:impact-drill',
  );
  const [active, setActive] = useState(product?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageRef(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const costPriceKobo = nairaToKobo(costNaira);
      const minStock = parseInt(minStockLevel, 10);

      if (isEditing && product) {
        const saved = await updateProductDetails(actor, product.id, {
          name,
          code,
          categoryId,
          costPriceKobo,
          minStockLevel: Number.isFinite(minStock) ? minStock : 5,
          imageRef,
          active,
        });
        onSaved(saved);
      } else {
        const openQty = parseInt(openingStock || '0', 10);
        const saved = await createProductWithOpeningStock(actor, {
          name,
          code,
          categoryId,
          costPriceKobo,
          openingStock: Number.isFinite(openQty) ? openQty : 0,
          minStockLevel: Number.isFinite(minStock) ? minStock : 5,
          imageRef,
        });
        onSaved(saved);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h2>
            <p className="text-xs text-zinc-400">
              {isEditing
                ? 'Cost price edits will not alter historical sales profit snapshots.'
                : 'Selling price is entered dynamically at the point of sale.'}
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
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Product Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Bosch Impact Drill"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Product Code / SKU
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. GSB-180"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Unit Cost Price (₦)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={costNaira}
                onChange={(e) => setCostNaira(e.target.value)}
                placeholder="e.g. 85000"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            {!isEditing ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Opening Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={openingStock}
                  onChange={(e) => setOpeningStock(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Product Status
                </label>
                <select
                  value={active ? 'active' : 'archived'}
                  onChange={(e) => setActive(e.target.value === 'active')}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Minimum Stock Alert Level
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Preset Artwork
              </label>
              <select
                value={imageRef.startsWith('art:') ? imageRef : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') setImageRef(e.target.value);
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              >
                {ARTWORK_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
                {!imageRef.startsWith('art:') && (
                  <option value="custom">Uploaded Photo</option>
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#0D1015] p-3">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-white">
              <ProductArtwork imageRef={imageRef} alt={name || 'Preview'} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-zinc-300">
                Optional Product Photo (Stored Locally Offline)
              </p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10">
                <Upload className="h-3.5 w-3.5 text-[#FF6B00]" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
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
              className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#ff7f24] disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
