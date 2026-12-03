import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface VaItem {
  id: string;
  va_number: string;
  bank_code: string;
  purpose: string;
  label: string;
  expected_amount: number;
  status: string;
}

export function VaPage() {
  const { token, balance, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'pay' | 'generate'>('pay');
  const [vaList, setVaList] = useState<VaItem[]>([]);
  const [vaNumber, setVaNumber] = useState('88081298765432');
  const [payAmount, setPayAmount] = useState('120000');

  const [purpose, setPurpose] = useState<'TOPUP' | 'MERCHANT_PAYMENT'>('TOPUP');
  const [bankCode, setBankCode] = useState<'BCA' | 'MANDIRI' | 'BRI' | 'BNI'>('MANDIRI');
  const [genAmount, setGenAmount] = useState('100000');
  const [genLabel, setGenLabel] = useState('Top Up Saldo via VA');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const loadVas = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const res = await apiRequest<{ virtual_accounts: VaItem[] }>('/va/active', { token });
    setLoading(false);
    if (res.ok) setVaList(res.data.virtual_accounts);
  }, [token]);

  useEffect(() => {
    loadVas();
  }, [loadVas]);

  if (!token) {
    return (
      <HybridShell title="Virtual Account" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk untuk membuat atau membayar nomor Virtual Account."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const handlePayVa = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ transaction: { transaction_code: string } }>('/va/pay', {
      method: 'POST',
      token,
      idempotencyKey: `va-${crypto.randomUUID().slice(0, 8)}`,
      body: { va_number: vaNumber, amount: Number(payAmount) },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    await refreshProfile();
    showToast('Pembayaran Virtual Account berhasil.', 'success');
    navigate(`/payments/result/${res.data.transaction.transaction_code}`);
  };

  const handleGenerateVa = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ virtual_account: VaItem }>('/va/generate', {
      method: 'POST',
      token,
      body: {
        purpose,
        bank_code: bankCode,
        expected_amount: Number(genAmount),
        label: genLabel,
      },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    setVaNumber(res.data.virtual_account.va_number);
    setPayAmount(String(res.data.virtual_account.expected_amount));
    setTab('pay');
    await loadVas();
    showToast(`Nomor VA ${res.data.virtual_account.va_number} siap dibayar.`, 'success');
  };

  return (
    <HybridShell title="Virtual Account" backTo="/dashboard">
      <div className="space-y-3.5">
        <div className="flex justify-between p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <span className="font-bold">Saldo Aktif</span>
          <span className="font-black tabular-nums-idr">{formatIdr(balance)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pay'}
            onClick={() => { setTab('pay'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: tab === 'pay' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: tab === 'pay' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Bayar Virtual Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'generate'}
            onClick={() => { setTab('generate'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: tab === 'generate' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: tab === 'generate' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Buat VA Baru
          </button>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        {tab === 'pay' ? (
          <div className="space-y-3">
            <form onSubmit={handlePayVa} className="space-y-3">
              <div>
                <label htmlFor="va-num" className="block text-xs font-bold mb-1">
                  Nomor Virtual Account
                </label>
                <input
                  id="va-num"
                  type="text"
                  value={vaNumber}
                  onChange={(e) => setVaNumber(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm font-mono-code"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="va-amt" className="block text-xs font-bold mb-1">
                  Nominal Bayar (IDR)
                </label>
                <input
                  id="va-amt"
                  type="number"
                  min={1000}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-flop w-full text-sm font-black"
                style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                {submitting ? 'Memproses VA...' : 'Bayar Virtual Account'}
              </button>
            </form>

            <div>
              <h3 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                VA Aktif (Termasuk VA Top-Up & Cicilan ArusModal)
              </h3>
              <StateView loading={loading} empty={vaList.length === 0} emptyTitle="Belum ada Virtual Account">
                <div className="space-y-1.5">
                  {vaList.map((va) => (
                    <button
                      key={va.id}
                      type="button"
                      onClick={() => {
                        setVaNumber(va.va_number);
                        setPayAmount(String(va.expected_amount));
                      }}
                      className="w-full p-2.5 text-left text-xs"
                      style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{va.label}</span>
                        <StatusBadge status={va.status} />
                      </div>
                      <div className="mt-1 flex justify-between font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <span>{va.bank_code} | {va.va_number}</span>
                        <span className="font-bold">{formatIdr(va.expected_amount)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </StateView>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGenerateVa} className="space-y-3">
            <div>
              <label htmlFor="va-purpose" className="block text-xs font-bold mb-1">
                Tujuan VA
              </label>
              <select
                id="va-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as 'TOPUP' | 'MERCHANT_PAYMENT')}
                className="w-full min-h-[44px] px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              >
                <option value="TOPUP">Top-Up Saldo Wallet</option>
                <option value="MERCHANT_PAYMENT">Tagihan Pembayaran Merchant</option>
              </select>
            </div>
            <div>
              <label htmlFor="va-bank" className="block text-xs font-bold mb-1">
                Bank Penerbit VA
              </label>
              <select
                id="va-bank"
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value as 'BCA' | 'MANDIRI' | 'BRI' | 'BNI')}
                className="w-full min-h-[44px] px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              >
                <option value="MANDIRI">Mandiri VA</option>
                <option value="BCA">BCA VA</option>
                <option value="BRI">BRI BRIVA</option>
                <option value="BNI">BNI VA</option>
              </select>
            </div>
            <div>
              <label htmlFor="va-gen-amt" className="block text-xs font-bold mb-1">
                Nominal Tagihan (IDR)
              </label>
              <input
                id="va-gen-amt"
                type="number"
                min={10000}
                value={genAmount}
                onChange={(e) => setGenAmount(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <div>
              <label htmlFor="va-gen-label" className="block text-xs font-bold mb-1">
                Keterangan VA
              </label>
              <input
                id="va-gen-label"
                type="text"
                value={genLabel}
                onChange={(e) => setGenLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-flop w-full text-sm font-black"
              style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
            >
              {submitting ? 'Membuat Nomor VA...' : 'Buat Virtual Account'}
            </button>
          </form>
        )}
      </div>
    </HybridShell>
  );
}

