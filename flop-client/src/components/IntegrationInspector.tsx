import { useState } from 'react';
import { useFlop } from '../context/FlopContext';
import { apiRequest } from '../services/api';
import { IconTrace } from './FlopIcons';

const ROUTE_PHASE_META: Array<{ match: string; phase: string; pipeline: string }> = [
  { match: '/login', phase: 'Phase 0 (Bulan 1-2): Foundation', pipeline: 'Client -> Kong Gateway -> Auth JWT -> Mock DB' },
  { match: '/kyc', phase: 'Phase 0 + UU PDP', pipeline: 'Client -> Kong -> KYC ACL Adapter -> Mock Vendor' },
  { match: '/dashboard', phase: 'Phase 1-3 Hub', pipeline: 'Wallet Ledger + Outbox Notifications' },
  { match: '/payments/transfer', phase: 'Phase 1 (Bulan 3-6): Core Idempotency', pipeline: 'Kong -> Orchestrator -> L1 Redis / L2 DB -> L3 Bank ACL' },
  { match: '/payments/result', phase: 'Phase 1-2: Inquiry & RFC 7807', pipeline: 'State Machine + Inquiry Worker -> Outbox -> Kafka' },
  { match: '/payments', phase: 'Phase 1: Multi-Rail Payment', pipeline: 'Kong -> Orchestrator -> ACL -> Outbox -> Kafka' },
  { match: '/history', phase: 'Phase 1-2: Audit Trail', pipeline: 'GET /v1/transfers + X-Correlation-ID Trace' },
  { match: '/arusmodal', phase: 'Phase 3 (Bulan 10-12): ArusModal UU PDP', pipeline: 'Analytics Store -> UU PDP Consent -> Mitra OJK SLIK' },
  { match: '/b2b', phase: 'Phase 3: API B2B Merchant', pipeline: 'Kong API-Key + Rate Limit -> HMAC Webhook' },
  { match: '/partner', phase: 'Phase 3: Mitra BPR OJK', pipeline: 'Consented Aggregate -> SLIK OJK -> Rail Pencairan FLOP' },
  { match: '/ops', phase: 'Phase 1-2: Ops & SRE Observability', pipeline: 'Correlation Trace + Inquiry Worker + Kafka DLQ Replay' },
];

export function IntegrationInspector({ pathname, compact }: { pathname: string; compact?: boolean }) {
  const { token, httpTraces, inspectorFeed, refreshInspectorFeed, refreshProfile, showToast } = useFlop();
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [busyToggle, setBusyToggle] = useState(false);

  const meta = ROUTE_PHASE_META.find((r) => pathname.startsWith(r.match)) ?? {
    phase: 'Enterprise Architecture',
    pipeline: 'Kong -> Orchestrator -> Outbox -> Kafka',
  };

  const selectedTrace = httpTraces.find((t) => t.id === selectedTraceId) ?? httpTraces[0] ?? null;

  const toggleSimulation = async (payload: { redis_down?: boolean; bank_mode?: 'NORMAL' | 'TIMEOUT' | 'DOWN'; reset_circuit_breaker?: boolean }) => {
    if (!token) {
      showToast('Masuk ke akun terlebih dahulu untuk mengubah mode chaos simulator.', 'error');
      return;
    }
    setBusyToggle(true);
    const res = await apiRequest('/ops/simulation/toggle', {
      method: 'POST',
      token,
      body: payload,
    });
    setBusyToggle(false);
    if (res.ok) {
      await refreshInspectorFeed();
      showToast('Konfigurasi simulasi infrastruktur diperbarui.', 'info');
    } else {
      showToast(res.problem.detail, 'error');
    }
  };

  const triggerInquiry = async () => {
    if (!token) {
      showToast('Masuk terlebih dahulu untuk memicu Inquiry Worker.', 'error');
      return;
    }
    const res = await apiRequest<{ resolved_count: number }>('/ops/inquiry/trigger', {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) {
      await refreshProfile();
      showToast(`Inquiry Worker menyelesaikan ${res.data.resolved_count} transaksi PENDING_BANK.`, 'success');
    }
  };

  return (
    <aside
      aria-label="Integration & Architecture Inspector"
      className="flex flex-col gap-3 p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        border: '2px solid var(--border-strong)',
        maxHeight: compact ? 'none' : 'calc(100dvh - 116px)',
        overflowY: 'auto',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2" style={{ borderBottom: '2px solid var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          <IconTrace className="h-5 w-5" />
          <div>
            <h2 className="text-sm font-black tracking-tight">Integration & Architecture Inspector</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {meta.phase}
            </p>
          </div>
        </div>
        <span
          className="px-2 py-0.5 text-xs font-bold"
          style={{ backgroundColor: 'var(--brand-canvas)', color: '#FFFFFF' }}
        >
          Mock DB Tunggal
        </span>
      </div>

      <div className="px-3 py-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}>
        <span className="font-bold">Alur Komponen Aktif: </span>
        <span className="font-mono-code">{meta.pipeline}</span>
      </div>

      {/* 4-Layer Idempotency & Outbox Live Counters */}
      {inspectorFeed && (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div className="font-bold" style={{ color: 'var(--text-muted)' }}>Lapis 1 & 2 Idempotency</div>
            <div className="mt-1 tabular-nums-idr font-black">
              Redis: {inspectorFeed.simulation_flags.redis_down ? 'OFFLINE (Fallback L2)' : `${inspectorFeed.idempotency_summary.redis_entries} key`}
            </div>
            <div className="tabular-nums-idr">Mock DB Records: {inspectorFeed.idempotency_summary.mock_db_records}</div>
          </div>
          <div className="p-2.5" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div className="font-bold" style={{ color: 'var(--text-muted)' }}>Outbox, Kafka L4 & DLQ</div>
            <div className="mt-1 tabular-nums-idr font-black">
              Outbox: {inspectorFeed.outbox_and_kafka.total_outbox} | L4: {inspectorFeed.outbox_and_kafka.processed_events_l4}
            </div>
            <div className="tabular-nums-idr">
              DLQ Pending: {inspectorFeed.outbox_and_kafka.dlq_pending} | CB: {inspectorFeed.simulation_flags.circuit_breaker.state}
            </div>
          </div>
        </div>
      )}

      {/* Chaos & Worker Simulation Controls */}
      <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
        <div className="text-xs font-bold">Kontrol Simulasi Chaos & Worker (Backend)</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyToggle}
            onClick={() => toggleSimulation({ redis_down: !(inspectorFeed?.simulation_flags.redis_down ?? false) })}
            className="btn-flop px-2.5 py-1 text-xs"
            style={{
              minHeight: '44px',
              backgroundColor: inspectorFeed?.simulation_flags.redis_down ? 'var(--btn-accent-bg)' : 'var(--btn-secondary-bg)',
              color: inspectorFeed?.simulation_flags.redis_down ? 'var(--btn-accent-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            {inspectorFeed?.simulation_flags.redis_down ? 'Redis: MATI (Fallback L2)' : 'Matikan Redis (Uji Fallback L2)'}
          </button>

          <button
            type="button"
            disabled={busyToggle}
            onClick={() =>
              toggleSimulation({
                bank_mode: inspectorFeed?.simulation_flags.bank_mode === 'TIMEOUT' ? 'NORMAL' : 'TIMEOUT',
              })
            }
            className="btn-flop px-2.5 py-1 text-xs"
            style={{
              minHeight: '44px',
              backgroundColor:
                inspectorFeed?.simulation_flags.bank_mode === 'TIMEOUT' ? 'var(--btn-accent-bg)' : 'var(--btn-secondary-bg)',
              color:
                inspectorFeed?.simulation_flags.bank_mode === 'TIMEOUT' ? 'var(--btn-accent-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Bank Mode: {inspectorFeed?.simulation_flags.bank_mode ?? 'NORMAL'}
          </button>

          <button
            type="button"
            onClick={triggerInquiry}
            className="btn-flop px-2.5 py-1 text-xs"
            style={{
              minHeight: '44px',
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-fg)',
            }}
          >
            Jalankan Inquiry Worker ({inspectorFeed?.pending_bank_transactions.length ?? 0})
          </button>
        </div>
      </div>

      {/* Live HTTP Request / Response Trace */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-bold">HTTP Trace Terbaru ({httpTraces.length})</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Klik baris untuk JSON</span>
        </div>
        {httpTraces.length === 0 ? (
          <div className="p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}>
            Belum ada panggilan API pada sesi browser ini. Klik Login atau lakukan transaksi untuk melihat header Kong, Idempotency-Key, dan JSON RFC 7807.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {httpTraces.map((tr) => {
              const active = selectedTrace?.id === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => setSelectedTraceId(tr.id)}
                  className="w-full text-left px-2.5 py-2 text-xs"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface-alt)' : 'var(--bg-surface-subtle)',
                    border: active ? '2px solid var(--brand-primary)' : '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-code font-bold">
                    <span>
                      {tr.method} {tr.url.replace('/api/v1', '')}
                    </span>
                    <span>
                      {tr.status} ({tr.durationMs}ms)
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>Corr: {tr.correlationId.slice(0, 8)}</span>
                    {tr.idempotencyKey && <span>Key: {tr.idempotencyKey}</span>}
                    {tr.replayed && (
                      <span className="px-1 font-bold" style={{ backgroundColor: 'var(--status-completed-bg)', color: 'var(--status-completed-fg)' }}>
                        REPLAYED ({tr.idempotencyLayer})
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedTrace && (
        <div>
          <div className="mb-1 flex items-center justify-between text-xs font-bold">
            <span>Payload JSON ({selectedTrace.status})</span>
            <span className="font-mono-code">{selectedTrace.correlationId}</span>
          </div>
          <pre
            className="font-mono-code text-[11px] leading-relaxed p-2.5 overflow-x-auto max-h-48"
            style={{
              backgroundColor: '#0E232F',
              color: '#F7F6F3',
              border: '1px solid var(--border-strong)',
            }}
          >
            {JSON.stringify(selectedTrace.responseBody, null, 2)}
          </pre>
        </div>
      )}
    </aside>
  );
}

