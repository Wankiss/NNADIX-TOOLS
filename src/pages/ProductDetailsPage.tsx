import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
} from 'lucide-react';
import type {
  BusinessSettings,
  Category,
  InventoryMovement,
  Product,
  SaleItem,
  User,
} from '../types/domain';
import { formatNaira } from '../utils/currency';
import { formatDisplayDateTime } from '../utils/date';
import { ProductArtwork } from '../components/ProductArtwork';
import { ProductFormModal } from '../components/ProductFormModal';
import { RestockModal } from '../components/RestockModal';
import { StockAdjustmentModal } from '../components/StockAdjustmentModal';

interface ProductDetailsPageProps {
  actor: User;
  product: Product;
  allProducts: Product[];
  categories: Category[];
  movements: InventoryMovement[];
  saleItems: SaleItem[];
  settings: BusinessSettings;
  onBackToProducts: () => void;
  onViewSalesForProduct: (productCode: string) => void;
  onDataChanged: () => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  actor,
  product,
  allProducts,
  categories,
  movements,
  saleItems,
  settings,
  onBackToProducts,
  onViewSalesForProduct,
  onDataChanged,
}) => {
  const isAdmin = actor.role === 'ADMIN';
  const showCost = isAdmin || settings.allowCashierCostView;
  const categoryName =
    categories.find((c) => c.id === product.categoryId)?.name ?? 'Tools';

  const [showEditModal, setShowEditModal] = useState(false);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [page, setPage] = useState(0);
  const [showAllMovements, setShowAllMovements] = useState(false);

  const productMovements = useMemo(
    () =>
      movements
        .filter((m) => m.productId === product.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    [movements, product.id],
  );

  const totalRestocked = useMemo(
    () =>
      productMovements
        .filter((m) => m.type === 'RESTOCK' || m.type === 'OPENING')
        .reduce((sum, m) => sum + m.quantityDelta, 0),
    [productMovements],
  );

  const productSaleLines = useMemo(
    () => saleItems.filter((i) => i.productId === product.id),
    [saleItems, product.id],
  );

  const totalSold = useMemo(
    () => productSaleLines.reduce((sum, i) => sum + i.quantity, 0),
    [productSaleLines],
  );

  const totalProfitGenerated = useMemo(
    () => productSaleLines.reduce((sum, i) => sum + i.lineGrossProfit, 0),
    [productSaleLines],
  );

  const pageSize = showAllMovements ? 100 : 5;
  const totalPages = Math.max(1, Math.ceil(productMovements.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleMovements = productMovements.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );

  const movementLabel = (type: InventoryMovement['type']) => {
    switch (type) {
      case 'OPENING':
        return { text: 'Opening Stock', cls: 'text-zinc-300' };
      case 'RESTOCK':
        return { text: 'Restock', cls: 'text-[#FF8C2A]' };
      case 'SALE':
        return { text: 'Sale', cls: 'text-red-400' };
      case 'ADJUSTMENT_IN':
        return { text: 'Adjustment (+)', cls: 'text-emerald-400' };
      case 'ADJUSTMENT_OUT':
        return { text: 'Adjustment (-)', cls: 'text-amber-400' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Heading matching Product Details reference */}
      <div>
        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
          <button
            type="button"
            onClick={onBackToProducts}
            className="hover:text-white cursor-pointer"
          >
            Products
          </button>
          <span className="text-zinc-600">&gt;</span>
          <span>{categoryName}</span>
          <span className="text-zinc-600">&gt;</span>
          <span className="text-zinc-200">{product.name}</span>
        </div>

        <h1 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-tight text-white">
          {product.name}
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Product Code:{' '}
          <span className="font-mono text-zinc-200">{product.code}</span>
          <span className="mx-2 text-zinc-600">|</span>
          Category: <span className="text-zinc-200">{categoryName}</span>
          {!product.active && (
            <>
              <span className="mx-2 text-zinc-600">|</span>
              <span className="font-semibold text-amber-400">Archived</span>
            </>
          )}
        </p>
      </div>

      {/* Hero Split: Left Studio Preview + Right 2x3 KPI Cards & Actions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#1C2028] to-[#101318] p-6 lg:col-span-5">
          <div className="h-56 w-full rounded-xl bg-white/95 p-3 shadow-inner">
            <ProductArtwork
              imageRef={product.imageRef}
              alt={product.name}
              variant="detail"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          {/* 2x3 Glassmorphic Stat Cards */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">
                {showCost ? 'Cost Price' : 'Product Status'}
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {showCost
                  ? formatNaira(product.costPrice)
                  : product.active
                  ? 'Active'
                  : 'Archived'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">Current Stock</p>
              <p
                className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                  product.currentStock <= product.minStockLevel
                    ? 'text-amber-400'
                    : 'text-white'
                }`}
              >
                {product.currentStock}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">Minimum Stock</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {product.minStockLevel}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">Total Restocked</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {totalRestocked}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">Total Sold</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
                {totalSold}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#181C24]/85 p-4 backdrop-blur-md">
              <p className="text-xs text-zinc-400">
                {isAdmin ? 'Gross Profit' : 'Category'}
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                {isAdmin ? formatNaira(totalProfitGenerated) : categoryName}
              </p>
            </div>
          </div>

          {/* Action Row matching reference buttons */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="rounded-xl border border-white/12 bg-[#1D212A] py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white cursor-pointer"
              >
                Edit Product
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowRestockModal(true)}
                className="rounded-xl bg-[#FF6B00] py-2.5 text-xs font-bold text-white shadow-[0_4px_16px_rgba(255,107,0,0.28)] transition hover:bg-[#ff7f24] cursor-pointer"
              >
                Restock
              </button>
            )}
            <button
              type="button"
              onClick={() => onViewSalesForProduct(product.code)}
              className="rounded-xl border border-white/12 bg-[#1D212A] py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white cursor-pointer"
            >
              View Sales
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdjustModal(true)}
                className="rounded-xl border border-white/12 bg-[#1D212A] py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white cursor-pointer"
              >
                Adjust Stock
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Stock Movement History Table */}
      <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="h-4 w-4 text-[#FF6B00]" />
            <h2 className="font-display text-base font-bold text-white">
              Stock Movement History
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAllMovements((v) => !v);
                setPage(0);
              }}
              className="text-xs font-semibold text-[#FF8C2A] hover:underline cursor-pointer"
            >
              {showAllMovements ? 'Show paginated' : 'View all'}
            </button>
            <button
              type="button"
              disabled={safePage <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-lg border border-white/10 bg-[#1B1F27] p-1.5 text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="rounded-lg border border-white/10 bg-[#1B1F27] p-1.5 text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 px-3 font-medium">Movement</th>
                <th className="py-2.5 px-3 font-medium">Reference</th>
                <th className="py-2.5 px-3 font-medium">Quantity</th>
                <th className="py-2.5 px-3 font-medium">Balance</th>
                <th className="py-2.5 pl-3 font-medium">Performed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleMovements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-zinc-500">
                    No inventory movements recorded yet.
                  </td>
                </tr>
              ) : (
                visibleMovements.map((m) => {
                  const badge = movementLabel(m.type);
                  return (
                    <tr key={m.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-300">
                        {formatDisplayDateTime(m.createdAt)}
                      </td>
                      <td className={`py-3 px-3 font-medium ${badge.cls}`}>
                        {badge.text}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-zinc-400">
                        {m.reference}
                      </td>
                      <td
                        className={`py-3 px-3 font-mono font-semibold tabular-nums ${
                          m.quantityDelta >= 0 ? 'text-[#FF8C2A]' : 'text-red-400'
                        }`}
                      >
                        {m.quantityDelta >= 0
                          ? `+${m.quantityDelta}`
                          : m.quantityDelta}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-zinc-200">
                        {m.newStock}
                      </td>
                      <td className="py-3 pl-3 text-zinc-300">{m.userName}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showEditModal && (
        <ProductFormModal
          actor={actor}
          categories={categories}
          defaultMinStock={settings.defaultMinStock}
          product={product}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setShowEditModal(false);
            onDataChanged();
          }}
        />
      )}

      {showRestockModal && (
        <RestockModal
          actor={actor}
          products={allProducts}
          initialProductId={product.id}
          onClose={() => setShowRestockModal(false)}
          onSuccess={() => {
            setShowRestockModal(false);
            onDataChanged();
          }}
        />
      )}

      {showAdjustModal && (
        <StockAdjustmentModal
          actor={actor}
          product={product}
          onClose={() => setShowAdjustModal(false)}
          onSuccess={() => {
            setShowAdjustModal(false);
            onDataChanged();
          }}
        />
      )}
    </div>
  );
};
