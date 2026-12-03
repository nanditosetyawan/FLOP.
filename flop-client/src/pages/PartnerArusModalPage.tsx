import { useCallback, useEffect, useState } from 'react';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface PartnerAppItem {
  id: string;
  application_code: string;
  applicant_name: string;
  applicant_code: string;
  requested_amount: number;
  approved_amount: number | null;
  tenor_months: number;
  purpose: string;
  initial_score: number;
  slik_status: string;
  partner_decision: string;
  consent_status: string;
  status: string;
  aggregate_snapshot: {
    active_months: number;
    avg_monthly_volume: number;
    avg_monthly_frequency: number;
    stability_index: number;
  };
}

export function PartnerArusModalPage() {
  const { token, user, loginAs, showToast } = useFlop();

  const [apps, setApps] = useState<PartnerAppItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const isMitra = user?.role === 'MITRA_OJK';

  const loadApps = useCallback(async () => {
    if (!token || !isMitra) return;
    setLoading(true);
    const res = await apiRequest<{ applications: PartnerAppItem[] }>('/partner/applications', { token });
    setLoading(false);
    if (res.ok) setApps(res.data.applications);
    else setProblem(res.problem);
  }, [token, isMitra]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  if (!token || !isMitra) {
    return (
      <HybridShell title="Portal Mitra BPR/Pindar OJK">
        <StateView
          loading={false}
          empty
          emptyTitle="Akses Khusus Role MITRA_OJK"
          emptyDescription="Masuk sebagai akun seed mitra_bpr (MTR001 - PT BPR Sejahtera Mandiri Berizin OJK) untuk menjalankan cek SLIK OJK dan menyetujui pencairan ArusModal."
          emptyActionLabel="Masuk Cepat sebagai mitra_bpr"
          onEmptyAction={async () => {
            const res = await loginAs('mitra_bpr');
            if (res.ok) showToast('Masuk sebagai Mitra BPR Berizin OJK.', 'success');
          }}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const runSlik = async (appId: string) => {
    setProblem(null);
    const res = await apiRequest(`/partner/applications/${appId}/slik-check`, {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) {
      showToast('Cek SLIK OJK via Adapter selesai.', 'success');
      await loadApps();
    } else {
      setProblem(res.problem);
    }
  };

  const makeDecision = async (app: PartnerAppItem, decision: 'APPROVED' | 'REJECTED') => {
    setProblem(null);
    const res = await apiRequest(`/partner/applications/${app.id}/decision`, {
      method: 'POST',
      token,
      body: {
        decision,
        approved_amount: app.requested_amount,
        tenor_months: app.tenor_months,
        notes: noteById[app.id] || undefined,
      },
    });
    if (res.ok) {
      showToast(
        decision === 'APPROVED'
          ? `Disetujui & dicairkan ke wallet ${app.applicant_code} lewat rail FLOP.`
          : 'Pengajuan ditolak oleh komite Mitra BPR.',
        decision === 'APPROVED' ? 'success' : 'info',
      );
      await loadApps();
    } else {
      setProblem(res.problem);
    }
  };

  return (
    <HybridShell title="Portal Mitra Berizin OJK">
      <div className="space-y-5">
        <div className="p-4" style={{ backgroundColor: '#0E232F', color: '#FFFFFF', border: '2px solid #F23A50' }}>
          <h1 className="text-xl font-black">Portal Mitra BPR/Pindar Berizin OJK</h1>
          <p className="mt-1 text-xs" style={{ color: '#FBEAE1' }}>
            Sesuai UU PDP & tata kelola OJK: Mitra hanya menerima data agregat ber-consent aktif (tanpa mutasi rekening mentah). Cek SLIK dan keputusan kredit dilakukan di portal ini.
          </p>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        <StateView
          loading={loading}
          empty={apps.length === 0}
          emptyTitle="Belum ada pengajuan ber-consent aktif"
          emptyDescription="Masuk sebagai budi terlebih dahulu, berikan consent UU PDP, lalu ajukan pembiayaan di /arusmodal/apply."
          onRetry={loadApps}
        >
          <div className="space-y-4">
            {apps.map((app) => (
              <article
                key={app.id}
                className="p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', border: '2px solid var(--border-strong)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-code text-xs font-bold">{app.application_code}</span>
                    <h2 className="text-base font-black">{app.applicant_name} ({app.applicant_code})</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={app.consent_status} />
                    <StatusBadge status={app.partner_decision === 'APPROVED' ? 'DISETUJUI_MITRA' : app.partner_decision === 'REJECTED' ? 'DITOLAK_MITRA' : 'MENUNGGU_MITRA'} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Pengajuan</span>
                    <strong className="tabular-nums-idr">{formatIdr(app.requested_amount)} ({app.tenor_months} bln)</strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Skor Awal FLOP</span>
                    <strong>{app.initial_score} / 100</strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Agregat Vol/Bln</span>
                    <strong className="tabular-nums-idr">{formatIdr(app.aggregate_snapshot.avg_monthly_volume)}</strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--text-muted)' }}>Status SLIK OJK</span>
                    <strong>{app.slik_status}</strong>
                  </div>
                </div>

                {app.partner_decision === 'PENDING' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label htmlFor={`note-${app.id}`} className="sr-only">Catatan Komite Kredit</label>
                    <input
                      id={`note-${app.id}`}
                      type="text"
                      placeholder="Catatan keputusan mitra (opsional)"
                      value={noteById[app.id] || ''}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [app.id]: e.target.value }))}
                      className="flex-1 min-w-[200px] min-h-[44px] px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                    />
                    <button
                      type="button"
                      onClick={() => runSlik(app.id)}
                      className="btn-flop px-4 text-xs"
                      style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                    >
                      Jalankan Cek SLIK OJK
                    </button>
                    <button
                      type="button"
                      onClick={() => makeDecision(app, 'APPROVED')}
                      className="btn-flop px-4 text-xs font-black"
                      style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
                    >
                      Approve & Cairkan via FLOP
                    </button>
                    <button
                      type="button"
                      onClick={() => makeDecision(app, 'REJECTED')}
                      className="btn-flop px-4 text-xs font-black"
                      style={{ backgroundColor: 'var(--status-failed-bg)', color: 'var(--status-failed-fg)', border: '1px solid var(--status-failed-border)' }}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </StateView>
      </div>
    </HybridShell>
  );
}

