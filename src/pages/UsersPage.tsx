import React, { useState } from 'react';
import { KeyRound, Plus, ShieldCheck, Store, X } from 'lucide-react';
import type { User, UserRole } from '../types/domain';
import {
  createUserAccount,
  resetUserPassword,
  toggleUserStatus,
} from '../services/businessService';

interface UsersPageProps {
  actor: User;
  users: User[];
  onDataChanged: () => void;
}

export const UsersPage: React.FC<UsersPageProps> = ({
  actor,
  users,
  onDataChanged,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('CASHIER');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPass, setNewPass] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createUserAccount(actor, { name, username, password, role });
      setShowCreate(false);
      setName('');
      setUsername('');
      setPassword('');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (targetId: string) => {
    try {
      await toggleUserStatus(actor, targetId);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleResetPass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    try {
      await resetUserPassword(actor, resetTarget.id, newPass);
      setResetTarget(null);
      setNewPass('');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-400">
            Role-Based Access Control & Staff Accounts
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Users
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Staff Account
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {users.map((u) => (
          <div
            key={u.id}
            className="rounded-2xl border border-white/10 bg-[#14171D]/90 p-5 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    u.role === 'ADMIN'
                      ? 'bg-[#FF6B00]/15 text-[#FF8C2A]'
                      : 'bg-emerald-500/15 text-emerald-400'
                  }`}
                >
                  {u.role === 'ADMIN' ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <Store className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">{u.name}</h2>
                  <p className="font-mono text-xs text-zinc-400">@{u.username}</p>
                </div>
              </div>

              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  u.active
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-red-500/15 text-red-400'
                }`}
              >
                {u.active ? 'Active' : 'Disabled'}
              </span>
            </div>

            <div className="text-xs text-zinc-400">
              Role: <span className="font-semibold text-zinc-200">{u.role}</span>
            </div>

            <div className="flex items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(u);
                  setNewPass('');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset Password
              </button>
              {u.id !== actor.id && (
                <button
                  type="button"
                  onClick={() => void handleToggle(u.id)}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-amber-500/40 cursor-pointer"
                >
                  {u.active ? 'Deactivate' : 'Activate'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-base font-bold text-white">
                Create Staff Account
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="CASHIER">Cashier</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#FF6B00] px-5 py-2 text-sm font-bold text-white hover:bg-[#ff7f24] cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">
              Reset Password for {resetTarget.name}
            </h3>
            <form onSubmit={handleResetPass} className="mt-4 space-y-4">
              <input
                type="password"
                required
                minLength={4}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New Password"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
