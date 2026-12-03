import { useCallback, useEffect, useState } from 'react';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface ReconResponse {
  reports: Array<{
    id: string;
    report_code: string;
    report_date: string;
    total_internal_tx: number;
    total_external_matched: number;
    discrepancy_count: number;
    duration_ms: number;
    ledger_debit_sum: number;
    ledger_credit_plus_reversal_sum: number;
    status: string;
    created_at: string;
  }>;
  ledger_audit: {
    total_user_wallet_balance: number;
    sum_debit: number;
    sum_credit_plus_reversal: number;
    balanced: boolean;
    negative_wallets: number;
  };
}

export function OpsReconciliationPage() {
  const { token, user, loginAs, showToast } = useFlop();
  const [data, setData] = useState<ReconResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const isFinance = user?.role === 'OPS_FINANCE' || user?.role === 'OPS_CS';

  const loadData = useCallback(async () => {
    if (!token || !isFinance) return;
    setLoading(true);
    const res = await apiRequest<ReconResponse>('/ops/reconciliation/reports', { token });
    setLoading(false);
    if (res.ok) setData(res.data);
    else setProblem(res.problem);
  }, [token, isFinance]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!token || !isFinance) {
    return (
      <HybridShell title="Ops Finance Rekonsiliasi">
        <StateView
          loading={false}
          empty
          emptyTitle="Akses Khusus Tim Ops Finance"
          emptyDescription="Masuk sebagai akun seed finance_ops (OPS001) untuk menjalankan rekonsiliasi otomatis (< 30 menit target) dan mengaudit keseimbangan double-entry ledger."
          emptyActionLabel="Masuk Cepat sebagai finance_ops"
          onEmptyAction={async () => {
            const res = await loginAs('finance_ops');
            if (res.ok) showToast('Masuk sebagai Tim Ops Finance.', 'success');
          }}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const runRecon = async () => {
    setRunning(true);
    const res = await apiRequest('/ops/reconciliation/run', { method: 'POST', token, body: {} });
    setRunning(false);
    if (res.ok) {
      showToast('Rekonsiliasi otomatis selesai dijalankan.', 'success');
      await loadData();
    } else {
      setProblem(res.problem);
    }
  };

  const downloadCsv = () => {
    if (!data) return;
    const header = 'report_code,report_date,total_tx,discrepancy_count,duration_ms,debit_sum,credit_plus_reversal_sum,status\n';
    const rows = data.reports
      .map(
        (r) =>
          `${r.report_code},${r.report_date},${r.total_internal_tx},${r.discrepancy_count},${r.duration_ms},${r.ledger_debit_sum},${r.ledger_credit_plus_reversal_sum},${r.status}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flop-reconciliation-archive.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <HybridShell title="Ops Finance Rekonsiliasi & Audit">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 p-4" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
          <div>
            <h1 className="text-xl font-black">Automated Reconciliation & Double-Entry Ledger Audit</h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Menggantikan proses ekspor CSV manual 4-6 jam (As-Is) dengan consumer rekonsiliasi otomatis (&lt; 30 menit target).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadCsv}
              className="btn-flop px-4 text-xs"
              style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
            >
              Unduh Arsip CSV
            </button>
            <button
              type="button"
              disabled={running}
              onClick={runRecon}
              className="btn-flop px-4 text-xs font-black"
              style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
            >
              {running ? 'Menjalankan...' : 'Jalankan Rekonsiliasi Sekarang'}
            </button>
          </div>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        <StateView loading={loading} onRetry={loadData}>
          {data && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total Saldo User Aktif</span>
                  <div className="mt-1 text-lg font-black tabular-nums-idr">{formatIdr(data.ledger_audit.total_user_wallet_balance)}</div>
                </div>
                <div className="p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>SUM(DEBIT) Ledger</span>
                  <div className="mt-1 text-lg font-black tabular-nums-idr">{formatIdr(data.ledger_audit.sum_debit)}</div>
                </div>
                <div className="p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>SUM(CREDIT + REVERSAL)</span>
                  <div className="mt-1 text-lg font-black tabular-nums-idr">{formatIdr(data.ledger_audit.sum_credit_plus_reversal)}</div>
                </div>
                <div className="p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Keseimbangan & Negatif</span>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge status={data.ledger_audit.balanced ? 'MATCHED' : 'FAILED'} />
                    <span className="font-bold">Negatif: {data.ledger_audit.negative_wallets}</span>
                  </div>
                </div>
              </div>

              <section className="p-4" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                <h2 className="mb-3 text-base font-black">Riwayat Laporan Rekonsiliasi Otomatis</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr style={{ borderBottom: '2px solid var(--border-strong)' }}>
                        <th className="py-2 pr-3 font-black">Kode Laporan</th>
                        <th className="py-2 pr-3 font-black">Tanggal</th>
                        <th className="py-2 pr-3 font-black">Tx Cocok</th>
                        <th className="py-2 pr-3 font-black">Durasi</th>
                        <th className="py-2 pr-3 font-black">Selisih</th>
                        <th className="py-2 font-black">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.reports.map((r) => (
                        <tr key={r.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td className="py-2.5 pr-3 font-mono-code font-bold">{r.report_code}</td>
                          <td className="py-2.5 pr-3">{r.report_date}</td>
                          <td className="py-2.5 pr-3 tabular-nums-idr">{r.total_external_matched} / {r.total_internal_tx}</td>
                          <td className="py-2.5 pr-3 tabular-nums-idr">{r.duration_ms} ms</td>
                          <td className="py-2.5 pr-3 tabular-nums-idr">{r.discrepancy_count}</td>
                          <td className="py-2.5"><StatusBadge status={r.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </StateView>
      </div>
    </HybridShell>
  );
}

