import React, { useEffect, useState } from 'react';
import {
  Download,
  History,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AuditLog,
  BusinessSettings,
  Category,
  User,
} from '../types/domain';
import { formatFullDate } from '../utils/date';
import {
  exportDatabaseBackup,
  restoreDatabaseBackup,
  saveCategory,
  updateBusinessSettings,
} from '../services/businessService';
import { BrandMark } from '../components/BrandMark';
import { PWAInstallButton } from '../components/PWAControls';

async function processLogoImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 512;
        const w = img.naturalWidth || img.width || 512;
        const h = img.naturalHeight || img.height || 512;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Could not decode logo image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read logo file.'));
    reader.readAsDataURL(file);
  });
}

interface SettingsPageProps {
  actor: User;
  settings: BusinessSettings;
  categories: Category[];
  auditLogs: AuditLog[];
  onDataChanged: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  actor,
  settings,
  categories,
  auditLogs,
  onDataChanged,
}) => {
  const [form, setForm] = useState({
    businessName: settings.businessName,
    tagline: settings.tagline,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    email: settings.email,
    address: settings.address,
    invoicePrefix: settings.invoicePrefix,
    invoiceFooter: settings.invoiceFooter,
    businessStampText: settings.businessStampText,
    defaultMinStock: settings.defaultMinStock,
    allowCashierCostView: settings.allowCashierCostView,
    defaultPaymentTermsDays: settings.defaultPaymentTermsDays,
    logoDataUrl: settings.logoDataUrl ?? '',
    logoShowWordmark: settings.logoShowWordmark ?? false,
    invoiceLogoDataUrl: settings.invoiceLogoDataUrl ?? '',
    invoiceLogoShowWordmark: settings.invoiceLogoShowWordmark ?? false,
    signatureDataUrl: settings.signatureDataUrl ?? '',
    partialStampDataUrl: settings.partialStampDataUrl ?? '',
    paidStampDataUrl: settings.paidStampDataUrl ?? '',
  });

  useEffect(() => {
    setForm({
      businessName: settings.businessName,
      tagline: settings.tagline,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      email: settings.email,
      address: settings.address,
      invoicePrefix: settings.invoicePrefix,
      invoiceFooter: settings.invoiceFooter,
      businessStampText: settings.businessStampText,
      defaultMinStock: settings.defaultMinStock,
      allowCashierCostView: settings.allowCashierCostView,
      defaultPaymentTermsDays: settings.defaultPaymentTermsDays,
      logoDataUrl: settings.logoDataUrl ?? '',
      logoShowWordmark: settings.logoShowWordmark ?? false,
      invoiceLogoDataUrl: settings.invoiceLogoDataUrl ?? '',
      invoiceLogoShowWordmark: settings.invoiceLogoShowWordmark ?? false,
      signatureDataUrl: settings.signatureDataUrl ?? '',
      partialStampDataUrl: settings.partialStampDataUrl ?? '',
      paidStampDataUrl: settings.paidStampDataUrl ?? '',
    });
  }, [settings]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'BUSINESS' | 'CATEGORIES' | 'BACKUP' | 'AUDIT'>(
    'BUSINESS',
  );

  const persistSettingsPatch = async (
    patch: Partial<{
      logoDataUrl: string;
      logoShowWordmark: boolean;
      invoiceLogoDataUrl: string;
      invoiceLogoShowWordmark: boolean;
      signatureDataUrl: string;
      partialStampDataUrl: string;
      paidStampDataUrl: string;
    }>,
    message: string,
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const nextForm = { ...form, ...patch };
    try {
      await updateBusinessSettings(actor, nextForm);
      setForm(nextForm);
      setStatusMsg(message);
      onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDarkLogoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngDataUrl = await processLogoImage(file);
      await persistSettingsPatch(
        { logoDataUrl: pngDataUrl, logoShowWordmark: false },
        'Sidebar & Login logo (dark theme) updated immediately.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleInvoiceLogoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngDataUrl = await processLogoImage(file);
      await persistSettingsPatch(
        { invoiceLogoDataUrl: pngDataUrl, invoiceLogoShowWordmark: false },
        'Sales Invoice logo (light paper, print, PDF & PNG) updated immediately.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAssetImageChange = async (
    field: 'signatureDataUrl' | 'partialStampDataUrl' | 'paidStampDataUrl',
    successMessage: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngDataUrl = await processLogoImage(file);
      await persistSettingsPatch({ [field]: pngDataUrl }, successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await updateBusinessSettings(actor, form);
      setStatusMsg('Business & invoice settings saved locally.');
      onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await saveCategory(actor, newCatName, newCatDesc);
      setNewCatName('');
      setNewCatDesc('');
      onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Category error.');
    }
  };

  const handleExportBackup = async () => {
    setErrorMsg(null);
    try {
      const payload = await exportDatabaseBackup(actor);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nnadix-tools-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Validated local database backup exported.');
      onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup export failed.');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      await restoreDatabaseBackup(actor, text);
      setStatusMsg('Backup validated and restored successfully.');
      onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            Business Configuration, Categories, Backups & Audit Trail
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Settings
          </h1>
        </div>
        <PWAInstallButton variant="card" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['BUSINESS', 'Business & Invoices'],
            ['CATEGORIES', 'Product Categories'],
            ['BACKUP', 'Backup & Restore'],
            ['AUDIT', 'Audit History'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === key
                ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-white'
                : 'border-white/10 bg-[#14171D] text-zinc-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {tab === 'BUSINESS' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-6 space-y-6"
        >
          {/* Dual Brand Logos: Dark App UI vs Light Invoice Paper */}
          <div className="rounded-2xl border border-white/10 bg-[#0D1015] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Company Logos (Dark App vs. Light Invoice)
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Upload separate transparent PNG or SVG logos for dark screens
                (Sidebar &amp; Login) and light paper (Sales Invoice, Print,
                PDF &amp; PNG). Changes apply immediately.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Sidebar & Login Logo (Dark Surface) */}
              <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Sidebar &amp; Login Logo
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      For dark backgrounds
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FF6B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#ff7f24]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>
                        {form.logoDataUrl ? 'Change' : 'Upload Dark Logo'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                        onChange={(e) => void handleDarkLogoChange(e)}
                        className="hidden"
                      />
                    </label>
                    {form.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistSettingsPatch(
                            { logoDataUrl: '', logoShowWordmark: false },
                            'Restored default Sidebar & Login logo.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Reset Sidebar & Login logo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex min-h-[76px] items-center rounded-xl border border-white/10 bg-[#0E1015] px-4 py-3">
                  <BrandMark
                    size="md"
                    theme="dark"
                    logoDataUrl={form.logoDataUrl}
                    showWordmark={form.logoShowWordmark}
                    businessName={form.businessName}
                  />
                </div>

                {form.logoDataUrl && (
                  <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.logoShowWordmark}
                      onChange={(e) =>
                        void persistSettingsPatch(
                          { logoShowWordmark: e.target.checked },
                          'Sidebar & Login wordmark display updated.',
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-white/20 bg-[#0D1015] accent-[#FF6B00]"
                    />
                    <span>Show business text next to Sidebar &amp; Login logo</span>
                  </label>
                )}
              </div>

              {/* Sales Invoice Logo (Light Paper) */}
              <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Sales Invoice Logo
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      For light ivory invoice, print, PDF &amp; PNG
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FF6B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#ff7f24]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>
                        {form.invoiceLogoDataUrl
                          ? 'Change'
                          : 'Upload Invoice Logo'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                        onChange={(e) => void handleInvoiceLogoChange(e)}
                        className="hidden"
                      />
                    </label>
                    {form.invoiceLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistSettingsPatch(
                            {
                              invoiceLogoDataUrl: '',
                              invoiceLogoShowWordmark: false,
                            },
                            'Restored default Sales Invoice logo.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Reset Sales Invoice logo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex min-h-[76px] items-center rounded-xl border border-zinc-300 bg-[#F5F3EE] px-4 py-3">
                  <BrandMark
                    size="md"
                    theme="light"
                    logoDataUrl={form.invoiceLogoDataUrl}
                    showWordmark={form.invoiceLogoShowWordmark}
                    businessName={form.businessName}
                  />
                </div>

                {form.invoiceLogoDataUrl && (
                  <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.invoiceLogoShowWordmark}
                      onChange={(e) =>
                        void persistSettingsPatch(
                          { invoiceLogoShowWordmark: e.target.checked },
                          'Invoice wordmark display updated.',
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-white/20 bg-[#0D1015] accent-[#FF6B00]"
                    />
                    <span>Show business text next to Invoice logo</span>
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Signature & Payment Stamps */}
          <div className="rounded-2xl border border-white/10 bg-[#0D1015] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Authorized Signature &amp; Payment Stamps
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Upload one transparent signature image and two stamps: an orange
                stamp for partial/unpaid invoices and a green stamp for fully
                paid invoices.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Single Authorized Signature */}
              <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Authorized Signature
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Used on all invoices
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FF6B00] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#ff7f24]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{form.signatureDataUrl ? 'Change' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                        onChange={(e) =>
                          void handleAssetImageChange(
                            'signatureDataUrl',
                            'Authorized signature updated across all invoices.',
                            e,
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {form.signatureDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistSettingsPatch(
                            { signatureDataUrl: '' },
                            'Restored default signature stroke.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Reset signature"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex min-h-[96px] flex-col items-center justify-end rounded-xl border border-zinc-300 bg-[#F5F3EE] px-4 py-3">
                  {form.signatureDataUrl ? (
                    <img
                      src={form.signatureDataUrl}
                      alt="Authorized Signature"
                      className="h-11 max-w-[150px] object-contain"
                    />
                  ) : (
                    <svg
                      viewBox="0 0 150 38"
                      className="h-9 w-36"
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
                  <div className="mt-1 w-36 border-t border-zinc-700 pt-1 text-center text-[10px] font-medium text-zinc-800">
                    Authorized Signature
                  </div>
                </div>
              </div>

              {/* Partial / Unpaid Stamp (Orange) */}
              <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#FF8C2A]">
                      Partial Payment Stamp
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Orange · Partial / Unpaid
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FF6B00] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#ff7f24]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>
                        {form.partialStampDataUrl ? 'Change' : 'Upload'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                        onChange={(e) =>
                          void handleAssetImageChange(
                            'partialStampDataUrl',
                            'Partial payment stamp (orange) updated.',
                            e,
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {form.partialStampDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistSettingsPatch(
                            { partialStampDataUrl: '' },
                            'Restored default orange partial-payment stamp.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Reset partial payment stamp"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex min-h-[96px] items-center justify-center rounded-xl border border-zinc-300 bg-[#F5F3EE] px-4 py-2">
                  {form.partialStampDataUrl ? (
                    <img
                      src={form.partialStampDataUrl}
                      alt="Partial Payment Stamp"
                      className="h-20 w-20 object-contain"
                    />
                  ) : (
                    <div className="flex h-20 w-20 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-[#D96B27] text-center text-[#D96B27]">
                      <span className="text-[7px] font-bold tracking-wider">
                        NNADIX TOOLS
                      </span>
                      <span className="mt-0.5 text-[8px] font-extrabold">
                        PART PAID
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Full Payment Stamp (Green) */}
              <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-emerald-400">
                      Full Payment Stamp
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Green · Fully Paid
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{form.paidStampDataUrl ? 'Change' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                        onChange={(e) =>
                          void handleAssetImageChange(
                            'paidStampDataUrl',
                            'Full payment stamp (green) updated.',
                            e,
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {form.paidStampDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistSettingsPatch(
                            { paidStampDataUrl: '' },
                            'Restored default green paid stamp.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
                        title="Reset full payment stamp"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex min-h-[96px] items-center justify-center rounded-xl border border-zinc-300 bg-[#F5F3EE] px-4 py-2">
                  {form.paidStampDataUrl ? (
                    <img
                      src={form.paidStampDataUrl}
                      alt="Full Payment Stamp"
                      className="h-20 w-20 object-contain"
                    />
                  ) : (
                    <div className="flex h-20 w-20 -rotate-12 flex-col items-center justify-center rounded-full border-2 border-emerald-700 text-center text-emerald-700">
                      <span className="text-[7px] font-bold tracking-wider">
                        NNADIX TOOLS
                      </span>
                      <span className="mt-0.5 text-[9px] font-extrabold">
                        PAID
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Business Name
              </label>
              <input
                type="text"
                value={form.businessName}
                onChange={(e) =>
                  setForm({ ...form, businessName: e.target.value })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Official Tagline
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Phone Number
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Business Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Invoice Number Prefix
              </label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) =>
                  setForm({ ...form, invoicePrefix: e.target.value })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm uppercase text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Business Stamp Text
              </label>
              <input
                type="text"
                value={form.businessStampText}
                onChange={(e) =>
                  setForm({ ...form, businessStampText: e.target.value })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Invoice Footer Note
              </label>
              <input
                type="text"
                value={form.invoiceFooter}
                onChange={(e) =>
                  setForm({ ...form, invoiceFooter: e.target.value })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Default Min Stock Threshold
              </label>
              <input
                type="number"
                min="0"
                value={form.defaultMinStock}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultMinStock: parseInt(e.target.value || '5', 10),
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Default Credit Terms (Days)
              </label>
              <input
                type="number"
                min="1"
                value={form.defaultPaymentTermsDays}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultPaymentTermsDays: parseInt(e.target.value || '7', 10),
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowCashierCostView}
              onChange={(e) =>
                setForm({ ...form, allowCashierCostView: e.target.checked })
              }
              className="h-4 w-4 rounded border-white/20 bg-[#0D1015] accent-[#FF6B00]"
            />
            <span>Allow Cashiers to view product cost prices during POS sales</span>
          </label>

          <div className="flex justify-end border-t border-white/10 pt-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </form>
      )}

      {tab === 'CATEGORIES' && (
        <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-6 space-y-5">
          <form onSubmit={handleAddCategory} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category Name (e.g. Generators)"
              className="rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Description"
              className="rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          </form>

          <div className="divide-y divide-white/5">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{c.name}</p>
                  <p className="text-xs text-zinc-400">{c.description}</p>
                </div>
                <span className="text-xs font-medium text-emerald-400">Active</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'BACKUP' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-6 space-y-4">
            <h2 className="text-base font-bold text-white">
              Export Local Database Backup
            </h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Creates a complete JSON snapshot of all products, inventory ledger
              movements, restocks, sales invoices, payments, customers, and audit
              logs so you can store it safely on your Mac, Windows drive, or USB.
            </p>
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download Backup File
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-bold text-white">
                Restore Validated Backup
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Validates schema compatibility before restoring. Restoring replaces
              current local records with the backup snapshot inside an atomic
              database transaction.
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10">
              <RotateCcw className="h-4 w-4 text-[#FF8C2A]" />
              <span>Select Backup JSON File</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}

      {tab === 'AUDIT' && (
        <div className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-[#FF6B00]" />
            <h2 className="text-base font-bold text-white">
              Immutable Audit Trail
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400">
                  <th className="py-2 pr-4 font-medium">Timestamp</th>
                  <th className="py-2 px-3 font-medium">User</th>
                  <th className="py-2 px-3 font-medium">Action</th>
                  <th className="py-2 px-3 font-medium">Reference</th>
                  <th className="py-2 pl-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {[...auditLogs]
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .slice(0, 100)
                  .map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-zinc-400">
                        {formatFullDate(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-white">
                        {log.userName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#FF8C2A]">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-300">
                        {log.entityRef}
                      </td>
                      <td className="py-2.5 pl-3 text-zinc-400">
                        {[log.previousValue, log.newValue, log.reason]
                          .filter(Boolean)
                          .join(' · ')}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
