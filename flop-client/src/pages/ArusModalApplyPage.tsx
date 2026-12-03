import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

export function ArusModalApplyPage() {
  const { token, user, showToast } = useFlop();
  const navigate = useNavigate();

  const [requestedAmount, setRequestedAmount] = useState('6000000');
  const [tenorMonths, setTenorMonths] = useState<3 | 6 | 12>(3);
  const [purpose, setPurpose] = useState('Tambah mesin grinder & stok biji kopi');
  const [monthlyRevenue, setMonthlyRevenue] = useState('15000000');
  const [monthlyExpense, setMonthlyExpense] = useState('9000000');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  if (!token || !user) {
    return (
      <HybridShell title="Pengajuan ArusModal" backTo="/arusmodal">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk sebagai Budi UMKM untuk mengajukan pembiayaan ArusModal."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const netProfit = Math.max(0, Number(monthlyRevenue || 0) - Number(monthlyExpense || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ application: { id: string; application_code: string; initial_score: number } }>(
      '/arusmodal/applications',
      {
        method: 'POST',
        token,
        idempotencyKey: `arm-${crypto.randomUUID().slice(0, 8)}`,
        body: {
          requested_amount: Number(requestedAmount),
          tenor_months: tenorMonths,
          purpose,
          monthly_revenue: Number(monthlyRevenue),
          monthly_expense: Number(monthlyExpense),
        },
      },
    );
    setSubmitting(false);

    if (!res.ok) {
      setProblem(res.problem);
      return;
    }

    showToast(
      `Pengajuan ${res.data.application.application_code} terkirim (Skor Awal: ${res.data.application.initial_score}/100).`,
      'success',
    );
    navigate(`/arusmodal/applications/${res.data.application.id}`);
  };

  return (
    <HybridShell title="Ajukan ArusModal" backTo="/arusmodal">
      <div className="space-y-3.5 text-xs">
        <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <strong>Penilaian Awal Transparan (Explainable)</strong>
          <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
            Jika belum ada consent aktif atau consent sudah dicabut, server akan menolak dengan <span className="font-mono-code font-bold">403 CONSENT_REQUIRED</span>.
          </p>
        </div>

        {problem && (
          <ProblemAlert
            problem={problem}
            onAction={problem.code === 'CONSENT_REQUIRED' ? () => navigate('/arusmodal/consent') : undefined}
            actionLabel={problem.code === 'CONSENT_REQUIRED' ? 'Buka Pusat Consent UU PDP' : undefined}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="arm-amount" className="block font-bold mb-1">
              Nominal Pembiayaan Diajukan (Rp1jt - Rp100jt)
            </label>
            <input
              id="arm-amount"
              type="number"
              min={1000000}
              max={100000000}
              step={500000}
              value={requestedAmount}
              onChange={(e) => setRequestedAmount(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div>
            <label htmlFor="arm-tenor" className="block font-bold mb-1">
              Tenor (Bulan)
            </label>
            <select
              id="arm-tenor"
              value={tenorMonths}
              onChange={(e) => setTenorMonths(Number(e.target.value) as 3 | 6 | 12)}
              className="w-full min-h-[44px] px-3 text-sm font-bold"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            >
              <option value={3}>3 Bulan</option>
              <option value={6}>6 Bulan</option>
              <option value={12}>12 Bulan</option>
            </select>
          </div>

          <div>
            <label htmlFor="arm-purpose" className="block font-bold mb-1">
              Tujuan Penggunaan Dana Usaha
            </label>
            <input
              id="arm-purpose"
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="arm-rev" className="block font-bold mb-1">
                Omzet Bulanan (IDR)
              </label>
              <input
                id="arm-rev"
                type="number"
                min={100000}
                value={monthlyRevenue}
                onChange={(e) => setMonthlyRevenue(e.target.value)}
                required
                className="w-full min-h-[44px] px-2.5 text-sm tabular-nums-idr"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <div>
              <label htmlFor="arm-exp" className="block font-bold mb-1">
                Biaya Operasional
              </label>
              <input
                id="arm-exp"
                type="number"
                min={0}
                value={monthlyExpense}
                onChange={(e) => setMonthlyExpense(e.target.value)}
                required
                className="w-full min-h-[44px] px-2.5 text-sm tabular-nums-idr"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
          </div>

          <div className="p-2.5 flex items-center justify-between" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <span>Estimasi Laba Bersih / Bulan:</span>
            <strong className="tabular-nums-idr">{formatIdr(netProfit)}</strong>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-flop w-full text-sm font-black"
            style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
          >
            {submitting ? 'Menghitung Skor & Mengirim...' : 'Kirim Pengajuan ke Mitra OJK'}
          </button>
        </form>
      </div>
    </HybridShell>
  );
}

