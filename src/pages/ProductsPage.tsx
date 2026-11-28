import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Edit3,
  PackagePlus,
  Plus,
  ScanBarcode,
  Search,
} from 'lucide-react';
import type { BusinessSettings, Category, Product, User } from '../types/domain';
import { formatNaira } from '../utils/currency';
import { ProductArtwork } from '../components/ProductArtwork';
import { ProductFormModal } from '../components/ProductFormModal';
import { RestockModal } from '../components/RestockModal';

interface ProductsPageProps {
  actor: User;
  products: Product[];
  categories: Category[];
  settings: BusinessSettings;
  globalSearch: string;
  onOpenProductDetails: (productId: string) => void;
  onDataChanged: () => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  actor,
  products,
  categories,
  settings,
  globalSearch,
  onOpenProductDetails,
  onDataChanged,
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const showCost = isAdmin || settings.allowCashierCostView;

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [restockProductId, setRestockProductId] = useState<string | null>(null);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => (showArchived ? !p.active : p.active))
      .filter((p) =>
        selectedCategory === 'ALL' ? true : p.categoryId === selectedCategory,
      )
      .filter((p) =>
        lowStockOnly ? p.currentStock <= p.minStockLevel : true,
      )
      .filter((p) => {
        if (!effectiveSearch) return true;
        return (
          p.name.toLowerCase().includes(effectiveSearch) ||
          p.code.toLowerCase().includes(effectiveSearch)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, showArchived, selectedCategory, lowStockOnly, effectiveSearch]);

  const activeCategoryName =
    selectedCategory === 'ALL'
      ? 'All Items'
      : categories.find((c) => c.id === selectedCategory)?.name ?? 'Catalog';

  const getStockTone = (p: Product) => {
    if (p.currentStock === 0) return 'red';
    if (p.currentStock <= p.minStockLevel) return 'amber';
    return 'green';
  };

  return (
    <div className="space-y-5">
      {/* Header Row matching Sales Page aesthetic */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            Products <span className="mx-1 text-zinc-600">/</span>{' '}
            <span className="text-zinc-200">{activeCategoryName}</span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
            Products
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              lowStockOnly
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#161920] text-zinc-300 hover:border-white/20'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Low Stock Only
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  showArchived
                    ? 'border-[#FF6B00]/50 bg-[#FF6B00]/15 text-[#FF8C2A]'
                    : 'border-white/10 bg-[#161920] text-zinc-300 hover:border-white/20'
                }`}
              >
                <Archive className="h-3.5 w-3.5" />
                {showArchived ? 'Viewing Archived' : 'Archived'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setShowFormModal(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white shadow-[0_4px_18px_rgba(255,107,0,0.28)] transition hover:bg-[#ff7f24] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </>
          )}
        </div>
      </div>

      {/* Full-Width Search Input matching Sales Screenshot */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Name, SKU, or Barcode..."
          className="w-full rounded-xl border border-white/10 bg-[#161920]/90 py-3 pl-11 pr-12 text-sm text-white placeholder-zinc-500 backdrop-blur-md transition focus:border-[#FF6B00] focus:outline-none"
        />
        <ScanBarcode className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FF6B00]/75" />
      </div>

      {/* Category Filter Tabs matching Sales Screenshot */}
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

      {/* 3-Column Product Card Grid matching Sales Page Image */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#14171D]/80 p-12 text-center">
          <p className="text-sm font-medium text-zinc-300">
            No products match your current filter.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Try clearing the search query or switching category tabs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProducts.map((product) => {
            const tone = getStockTone(product);
            const barColor =
              tone === 'red'
                ? 'bg-red-500'
                : tone === 'amber'
                ? 'bg-amber-400'
                : 'bg-emerald-500';

            return (
              <div
                key={product.id}
                className="group flex flex-col rounded-2xl border border-white/10 bg-[#15181F]/90 p-3.5 transition hover:border-[#FF6B00]/45"
              >
                {/* White Top Showcase Frame matching Sales Screenshot */}
                <button
                  type="button"
                  onClick={() => onOpenProductDetails(product.id)}
                  className="relative h-40 w-full overflow-hidden rounded-xl bg-white cursor-pointer"
                >
                  <ProductArtwork imageRef={product.imageRef} alt={product.name} />
                  {product.currentStock <= product.minStockLevel && (
                    <span className="absolute right-2.5 top-2.5 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">
                      {product.currentStock === 0 ? 'Out of Stock' : 'Low Stock'}
                    </span>
                  )}
                </button>

                {/* Product Metadata matching exact card hierarchy */}
                <div className="mt-3 flex-1 space-y-1.5 px-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2
                      onClick={() => onOpenProductDetails(product.id)}
                      className="cursor-pointer truncate font-display text-base font-bold text-white hover:text-[#FF8C2A]"
                    >
                      {product.name}
                    </h2>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Edit product"
                          onClick={() => {
                            setEditingProduct(product);
                            setShowFormModal(true);
                          }}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Restock product"
                          onClick={() => setRestockProductId(product.id)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#FF6B00]/20 hover:text-[#FF8C2A] cursor-pointer"
                        >
                          <PackagePlus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* SKU + signal bars */}
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="font-mono">SKU: {product.code}</span>
                    <div className="flex items-end gap-0.5" aria-hidden="true">
                      <span className={`h-1.5 w-1 rounded-sm ${barColor}`} />
                      <span
                        className={`h-2.5 w-1 rounded-sm ${
                          tone === 'red' ? 'bg-zinc-700' : barColor
                        }`}
                      />
                      <span
                        className={`h-3.5 w-1 rounded-sm ${
                          tone === 'green' ? barColor : 'bg-zinc-700'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Cost Price + status gauge */}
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
                        <>
                          Min Alert:{' '}
                          <span className="font-mono font-semibold tabular-nums text-white">
                            {product.minStockLevel}
                          </span>
                        </>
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

                  {/* Stock + Min Threshold */}
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>
                      Stock:{' '}
                      <span className="font-mono font-semibold tabular-nums text-zinc-100">
                        {product.currentStock}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 font-mono tabular-nums">
                      <span
                        className={
                          tone === 'green' ? 'text-zinc-400' : 'font-semibold text-[#FF8C2A]'
                        }
                      >
                        Min {product.minStockLevel}
                      </span>
                      <span
                        className={`h-2 w-3 rounded-sm ${
                          tone === 'green' ? 'bg-[#FF6B00]/65' : 'bg-[#FF6B00]'
                        }`}
                      />
                    </span>
                  </div>
                </div>

                {/* Primary Orange CTA matching Sales card button */}
                <button
                  type="button"
                  onClick={() => onOpenProductDetails(product.id)}
                  className="mt-3.5 w-full rounded-xl bg-[#FF6B00] py-2.5 text-xs font-bold text-white transition hover:bg-[#ff7f24] cursor-pointer"
                >
                  View Product Details
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showFormModal && (
        <ProductFormModal
          actor={actor}
          categories={categories}
          defaultMinStock={settings.defaultMinStock}
          product={editingProduct}
          onClose={() => {
            setShowFormModal(false);
            setEditingProduct(null);
          }}
          onSaved={() => {
            setShowFormModal(false);
            setEditingProduct(null);
            onDataChanged();
          }}
        />
      )}

      {restockProductId && (
        <RestockModal
          actor={actor}
          products={products}
          initialProductId={restockProductId}
          onClose={() => setRestockProductId(null)}
          onSuccess={() => {
            setRestockProductId(null);
            onDataChanged();
          }}
        />
      )}
    </div>
  );
};
