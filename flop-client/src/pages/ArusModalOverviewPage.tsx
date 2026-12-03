import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface MonthlyMetric {
  month_period: string;
  qris_volume: number;
  va_volume: number;
  transfer_volume: number;
  tx_frequency: number;
  stability_index: number;
}

interface EligibilityResponse {
  eligible: boolean;
  active_months: number;
  required_months: number;
  has_active_consent: boolean;
  role_boundary_notice: string;
  metrics: MonthlyMetric[];
  summary: {
    avg_monthly_volume: number;
    avg_monthly_frequency: number;
    missing_reason: string | null;
  };
}

export function ArusModalOverviewPage() {
  const { token, user } = useFlop();
  const navigate = useNavigate();

  const [data, setData] = useState<EligibilityResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const res = await apiRequest<EligibilityResponse>('/arusmodal/eligibility', { token });
    setLoading(false);
    if (res.ok) setData(res.data);
    else setError(res.problem);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (!token || !user) {
    return (
      <HybridShell title="ArusModal UMKM" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk sebagai Budi (lolos 4 bulan) atau Citra (1 bulan) untuk menguji kelayakan ArusModal."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  return (
    <HybridShell title="ArusModal UMKM" backTo="/dashboard">
      <div className="space-y-3.5">
        {/* Strict OJK / Non-Lender Role Boundary Banner */}
        <section
          aria-label="Batas Peran Regulasi OJK"
          className="p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: '#0E232F',
            color: '#FFFFFF',
            border: '2px solid var(--brand-primary)',
          }}
        >
          <div className="font-black" style={{ color: '#FF6B7D' }}>
            Batas Peran OJK & SLIK (Simulasi)
          </div>
          <p className="mt-1">
            FLOP bukan bank dan bukan pemberi pinjaman. Pengecekan SLIK OJK, analisis kredit final, dan penyaluran dana dilakukan sepenuhnya oleh Mitra BPR/Pindar berizin OJK.
          </p>
        </section>

        <StateView loading={loading} error={error} onRetry={load}>
          {data && (
            <div className="space-y-3.5">
              {/* Eligibility Status Card */}
              <div className="p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-black">Status Eligibilitas ({'>='} 3 Bulan)</h2>
                  <StatusBadge status={data.eligible ? 'COMPLETED' : 'REJECTED'} />
                </div>
                <p className="text-xs">
                  Riwayat transaksi UMKM aktif: <strong>{data.active_months} bulan</strong> dari syarat draf minimal {data.required_months} bulan.
                </p>
                {data.summary.missing_reason && (
                  <p className="p-2 text-xs font-bold" style={{ backgroundColor: 'var(--status-failed-bg)', color: 'var(--status-failed-fg)' }}>
                    {data.summary.missing_reason}
                  </p>
                )}
              </div>

              {/* Aggregate Performance Metrics from Analytics Store */}
              <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                <h3 className="text-xs font-black uppercase tracking-wider">
                  Agregat Kinerja Usaha (Analytics Store)
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Rata-rata Volume/Bln</span>
                    <strong className="tabular-nums-idr">{formatIdr(data.summary.avg_monthly_volume)}</strong>
                  </div>
                  <div className="p-2" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Frekuensi/Bln</span>
                    <strong className="tabular-nums-idr">{data.summary.avg_monthly_frequency} transaksi</strong>
                  </div>
                </div>

                {data.metrics.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {data.metrics.map((m) => {
                      const total = m.qris_volume + m.va_volume + m.transfer_volume;
                      return (
                        <div key={m.month_period} className="flex items-center justify-between text-[11px] py-1" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <span className="font-mono-code font-bold">{m.month_period}</span>
                          <span>{m.tx_frequency} tx | Stabilitas {Math.round(m.stability_index * 100)}%</span>
                          <span className="font-bold tabular-nums-idr">{formatIdr(total)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Flow */}
              <div className="space-y-2">
                <Link
                  to={data.has_active_consent ? '/arusmodal/apply' : '/arusmodal/consent'}
                  className="btn-flop flex w-full items-center justify-center text-xs font-black"
                  style={{
                    backgroundColor: data.eligible ? 'var(--btn-accent-bg)' : 'var(--btn-primary-bg)',
                    color: data.eligible ? 'var(--btn-accent-fg)' : 'var(--btn-primary-fg)',
                  }}
                >
                  {data.has_active_consent ? 'Lanjut Pengajuan & Skor Awal' : 'Mulai Pengajuan (Cek Consent UU PDP)'}
                </Link>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/arusmodal/consent"
                    className="btn-flop flex items-center justify-center text-xs"
                    style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                  >
                    Kelola Consent UU PDP
                  </Link>
                  <Link
                    to="/arusmodal/applications/latest"
                    className="btn-flop flex items-center justify-center text-xs"
                    style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                  >
                    Status & VA Cicilan
                  </Link>
                </div>
              </div>
            </div>
          )}
        </StateView>
      </div>
    </HybridShell>
  );
}

