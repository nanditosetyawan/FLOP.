import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { CorrelationBadge, ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface TxDetail {
  id: string;
  transaction_code: string;
  rail_type: string;
  amount: number;
  status: string;
  display_status: 'COMPLETED' | 'PENDING_BANK' | 'FAILED' | 'REJECTED' | 'REVERSED';
  sender_code: string;
  sender_name: string;
  recipient_label: string;
  external_ref_id: string | null;
  description: string;
  idempotency_key: string;
  correlation_id: string;
  created_at: string;
}

export function TransferResultPage() {
  const { id } = useParams();
  const { token, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [tx, setTx] = useState<TxDetail | null>(null);
  const [ledgerCount, setLedgerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [runningInquiry, setRunningInquiry] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!token || !id) {
      setLoading(false);
      return;
    }
    const res = await apiRequest<{ transaction: TxDetail; ledger_entries: unknown[] }>(`/transfers/${encodeURIComponent(id)}`, {
      token,
    });
    setLoading(false);
    if (res.ok) {
      setTx(res.data.transaction);
      setLedgerCount(res.data.ledger_entries.length);
      setProblem(null);
    } else {
      setProblem(res.problem);
    }
  }, [token, id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Auto-poll every 3s while PENDING_BANK (Tahap P)
  useEffect(() => {
    if (tx?.display_status !== 'PENDING_BANK') return;
    const timer = setInterval(() => {
      loadDetail();
      refreshProfile();
    }, 3000);
    return () => clearInterval(timer);
  }, [tx?.display_status, loadDetail, refreshProfile]);

  const handleInquiryWorker = async () => {
    if (!token || !tx) return;
    setRunningInquiry(true);
    const res = await apiRequest<{ resolved_count: number }>('/ops/inquiry/trigger', {
      method: 'POST',
      token,
      body: { transaction_code: tx.transaction_code },
    });
    setRunningInquiry(false);
    if (res.ok) {
      await loadDetail();
      await refreshProfile();
      showToast('Inquiry Worker memfinalisasi status dari Bank Adapter.', 'success');
    } else {
      setProblem(res.problem);
    }
  };

  const handleTestRetryOrMismatch = async (mismatch: boolean) => {
    if (!token || !tx) return;
    setProblem(null);
    const res = await apiRequest('/transfers', {
      method: 'POST',
      token,
      idempotencyKey: tx.idempotency_key,
      body: {
        rail_type: tx.rail_type === 'BI_FAST' ? 'BI_FAST' : 'INTERNAL',
        recipient_code: 'budi',
        bank_code: 'BCA',
        account_number: '5420019283',
        amount: mismatch ? tx.amount + 5000 : tx.amount,
        description: mismatch ? 'Uji Payload Mismatch 409' : tx.description,
      },
    });
    if (!res.ok) {
      setProblem(res.problem);
      showToast(`RFC 7807 ${res.problem.status}: ${res.problem.code}`, 'error');
    } else {
      showToast(
        res.meta.replayed
          ? `Retry Aman sukses (${res.meta.idempotency_layer}), saldo tidak terdebit ulang.`
          : 'Permintaan diproses.',
        'info',
      );
    }
  };

  if (!token) {
    return (
      <HybridShell title="Status Transaksi" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk terlebih dahulu untuk melihat detail status & Correlation ID transaksi."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  return (
    <HybridShell title="Status & Inquiry Transaksi" backTo="/history">
      <StateView loading={loading} error={tx ? null : problem} empty={!loading && !tx && !problem} emptyTitle="Transaksi tidak ditemukan">
        {tx && (
          <div className="space-y-3.5">
            <section className="p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-code text-xs font-bold">{tx.transaction_code}</span>
                <StatusBadge status={tx.display_status} />
              </div>
              <div className="text-2xl font-black tabular-nums-idr">{formatIdr(tx.amount)}</div>
              <p className="text-xs leading-relaxed">
                {tx.display_status === 'COMPLETED' && 'Dana telah masuk ke rekening tujuan dan tercatat final di ledger ACID.'}
                {tx.display_status === 'PENDING_BANK' &&
                  'Menunggu konfirmasi bank (HTTP 202 Accepted). Saldo tidak dipotong ganda; Inquiry Worker akan memverifikasi via external_ref_id.'}
                {tx.display_status === 'REVERSED' &&
                  'Transaksi gagal di bank dan dana telah dikembalikan ke saldo pengirim melalui REVERSAL_CREDIT.'}
                {(tx.display_status === 'FAILED' || tx.display_status === 'REJECTED') &&
                  'Transaksi ditolak/gagal sebelum settlement; dana dikembalikan ke pengirim.'}
              </p>
            </section>

            {problem && <ProblemAlert problem={problem} />}

            {tx.display_status === 'PENDING_BANK' && (
              <button
                type="button"
                disabled={runningInquiry}
                onClick={handleInquiryWorker}
                className="btn-flop w-full text-xs font-black"
                style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                {runningInquiry ? 'Menjalankan Inquiry Worker...' : 'Jalankan Inquiry Worker Sekarang'}
              </button>
            )}

            <dl className="p-3 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
              <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Rail</dt><dd className="font-bold">{tx.rail_type}</dd></div>
              <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Pengirim</dt><dd className="font-bold">{tx.sender_name}</dd></div>
              <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Tujuan</dt><dd className="font-bold">{tx.recipient_label}</dd></div>
              <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Idempotency-Key</dt><dd className="font-mono-code">{tx.idempotency_key}</dd></div>
              {tx.external_ref_id && (
                <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>External Ref (L3)</dt><dd className="font-mono-code">{tx.external_ref_id}</dd></div>
              )}
              <div className="flex justify-between gap-2"><dt style={{ color: 'var(--text-muted)' }}>Entri Ledger ACID</dt><dd className="font-bold">{ledgerCount} baris</dd></div>
            </dl>

            <CorrelationBadge correlationId={tx.correlation_id} />

            {/* Direct Idempotency Demonstration Actions */}
            {(tx.rail_type === 'INTERNAL' || tx.rail_type === 'BI_FAST') && (
              <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)' }}>
                <div className="text-xs font-black">Uji Idempotency Lapis 1 & 2 pada Transaksi Ini</div>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTestRetryOrMismatch(false)}
                    className="btn-flop px-3 text-xs"
                    style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
                  >
                    Uji Retry Aman (Replay 201 Tanpa Debet Ulang)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestRetryOrMismatch(true)}
                    className="btn-flop px-3 text-xs"
                    style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                  >
                    Uji Payload Mismatch (Harus 409 RFC 7807)
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/payments/transfer"
                className="btn-flop inline-flex items-center justify-center text-xs"
                style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
              >
                Transfer Baru
              </Link>
              <Link
                to={`/ops/observability?corr=${encodeURIComponent(tx.correlation_id)}`}
                className="btn-flop inline-flex items-center justify-center text-xs"
                style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
              >
                Lacak di SRE Console
              </Link>
            </div>
          </div>
        )}
      </StateView>
    </HybridShell>
  );
}

