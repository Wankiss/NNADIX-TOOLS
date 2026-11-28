import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Store, User as UserIcon, X } from 'lucide-react';
import type { BusinessSettings, User, UserRole } from '../types/domain';
import { authenticateUser } from '../services/businessService';
import { BrandMark } from '../components/BrandMark';
import { PWAInstallButton } from '../components/PWAControls';

interface LoginPageProps {
  settings?: BusinessSettings;
  onLoginSuccess: (user: User, remember: boolean) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  settings,
  onLoginSuccess,
}) => {
  const [role, setRole] = useState<UserRole>('ADMIN');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await authenticateUser(username, password, role);
      onLoginSuccess(user, rememberMe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (targetRole: UserRole) => {
    setRole(targetRole);
    setError(null);
    if (targetRole === 'ADMIN') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('cashier');
      setPassword('cashier123');
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-[#0A0B0E] text-zinc-100">
      {/* Left 50% Workshop Brand Hero matching reference login screen */}
      <div className="relative hidden w-1/2 overflow-hidden bg-[#0D0F12] lg:block">
        <img
          src="/assets/aistudio/Designing_NNADIX_TOOLS_login_screen_20261009010947_135bf8d6.jpg"
          alt="NNADIX TOOLS workshop inventory showcase"
          referrerPolicy="no-referrer"
          className="h-full w-[200%] max-w-none object-cover object-left"
        />
        {settings?.logoDataUrl && (
          <div className="absolute left-0 top-0 z-10 flex h-[17%] min-h-[88px] w-[62%] items-center bg-gradient-to-r from-[#0D0F12] via-[#0D0F12]/95 to-transparent px-10">
            <BrandMark
              size="lg"
              logoDataUrl={settings.logoDataUrl}
              showWordmark={settings.logoShowWordmark ?? false}
              businessName={settings.businessName}
            />
          </div>
        )}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-gradient-to-r from-transparent to-[#0A0B0E]" />
      </div>

      {/* Right 50% Login Card */}
      <div className="relative flex w-full flex-col items-center justify-center px-6 py-10 lg:w-1/2">
        {/* Subtle top-right & bottom-left glass glow matching reference */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute right-[18%] top-[14%] h-72 w-72 rounded-full bg-[#FF6B00]/12 blur-[110px]" />
          <div className="absolute bottom-[16%] left-[18%] h-64 w-64 rounded-full bg-[#FF6B00]/10 blur-[110px]" />
        </div>

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <BrandMark
              size="md"
              logoDataUrl={settings?.logoDataUrl}
              showWordmark={settings?.logoShowWordmark ?? false}
              businessName={settings?.businessName}
            />
            <PWAInstallButton />
          </div>

          <div className="rounded-2xl border border-white/12 bg-[#161920]/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
            <div className="text-center">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white">
                Welcome Back
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                Sign in to your {settings?.businessName || 'NNADIX TOOLS'} account
              </p>
            </div>

            {/* ADMIN / CASHIER Toggle */}
            <div className="mt-7 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRole('ADMIN');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold tracking-wider transition cursor-pointer ${
                  role === 'ADMIN'
                    ? 'border-[#FF6B00] bg-[#FF6B00]/12 text-[#FF8C2A] shadow-[0_0_20px_rgba(255,107,0,0.16)]'
                    : 'border-white/10 bg-[#1B1F27] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>ADMIN</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('CASHIER');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold tracking-wider transition cursor-pointer ${
                  role === 'CASHIER'
                    ? 'border-[#FF6B00] bg-[#FF6B00]/12 text-[#FF8C2A] shadow-[0_0_20px_rgba(255,107,0,0.16)]'
                    : 'border-white/10 bg-[#1B1F27] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                }`}
              >
                <Store className="h-4 w-4" />
                <span>CASHIER</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Username
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username or Email"
                    className="w-full rounded-xl border border-white/12 bg-[#1D212A]/85 py-3 pl-10 pr-4 text-sm text-white placeholder-zinc-500 transition focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full rounded-xl border border-white/12 bg-[#1D212A]/85 py-3 pl-10 pr-11 text-sm text-white placeholder-zinc-500 transition focus:border-[#FF6B00] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-xs">
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#1D212A] accent-[#FF6B00]"
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="font-medium text-[#FF7E26] hover:text-[#FF9A4D] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full rounded-xl bg-[#FF6B00] py-3 text-sm font-bold text-white shadow-[0_6px_24px_rgba(255,107,0,0.3)] transition hover:bg-[#ff7f24] disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>

            {/* Quick Local Demo Access */}
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="text-center text-[11px] text-zinc-500">
                Offline Local Accounts (Quick Fill)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => quickFill('ADMIN')}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-[#FF6B00]/40 hover:text-white cursor-pointer"
                >
                  Admin: <span className="font-mono text-[#FF8C2A]">admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('CASHIER')}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-[#FF6B00]/40 hover:text-white cursor-pointer"
                >
                  Cashier: <span className="font-mono text-[#FF8C2A]">cashier</span>
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-[11px] text-zinc-500">
              <span>© {new Date().getFullYear()} NNADIX TOOLS</span>
              <span className="hidden lg:inline-flex">
                <PWAInstallButton />
              </span>
            </div>
          </div>
        </div>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Offline Password Recovery
              </h3>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="rounded p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-zinc-300">
              NNADIX TOOLS runs 100% locally without an internet server. Ask an{' '}
              <strong>Administrator</strong> to reset your password in{' '}
              <em>Users → Reset Password</em>, or restore a recent local backup.
            </p>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="mt-5 w-full rounded-xl bg-[#FF6B00] py-2 text-xs font-semibold text-white hover:bg-[#ff7f24] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
