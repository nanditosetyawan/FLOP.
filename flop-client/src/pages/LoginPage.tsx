import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, type ProblemDetails } from '../services/api';

const QUICK_SEED_ACCOUNTS = [
  { username: 'andi', label: 'Andi (Individu)', route: '/dashboard', note: 'Saldo Rp100.000' },
  { username: 'budi', label: 'Budi (UMKM Eligible)', route: '/dashboard', note: '4 bln metrik' },
  { username: 'citra', label: 'Citra (UMKM 1 Bln)', route: '/arusmodal', note: 'Belum eligible' },
  { username: 'merchant_kopi', label: 'Merchant B2B', route: '/b2b/portal', note: 'Desktop Mode B' },
  { username: 'mitra_bpr', label: 'Mitra BPR OJK', route: '/partner/arusmodal', note: 'Cek SLIK & Cairkan' },
  { username: 'finance_ops', label: 'Ops Finance', route: '/ops/reconciliation', note: 'Rekonsiliasi' },
  { username: 'sre_cs', label: 'Ops CS/SRE', route: '/ops/observability', note: 'Trace & DLQ' },
];

export function LoginPage() {
  const { loginAs, setSessionDirect, showToast } = useFlop();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('andi');
  const [password, setPassword] = useState('password123');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'INDIVIDU' | 'UMKM'>('INDIVIDU');
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setLoading(true);

    if (mode === 'login') {
      const res = await loginAs(username, password);
      setLoading(false);
      if (!res.ok) {
        setProblem({
          type: 'https://api.flop.local/problems/unauthorized',
          title: 'Login Gagal',
          status: 401,
          detail: res.error || 'Kredensial tidak cocok.',
          instance: '/api/v1/auth/login',
          correlation_id: 'lihat-inspector',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }
      showToast(`Selamat datang, ${res.user?.display_name}`, 'success');
      if (res.user?.role === 'MERCHANT_B2B') navigate('/b2b/portal');
      else if (res.user?.role === 'MITRA_OJK') navigate('/partner/arusmodal');
      else if (res.user?.role === 'OPS_FINANCE') navigate('/ops/reconciliation');
      else if (res.user?.role === 'OPS_CS') navigate('/ops/observability');
      else navigate('/dashboard');
      return;
    }

    const reg = await apiRequest<{
      access_token: string;
      user: Parameters<typeof setSessionDirect>[1];
      wallet_balance: number;
    }>('/auth/register', {
      method: 'POST',
      body: { username, display_name: displayName, email, password, role },
    });
    setLoading(false);
    if (!reg.ok) {
      setProblem(reg.problem);
      return;
    }
    setSessionDirect(reg.data.access_token, reg.data.user, reg.data.wallet_balance);
    showToast('Akun baru berhasil dibuat di Mock DB.', 'success');
    navigate('/dashboard');
  };

  return (
    <HybridShell title="Masuk / Daftar FLOP" backTo="/">
      <div className="space-y-4">
        <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <h2 className="text-base font-black">Autentikasi Gateway /v1</h2>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            JWT ditandatangani HMAC-SHA256 melalui Kong Gateway simulasi. Kata sandi seluruh akun demo: <span className="font-mono-code font-bold">password123</span>.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Mode Autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => { setMode('login'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: mode === 'login' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: mode === 'login' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => { setMode('register'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: mode === 'register' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: mode === 'register' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Daftar Akun Baru
          </button>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="auth-username" className="block text-xs font-bold mb-1">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: budi"
              required
              className="w-full min-h-[44px] px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-display" className="block text-xs font-bold mb-1">
                  Nama Lengkap / Usaha
                </label>
                <input
                  id="auth-display"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nama Anda"
                  required
                  className="w-full min-h-[44px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="auth-email" className="block text-xs font-bold mb-1">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  required
                  className="w-full min-h-[44px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="auth-role" className="block text-xs font-bold mb-1">
                  Tipe Akun
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'INDIVIDU' | 'UMKM')}
                  className="w-full min-h-[44px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                >
                  <option value="INDIVIDU">Individu</option>
                  <option value="UMKM">UMKM</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-password" className="block text-xs font-bold mb-1">
              Kata Sandi
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              required
              className="w-full min-h-[44px] px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-flop w-full text-sm font-black"
            style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk ke FLOP' : 'Buat Akun Sekarang'}
          </button>
        </form>

        <section aria-label="Quick-Fill 7 Akun Seed" className="pt-3" style={{ borderTop: '2px solid var(--border-subtle)' }}>
          <h3 className="text-xs font-black uppercase tracking-wider mb-2">
            Quick-Login 7 Akun Seed Roadmap
          </h3>
          <div className="grid grid-cols-1 gap-2">
            {QUICK_SEED_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={async () => {
                  setUsername(acc.username);
                  setPassword('password123');
                  const res = await loginAs(acc.username, 'password123');
                  if (res.ok) {
                    showToast(`Login cepat berhasil: ${acc.label}`, 'success');
                    navigate(acc.route);
                  }
                }}
                className="flex min-h-[44px] items-center justify-between px-3 py-2 text-left text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <span className="font-bold">{acc.label}</span>
                <span className="font-mono-code" style={{ color: 'var(--text-muted)' }}>
                  {acc.note}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </HybridShell>
  );
}

