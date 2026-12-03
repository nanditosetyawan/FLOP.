import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface TxItem {
  id: string;
  transaction_code: string;
  rail_type: string;
  amount: number;
  display_status: string;
  recipient_label: string;
  description: string;
  correlation_id: string;
  created_at: string;
}

const STATUS_FILTERS = ['ALL', 'COMPLETED', 'PENDING_BANK', 'FAILED', 'REJECTED', 'REVERSED'] as const;

export function HistoryPage() {
  const { token } = useFlop();
  const navigate = useNavigate();

  const [items, setItems] = useState<TxItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [railFilter, setRailFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);

  const loadHistory = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    const res = await apiRequest<{ items: TxItem[] }>(
      `/transfers?page=${page}&limit=8&status=${statusFilter}&rail_type=${railFilter}`,
      { token },
    );
    setLoading(false);
    if (res.ok) {
      setItems(res.data.items);
      setTotalPages(res.meta.pagination?.total_pages ?? 1);
    } else {
      setError(res.problem);
    }
  }, [token, page, statusFilter, railFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (!token) {
    return (
      <HybridShell title="Riwayat Transaksi">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk ke akun demo untuk meninjau riwayat mutasi & filter 5 status resmi."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  return (
    <HybridShell title="Riwayat Transaksi">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="hist-status" className="block text-[11px] font-bold mb-1">
              Filter Status (5 Resmi)
            </label>
            <select
              id="hist-status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="w-full min-h-[44px] px-2 text-xs font-bold"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'Semua Status' : s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hist-rail" className="block text-[11px] font-bold mb-1">
              Filter Rail
            </label>
            <select
              id="hist-rail"
              value={railFilter}
              onChange={(e) => { setRailFilter(e.target.value); setPage(1); }}
              className="w-full min-h-[44px] px-2 text-xs font-bold"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            >
              <option value="ALL">Semua Rail</option>
              <option value="INTERNAL">Internal</option>
              <option value="BI_FAST">BI-FAST</option>
              <option value="QRIS">QRIS</option>
              <option value="VIRTUAL_ACCOUNT">Virtual Account</option>
              <option value="EWALLET_TOPUP">Top-Up E-Wallet</option>
              <option value="ARUSMODAL_DISBURSEMENT">Pencairan ArusModal</option>
              <option value="ARUSMODAL_REPAYMENT">Cicilan ArusModal</option>
            </select>
          </div>
        </div>

        <StateView
          loading={loading}
          error={error}
          empty={items.length === 0}
          emptyTitle="Tidak ada transaksi untuk filter ini"
          emptyDescription="Coba ubah filter status/rail atau buat transaksi baru."
          emptyActionLabel="Reset Filter"
          onEmptyAction={() => { setStatusFilter('ALL'); setRailFilter('ALL'); setPage(1); }}
          onRetry={loadHistory}
        >
          <div className="space-y-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/payments/result/${item.transaction_code}`)}
                className="w-full p-3 text-left text-xs"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code font-bold">{item.transaction_code}</span>
                  <StatusBadge status={item.display_status} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-bold">{item.rail_type} {'->'} {item.recipient_label}</span>
                  <span className="font-black tabular-nums-idr">{formatIdr(item.amount)}</span>
                </div>
                <div className="mt-1 font-mono-code text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  Corr: {item.correlation_id}
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-flop px-3"
              style={{ minHeight: '44px', backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
            >
              Sebelumnya
            </button>
            <span className="font-bold">Halaman {page} / {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-flop px-3"
              style={{ minHeight: '44px', backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
            >
              Berikutnya
            </button>
          </div>
        </StateView>
      </div>
    </HybridShell>
  );
}

