import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Users as UsersIcon, X } from 'lucide-react';
import type { Customer, Sale, User } from '../types/domain';
import { formatNaira } from '../utils/currency';
import { saveCustomer } from '../services/businessService';

interface CustomersPageProps {
  actor: User;
  customers: Customer[];
  sales: Sale[];
  onDataChanged: () => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  actor,
  customers,
  sales,
  onDataChanged,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openModal = (customer?: Customer) => {
    setEditing(customer ?? null);
    setName(customer?.name ?? '');
    setPhone(customer?.phone ?? '');
    setWhatsapp(customer?.whatsapp ?? '');
    setAddress(customer?.address ?? '');
    setNotes(customer?.notes ?? '');
    setError(null);
    setModalOpen(true);
  };

  const customerStats = useMemo(() => {
    const map = new Map<
      string,
      { orders: number; totalSpend: number; outstanding: number }
    >();
    for (const s of sales) {
      if (!s.customerId) continue;
      const cur = map.get(s.customerId) ?? {
        orders: 0,
        totalSpend: 0,
        outstanding: 0,
      };
      cur.orders += 1;
      cur.totalSpend += s.totalAmount;
      cur.outstanding += Math.max(0, s.totalAmount - s.amountPaid);
      map.set(s.customerId, cur);
    }
    return map;
  }, [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await saveCustomer(actor, {
        id: editing?.id,
        name,
        phone,
        whatsapp,
        address,
        notes,
      });
      setModalOpen(false);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">Directory & Purchase Accounts</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Customers
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer by name, phone, or address..."
          className="w-full rounded-xl border border-white/10 bg-[#161920] py-3 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#FF6B00] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => {
          const stats = customerStats.get(c.id) ?? {
            orders: 0,
            totalSpend: 0,
            outstanding: 0,
          };
          return (
            <div
              key={c.id}
              className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF8C2A]">
                    <UsersIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">{c.name}</h2>
                    <p className="font-mono text-xs text-zinc-400">{c.phone || 'No phone'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openModal(c)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              </div>

              {c.address && (
                <p className="text-xs text-zinc-400">{c.address}</p>
              )}

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0D1015] p-3 text-center">
                <div>
                  <p className="text-[11px] text-zinc-500">Invoices</p>
                  <p className="font-mono text-xs font-bold tabular-nums text-white">
                    {stats.orders}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Total Spend</p>
                  <p className="font-mono text-xs font-bold tabular-nums text-emerald-400">
                    {formatNaira(stats.totalSpend)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">Balance</p>
                  <p
                    className={`font-mono text-xs font-bold tabular-nums ${
                      stats.outstanding > 0 ? 'text-amber-400' : 'text-zinc-300'
                    }`}
                  >
                    {formatNaira(stats.outstanding)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-base font-bold text-white">
                {editing ? 'Edit Customer' : 'Add Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Full Name / Company
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
