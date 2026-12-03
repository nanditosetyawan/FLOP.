import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

const PROVIDERS = ['GOPAY', 'OVO', 'DANA', 'SHOPEEPAY'] as const;
const PRESET_AMOUNTS = [20_000, 50_000, 100_000, 200_000];

export function EwalletPage() {
  const { token, balance, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]>('GOPAY');
  const [phoneNumber, setPhoneNumber] = useState('081234567890');
  const [amount, setAmount] = useState('50000');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  if (!token) {
    return (
      <HybridShell title="Top-Up E-Wallet" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk terlebih dahulu untuk mengisi saldo e-wallet melalui EWalletAdapter."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ transaction: { transaction_code: string } }>('/ewallet/topup', {
      method: 'POST',
      token,
      idempotencyKey: `ew-${crypto.randomUUID().slice(0, 8)}`,
      body: { provider, phone_number: phoneNumber, amount: Number(amount) },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    await refreshProfile();
    showToast(`Top-Up ${provider} berhasil dikirim via Adapter/ACL.`, 'success');
    navigate(`/payments/result/${res.data.transaction.transaction_code}`);
  };

  return (
    <HybridShell title="Top-Up E-Wallet" backTo="/dashboard">
      <div className="space-y-3.5">
        <div className="flex justify-between p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <span className="font-bold">Saldo Aktif</span>
          <span className="font-black tabular-nums-idr">{formatIdr(balance)}</span>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        <form onSubmit={handleTopup} className="space-y-3">
          <div>
            <span className="block text-xs font-bold mb-1">Provider E-Wallet</span>
            <div className="grid grid-cols-2 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProvider(p)}
                  className="btn-flop text-xs font-black"
                  style={{
                    backgroundColor: provider === p ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
                    color: provider === p ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ew-phone" className="block text-xs font-bold mb-1">
              Nomor HP Tujuan
            </label>
            <input
              id="ew-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 text-sm font-mono-code"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div>
            <label htmlFor="ew-amount" className="block text-xs font-bold mb-1">
              Nominal Top-Up (IDR)
            </label>
            <input
              id="ew-amount"
              type="number"
              min={1000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(String(val))}
                  className="btn-flop text-[11px] tabular-nums-idr"
                  style={{
                    minHeight: '44px',
                    backgroundColor: 'var(--bg-surface-subtle)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {val / 1000}rb
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-flop w-full text-sm font-black"
            style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
          >
            {submitting ? 'Mengirim ke Adapter...' : `Top-Up ${provider} Sekarang`}
          </button>
        </form>
      </div>
    </HybridShell>
  );
}

