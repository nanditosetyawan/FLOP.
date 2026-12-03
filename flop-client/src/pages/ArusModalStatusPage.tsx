import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface Installment {
  id: string;
  installment_no: number;
  due_date: string;
  amount: number;
  va_number: string;
  status: string;
  reminder_h3_sent: boolean;
  reminder_h1_sent: boolean;
  reminder_h0_sent: boolean;
}

interface ApplicationDetail {
  id: string;
  application_code: string;
  requested_amount: number;
  approved_amount: number | null;
  tenor_months: number;
  purpose: string;
  initial_score: number;
  score_breakdown: Array<{ factor: string; score: number; max_score: number; explanation: string }>;
  slik_status: string;
  partner_decision: string;
  display_partner_status: string;
  partner_notes: string | null;
  disbursement_tx_id: string | null;
  status: string;
  installments?: Installment[];
}

export function ArusModalStatusPage() {
  const { id } = useParams();
  const { token, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const loadData = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    if (!id || id === 'latest') {
      const listRes = await apiRequest<{ applications: ApplicationDetail[] }>('/arusmodal/applications', { token });
      setLoading(false);
      if (listRes.ok && listRes.data.applications.length > 0) {
        const first = listRes.data.applications[0];
        setApp(first);
        setInstallments(first.installments ?? []);
      } else if (!listRes.ok) {
        setProblem(listRes.problem);
      } else {
        setApp(null);
      }
      return;
    }

    const res = await apiRequest<{ application: ApplicationDetail; installments: Installment[] }>(
      `/arusmodal/applications/${encodeURIComponent(id)}`,
      { token },
    );
    setLoading(false);
    if (res.ok) {
      setApp(res.data.application);
      setInstallments(res.data.installments);
    } else {
      setProblem(res.problem);
    }
  }, [token, id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const payInstallment = async (instId: string) => {
    if (!token) return;
    setProblem(null);
    const res = await apiRequest(`/arusmodal/installments/${instId}/pay`, {
      method: 'POST',
      token,
      idempotencyKey: `inst-pay-${instId}-${Date.now()}`,
      body: {},
    });
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    await refreshProfile();
    await loadData();
    showToast('Cicilan ArusModal lunas dibayar lewat Virtual Account.', 'success');
  };

  const triggerReminders = async () => {
    if (!token) return;
    const res = await apiRequest<{ triggered: unknown[] }>('/ops/reminders/trigger', {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) {
      await loadData();
      await refreshProfile();
      showToast(`Worker Reminder memicu ${res.data.triggered.length} notifikasi cicilan (H-3/H-1/Hari H).`, 'info');
    }
  };

  if (!token) {
    return (
      <HybridShell title="Status & Cicilan ArusModal" backTo="/arusmodal">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk sebagai Budi UMKM untuk memantau keputusan Mitra OJK dan jadwal VA Cicilan."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  return (
    <HybridShell title="Status & VA Cicilan" backTo="/arusmodal">
      <StateView
        loading={loading}
        error={app ? null : problem}
        empty={!loading && !app && !problem}
        emptyTitle="Belum ada pengajuan ArusModal"
        emptyDescription="Ajukan pembiayaan pertama Anda setelah memberikan consent UU PDP."
        emptyActionLabel="Buat Pengajuan Baru"
        onEmptyAction={() => navigate('/arusmodal/apply')}
      >
        {app && (
          <div className="space-y-3.5 text-xs">
            <section className="p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-code font-bold">{app.application_code}</span>
                <StatusBadge status={app.display_partner_status} />
              </div>
              <div className="text-lg font-black tabular-nums-idr">
                {formatIdr(app.approved_amount ?? app.requested_amount)} ({app.tenor_months} Bulan)
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Tahap: <strong>{app.status}</strong> | Cek SLIK Mitra: <strong>{app.slik_status}</strong>
              </div>
              {app.partner_notes && <p className="italic">{app.partner_notes}</p>}
              {app.disbursement_tx_id && (
                <p className="font-bold">
                  Pencairan rail FLOP selesai: <span className="font-mono-code">{app.disbursement_tx_id}</span>
                </p>
              )}
            </section>

            {problem && <ProblemAlert problem={problem} />}

            {/* Explainable Score Breakdown */}
            <section className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
              <div className="flex items-center justify-between">
                <h3 className="font-black">Skor Awal Transparan (Bukan Black Box)</h3>
                <span className="text-sm font-black">{app.initial_score}/100</span>
              </div>
              <div className="space-y-1.5">
                {app.score_breakdown.map((b) => (
                  <div key={b.factor} className="p-2" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                    <div className="flex justify-between font-bold">
                      <span>{b.factor}</span>
                      <span>{b.score}/{b.max_score}</span>
                    </div>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{b.explanation}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Partner Decision CTA hint if pending */}
            {app.partner_decision === 'PENDING' && (
              <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--status-pending-bg)', color: 'var(--status-pending-fg)', border: '1px solid var(--status-pending-border)' }}>
                <p className="font-bold">Menunggu Keputusan Mitra BPR/Pindar Berizin OJK</p>
                <p>Buka Portal Mitra OJK untuk menjalankan cek SLIK OJK dan menyetujui pencairan.</p>
                <Link
                  to="/partner/arusmodal"
                  className="btn-flop inline-flex w-full items-center justify-center text-xs font-black"
                  style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
                >
                  Buka Portal Mitra OJK (Demo)
                </Link>
              </div>
            )}

            {/* Installments & VA Cicilan */}
            {installments.length > 0 && (
              <section className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black">Jadwal & VA Cicilan</h3>
                  <button
                    type="button"
                    onClick={triggerReminders}
                    className="btn-flop px-2 text-[11px]"
                    style={{ minHeight: '44px', backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                  >
                    Picu Reminder H-3/H-1/H
                  </button>
                </div>

                <div className="space-y-2">
                  {installments.map((inst) => (
                    <div key={inst.id} className="p-2.5 space-y-1.5" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                      <div className="flex items-center justify-between">
                        <strong>Cicilan #{inst.installment_no} ({inst.due_date})</strong>
                        <StatusBadge status={inst.status} />
                      </div>
                      <div className="flex justify-between font-mono-code text-[11px]">
                        <span>VA: {inst.va_number}</span>
                        <strong className="tabular-nums-idr">{formatIdr(inst.amount)}</strong>
                      </div>
                      <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5" style={{ border: '1px solid var(--border-strong)' }}>
                          H-3: {inst.reminder_h3_sent ? 'Terkirim' : 'Siap'}
                        </span>
                        <span className="px-1.5 py-0.5" style={{ border: '1px solid var(--border-strong)' }}>
                          H-1: {inst.reminder_h1_sent ? 'Terkirim' : 'Siap'}
                        </span>
                        <span className="px-1.5 py-0.5" style={{ border: '1px solid var(--border-strong)' }}>
                          Hari H: {inst.reminder_h0_sent ? 'Terkirim' : 'Siap'}
                        </span>
                      </div>
                      {inst.status === 'UNPAID' && (
                        <button
                          type="button"
                          onClick={() => payInstallment(inst.id)}
                          className="btn-flop w-full text-xs font-black"
                          style={{ minHeight: '44px', backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
                        >
                          Bayar Cicilan Sekarang
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </StateView>
    </HybridShell>
  );
}

