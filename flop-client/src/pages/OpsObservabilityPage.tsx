import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface DlqItem {
  id: string;
  event_id: string;
  original_topic: string;
  consumer_group: string;
  error_message: string;
  retry_count: number;
  status: string;
  correlation_id: string;
  created_at: string;
}

interface TraceResult {
  correlation_id: string;
  transactions: Array<{ transaction_code: string; rail_type: string; amount: number; display_status: string }>;
  ledger_entries: Array<{ id: string; entry_type: string; amount: number; wallet_id: string }>;
  outbox_events: Array<{ event_id: string; topic: string; event_type: string; published_at: string | null }>;
  processed_events: Array<{ consumer_group: string; event_id: string }>;
  dlq_messages: DlqItem[];
}

export function OpsObservabilityPage() {
  const { token, user, loginAs, inspectorFeed, refreshInspectorFeed, showToast } = useFlop();
  const [searchParams] = useSearchParams();

  const [queryId, setQueryId] = useState(
    () => searchParams.get('corr') || '11111111-1111-4111-8111-111111111101',
  );
  const [trace, setTrace] = useState<TraceResult | null>(null);
  const [dlqList, setDlqList] = useState<DlqItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const isOps = user?.role === 'OPS_CS' || user?.role === 'OPS_FINANCE';

  const loadDlq = useCallback(async () => {
    if (!token || !isOps) return;
    setLoading(true);
    const res = await apiRequest<{ dlq_messages: DlqItem[] }>('/ops/dlq', { token });
    setLoading(false);
    if (res.ok) setDlqList(res.data.dlq_messages);
  }, [token, isOps]);

  const runTraceLookup = useCallback(
    async (targetId: string) => {
      if (!token || !targetId.trim()) return;
      const res = await apiRequest<TraceResult>(`/ops/traces/${encodeURIComponent(targetId.trim())}`, { token });
      if (res.ok) {
        setTrace(res.data);
        setProblem(null);
      } else {
        setProblem(res.problem);
      }
    },
    [token],
  );

  useEffect(() => {
    loadDlq();
    if (token && queryId) {
      runTraceLookup(queryId);
    }
  }, [loadDlq, token, queryId, runTraceLookup]);

  if (!token || !isOps) {
    return (
      <HybridShell title="Ops CS & SRE Observability">
        <StateView
          loading={false}
          empty
          emptyTitle="Akses Khusus Tim CS & SRE"
          emptyDescription="Masuk sebagai akun seed sre_cs (OPS002) untuk melacak X-Correlation-ID lintas tabel, memicu Inquiry Worker, dan menjalankan SOP Replay Kafka DLQ."
          emptyActionLabel="Masuk Cepat sebagai sre_cs"
          onEmptyAction={async () => {
            const res = await loginAs('sre_cs');
            if (res.ok) showToast('Masuk sebagai Tim CS & SRE.', 'success');
          }}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const handleTraceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runTraceLookup(queryId);
  };

  const handleReplayDlq = async (id: string) => {
    const res = await apiRequest(`/ops/dlq/${id}/replay`, { method: 'POST', token, body: {} });
    if (res.ok) {
      showToast('Pesan DLQ berhasil di-replay ulang ke consumer dengan Lapis 4 dedup.', 'success');
      await loadDlq();
      await refreshInspectorFeed();
    } else {
      setProblem(res.problem);
    }
  };

  const handleTriggerInquiry = async () => {
    const res = await apiRequest<{ resolved_count: number }>('/ops/inquiry/trigger', { method: 'POST', token, body: {} });
    if (res.ok) {
      showToast(`Inquiry Worker menyelesaikan ${res.data.resolved_count} transaksi PENDING_BANK.`, 'success');
      await refreshInspectorFeed();
    }
  };

  return (
    <HybridShell title="Console Trace, Inquiry & DLQ">
      <div className="space-y-6">
        <div className="p-4" style={{ backgroundColor: '#0E232F', color: '#FFFFFF', border: '2px solid #F23A50' }}>
          <h1 className="text-xl font-black">Console Observability: Trace X-Correlation-ID, Inquiry Worker & Kafka DLQ</h1>
          <p className="mt-1 text-xs" style={{ color: '#FBEAE1' }}>
            Lacak mutasi ledger, outbox, dan event consumer menggunakan satu Correlation ID atau jalankan SOP replay pesan gagal.
          </p>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        {/* Trace Search */}
        <section className="p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
          <form onSubmit={handleTraceSubmit} className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[240px]">
              <label htmlFor="sre-trace-input" className="block text-xs font-bold mb-1">
                Cari berdasarkan X-Correlation-ID atau Kode Transaksi (contoh: TRX-20261201-0001)
              </label>
              <input
                id="sre-trace-input"
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 text-xs font-mono-code"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <button
              type="submit"
              className="btn-flop px-5 text-xs font-black"
              style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
            >
              Lacak Jejak Lintas Tabel
            </button>
          </form>

          {trace && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 text-xs pt-2">
              <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <strong>1. Transactions ({trace.transactions.length})</strong>
                {trace.transactions.map((t) => (
                  <div key={t.transaction_code} className="mt-1 font-mono-code">
                    {t.transaction_code} | {t.display_status} | {formatIdr(t.amount)}
                  </div>
                ))}
              </div>
              <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <strong>2. Ledger Entries ({trace.ledger_entries.length})</strong>
                {trace.ledger_entries.map((l) => (
                  <div key={l.id} className="mt-1 font-mono-code">
                    {l.entry_type}: {formatIdr(l.amount)}
                  </div>
                ))}
              </div>
              <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <strong>3. Outbox Events ({trace.outbox_events.length})</strong>
                {trace.outbox_events.map((o) => (
                  <div key={o.event_id} className="mt-1 font-mono-code">
                    {o.event_type} ({o.published_at ? 'Published' : 'Pending'})
                  </div>
                ))}
              </div>
              <div className="p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <strong>4. Consumer Dedup L4 ({trace.processed_events.length})</strong>
                {trace.processed_events.map((p, idx) => (
                  <div key={idx} className="mt-1 font-mono-code">
                    {p.consumer_group}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Inquiry Worker Panel */}
          <section className="lg:col-span-5 p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black">Inquiry Worker (PENDING_BANK)</h2>
              <button
                type="button"
                onClick={handleTriggerInquiry}
                className="btn-flop px-3 text-xs font-black"
                style={{ minHeight: '44px', backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                Picu Manual
              </button>
            </div>
            {(inspectorFeed?.pending_bank_transactions.length ?? 0) === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Tidak ada transaksi menggantung PENDING_BANK saat ini.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {inspectorFeed?.pending_bank_transactions.map((p) => (
                  <div key={p.transaction_code} className="p-2.5 flex justify-between" style={{ backgroundColor: 'var(--status-pending-bg)', color: 'var(--status-pending-fg)' }}>
                    <span className="font-mono-code font-bold">{p.transaction_code}</span>
                    <span className="font-bold tabular-nums-idr">{formatIdr(p.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Kafka Dead Letter Queue (DLQ) & Replay SOP */}
          <section className="lg:col-span-7 p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
            <h2 className="text-base font-black">Kafka Dead Letter Queue (flop.payments.dlq.v1)</h2>
            <StateView loading={loading} empty={dlqList.length === 0} emptyTitle="Antrean DLQ bersih" onRetry={loadDlq}>
              <div className="space-y-2.5">
                {dlqList.map((d) => (
                  <div key={d.id} className="p-3 text-xs space-y-2" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-code font-bold">{d.original_topic} | {d.consumer_group}</span>
                      <StatusBadge status={d.status} />
                    </div>
                    <p>{d.error_message} (Retry: {d.retry_count}x)</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Corr: {d.correlation_id}
                      </span>
                      {d.status === 'PENDING_REPLAY' && (
                        <button
                          type="button"
                          onClick={() => handleReplayDlq(d.id)}
                          className="btn-flop px-3 text-xs font-black"
                          style={{ minHeight: '44px', backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
                        >
                          Replay Pesan (SOP)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </StateView>
          </section>
        </div>
      </div>
    </HybridShell>
  );
}

