import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Image as ImageIcon,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type { BusinessSettings, Payment, Sale, SaleItem } from '../types/domain';
import { formatNaira } from '../utils/currency';
import {
  downloadInvoiceImage,
  downloadInvoicePdf,
  shareInvoiceWhatsApp,
} from '../utils/exporters';
import { BrandMark } from './BrandMark';

interface InvoiceModalProps {
  sale: Sale;
  items: SaleItem[];
  payments: Payment[];
  settings: BusinessSettings;
  onClose: () => void;
  onRecordPayment?: (sale: Sale) => void;
}

function formatInvoicePaperDate(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

interface InvoicePaperProps {
  sale: Sale;
  items: SaleItem[];
  settings: BusinessSettings;
  cleanFooter: string;
  paperDate: string;
  stampDate: string;
  stampStatus: string;
  balance: number;
  fillerRows: number;
  idPrefix: string;
  isPrintView?: boolean;
}

const InvoicePaperSheet: React.FC<InvoicePaperProps> = ({
  sale,
  items,
  settings,
  cleanFooter,
  paperDate,
  stampDate,
  stampStatus,
  balance,
  fillerRows,
  idPrefix,
  isPrintView = false,
}) => {
  const topArcId = `${idPrefix}-stampTopArc`;
  const bottomArcId = `${idPrefix}-stampBottomArc`;

  return (
    <div
      className={
        isPrintView
          ? 'mx-auto w-full max-w-[660px] bg-[#F5F3EE] px-10 py-10 text-zinc-900'
          : 'mx-auto w-full max-w-[560px] rounded-[2px] bg-[#F5F3EE] px-7 py-8 text-zinc-900 shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:px-10 sm:py-10'
      }
    >
      {/* Top Logo + Tagline & SALES INVOICE Heading */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <BrandMark
            size="md"
            theme="light"
            logoDataUrl={settings.invoiceLogoDataUrl}
            showWordmark={settings.invoiceLogoShowWordmark}
            businessName={settings.businessName}
          />
          <p className="mt-1.5 text-[11px] font-medium text-zinc-700">
            {settings.tagline || 'Quality Tools. Reliable Results.'}
          </p>
        </div>
        <h3 className="font-display text-lg font-extrabold tracking-wide text-zinc-900 sm:text-xl">
          SALES INVOICE
        </h3>
      </div>

      {/* Business Info (Left) & Invoice Meta (Right) */}
      <div className="mt-6 grid grid-cols-1 gap-4 text-[11.5px] leading-relaxed text-zinc-800 sm:grid-cols-2">
        <div>
          <p className="font-bold uppercase tracking-wide text-zinc-900">
            {settings.businessName || 'NNADIX TOOLS'}
          </p>
          {settings.address && (
            <p className="max-w-[220px] text-zinc-700">{settings.address}</p>
          )}
          {settings.phone && (
            <p className="text-zinc-800">
              <span className="font-bold">Phone:</span> {settings.phone}
            </p>
          )}
          {settings.email && (
            <p className="text-zinc-800">
              <span className="font-bold">Email:</span> {settings.email}
            </p>
          )}
        </div>

        <div className="space-y-0.5 sm:text-right">
          <p>
            <span className="font-bold text-zinc-900">Invoice No:</span>{' '}
            <span className="font-mono text-zinc-800">{sale.invoiceNumber}</span>
          </p>
          <p>
            <span className="font-bold text-zinc-900">Date:</span>{' '}
            <span className="text-zinc-800">{paperDate}</span>
          </p>
          <p>
            <span className="font-bold text-zinc-900">Customer:</span>{' '}
            <span className="text-zinc-800">{sale.customerName}</span>
          </p>
          {sale.customerPhone && (
            <p className="text-zinc-700">{sale.customerPhone}</p>
          )}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="mt-6">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-y-[1.5px] border-zinc-800 text-zinc-900">
              <th className="py-2 pr-2 font-bold">Item</th>
              <th className="py-2 px-2 text-center font-bold">Qty</th>
              <th className="py-2 px-2 text-right font-bold">Unit Price</th>
              <th className="py-2 pl-2 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-300">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-2 font-medium text-zinc-900">
                  {item.productName}
                </td>
                <td className="py-2.5 px-2 text-center font-mono tabular-nums text-zinc-800">
                  {item.quantity}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-800">
                  {formatNaira(item.unitSellingPrice)}
                </td>
                <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-zinc-900">
                  {formatNaira(item.lineTotal)}
                </td>
              </tr>
            ))}
            {Array.from({ length: fillerRows }).map((_, idx) => (
              <tr key={`empty-${idx}`}>
                <td className="py-3.5">&nbsp;</td>
                <td className="py-3.5" />
                <td className="py-3.5" />
                <td className="py-3.5" />
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-zinc-400" />
      </div>

      {/* Subtotal, Total & Part-Payment Breakdown */}
      <div className="mt-3 flex justify-end">
        <div className="w-56 space-y-1.5 text-xs">
          <div className="flex justify-between text-zinc-700">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">
              {formatNaira(sale.totalAmount)}
            </span>
          </div>
          <div className="flex justify-between text-sm font-extrabold text-zinc-950">
            <span>Total</span>
            <span className="font-mono tabular-nums">
              {formatNaira(sale.totalAmount)}
            </span>
          </div>
          {balance > 0 && (
            <>
              <div className="flex justify-between border-t border-zinc-300 pt-1 text-emerald-700">
                <span>Amount Paid</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatNaira(sale.amountPaid)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-red-700">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">
                  {formatNaira(balance)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer Note + Circular Stamp & Signature */}
      <div className="mt-10 flex items-end justify-between gap-4">
        <div className="max-w-[230px]">
          <p className="font-serif text-xs italic text-zinc-800">
            Thank you for your patronage.
          </p>
          {cleanFooter && (
            <p className="mt-2 text-[9.5px] leading-snug text-zinc-500">
              {cleanFooter}
            </p>
          )}
        </div>

        <div className="relative flex flex-col items-center pt-4">
          {(() => {
            const isPaid = sale.paymentStatus === 'PAID';
            const customStamp = isPaid
              ? settings.paidStampDataUrl?.trim()
              : settings.partialStampDataUrl?.trim();
            const stampColor = isPaid ? '#15803D' : '#D96B27';

            if (customStamp) {
              return (
                <img
                  src={customStamp}
                  alt={isPaid ? 'Paid Stamp' : 'Partial Payment Stamp'}
                  className="-mb-4 h-24 w-24 object-contain opacity-95"
                />
              );
            }

            return (
              <svg
                viewBox="0 0 120 120"
                className="-mb-5 h-24 w-24 -rotate-12 opacity-90"
                aria-hidden="true"
              >
                <defs>
                  <path id={topArcId} d="M 20,60 A 40,40 0 1,1 100,60" />
                  <path id={bottomArcId} d="M 22,64 A 38,38 0 0,0 98,64" />
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke={stampColor}
                  strokeWidth="2.2"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke={stampColor}
                  strokeWidth="1"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="31"
                  fill="none"
                  stroke={stampColor}
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <text
                  fill={stampColor}
                  fontSize="8.2"
                  fontWeight="700"
                  letterSpacing="1.1"
                >
                  <textPath
                    href={`#${topArcId}`}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    {(settings.businessName || 'NNADIX TOOLS').slice(0, 18)}
                  </textPath>
                </text>
                <text
                  x="60"
                  y="62"
                  textAnchor="middle"
                  fill={stampColor}
                  fontSize="8"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {stampDate}
                </text>
                <text
                  fill={stampColor}
                  fontSize="8"
                  fontWeight="700"
                  letterSpacing="1.6"
                >
                  <textPath
                    href={`#${bottomArcId}`}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    {stampStatus}
                  </textPath>
                </text>
              </svg>
            );
          })()}

          {settings.signatureDataUrl?.trim() ? (
            <img
              src={settings.signatureDataUrl}
              alt="Authorized Signature"
              className="relative z-10 h-10 max-w-[144px] object-contain"
            />
          ) : (
            <svg
              viewBox="0 0 150 38"
              className="relative z-10 h-8 w-36"
              aria-hidden="true"
            >
              <path
                d="M14 27 C24 8, 32 30, 44 21 C54 14, 58 29, 72 20 C84 12, 92 26, 108 18 C118 13, 128 22, 138 16"
                fill="none"
                stroke="#1F2937"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <div className="w-36 border-t border-zinc-700 pt-1 text-center text-[10.5px] font-medium text-zinc-800">
            Authorized Signature
          </div>
        </div>
      </div>
    </div>
  );
};

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  sale,
  items,
  payments,
  settings,
  onClose,
  onRecordPayment,
}) => {
  const [shareNote, setShareNote] = useState<string | null>(null);

  const balance = Math.max(0, sale.totalAmount - sale.amountPaid);
  const paperDate = formatInvoicePaperDate(sale.createdAt);
  const stampDate = paperDate.toUpperCase();
  const stampStatus =
    sale.paymentStatus === 'PAID'
      ? 'PAID'
      : sale.paymentStatus === 'PARTIALLY_PAID'
      ? 'PART PAID'
      : 'ISSUED';

  const cleanFooter = (settings.invoiceFooter || '')
    .replace(/Goods sold in good condition are not returnable\.?/gi, '')
    .trim();

  // Keep classic paper look with minimum 4 line slots matching reference invoice
  const fillerRows = Math.max(0, 4 - items.length);

  const handlePrint = () => {
    let printStarted = false;
    const markStarted = () => {
      printStarted = true;
    };
    window.addEventListener('beforeprint', markStarted, { once: true });

    try {
      window.print();
    } catch {
      // Fallback handled below if print() throws or is blocked by iframe sandbox
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', markStarted);
      if (!printStarted) {
        downloadInvoicePdf(sale, items, payments, settings);
        setShareNote(
          'Your browser preview frame blocked the system print dialog, so the printable PDF was downloaded instead. Open in a standalone tab or install the app to print directly.',
        );
      }
    }, 450);
  };

  const handleShare = async () => {
    const mode = await shareInvoiceWhatsApp(sale, items, payments, settings);
    setShareNote(
      mode === 'native-file'
        ? 'Shared via system share sheet with PDF.'
        : 'Opened WhatsApp with prepared invoice summary.',
    );
    setTimeout(() => setShareNote(null), 4000);
  };

  return (
    <>
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm">
        <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101216] shadow-2xl">
          {/* Top Preview Header matching reference Sales / Invoice Preview */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#14171D] px-6 py-4">
            <div>
              <p className="text-xs text-zinc-400">
                Sales <span className="mx-1 text-zinc-600">/</span> Invoice Preview{' '}
                <span className="mx-1 text-zinc-600">/</span>{' '}
                <span className="font-mono text-zinc-200">
                  #{sale.invoiceNumber}
                </span>
              </p>
              <h2 className="mt-0.5 font-display text-xl font-bold text-white sm:text-2xl">
                Invoice {sale.invoiceNumber}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {balance > 0 && onRecordPayment && (
                <button
                  type="button"
                  onClick={() => onRecordPayment(sale)}
                  className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Record Payment
                </button>
              )}
              <button
                type="button"
                onClick={() => downloadInvoicePdf(sale, items, payments, settings)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => downloadInvoiceImage(sale, items, settings)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white shadow-[0_4px_16px_rgba(255,107,0,0.3)] hover:bg-[#ff7f24] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close invoice preview"
                className="rounded-xl p-2 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {shareNote && (
            <div className="border-b border-amber-500/25 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-200">
              {shareNote}
            </div>
          )}

          {/* Dark Stage Cradling Warm Ivory Paper Invoice Sheet */}
          <div className="overflow-y-auto bg-[#1B1E24] p-5 sm:p-10">
            <InvoicePaperSheet
              sale={sale}
              items={items}
              settings={settings}
              cleanFooter={cleanFooter}
              paperDate={paperDate}
              stampDate={stampDate}
              stampStatus={stampStatus}
              balance={balance}
              fillerRows={fillerRows}
              idPrefix="screen"
            />
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div id="invoice-print-portal" className="hidden print:block">
            <InvoicePaperSheet
              sale={sale}
              items={items}
              settings={settings}
              cleanFooter={cleanFooter}
              paperDate={paperDate}
              stampDate={stampDate}
              stampStatus={stampStatus}
              balance={balance}
              fillerRows={fillerRows}
              idPrefix="print"
              isPrintView
            />
          </div>,
          document.body,
        )}
    </>
  );
};
