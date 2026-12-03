import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import {
  IconGrowth,
  IconQris,
  IconTransfer,
  IconVault,
  IconWallet,
} from '../components/FlopIcons';
import { StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface RecentTx {
  id: string;
  transaction_code: string;
  rail_type: string;
  amount: number;
  display_status: string;
  direction: 'IN' | 'OUT';
  description: string;
  created_at: string;
}

export function DashboardPage() {
  const { token, user, balance, notifications, refreshProfile } = useFlop();
  const navigate = useNavigate();

  const [recentTxs, setRecentTxs] = useState<RecentTx[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    apiRequest<{ wallet: { balance: number } | null; recent_transactions: RecentTx[] }>('/wallets/me', { token }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.ok) {
        setRecentTxs(res.data.recent_transactions);
      } else {
        setError(res.problem);
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  if (!token || !user) {
    return (
      <HybridShell title="Beranda FLOP">
        <StateView
          loading={false}
          empty
          emptyTitle="Anda belum masuk"
          emptyDescription="Pilih salah satu akun seed (Andi atau Budi) untuk mencoba fitur pembayaran dan ArusModal."
          emptyActionLabel="Masuk Akun Demo"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  return (
    <HybridShell title="Beranda FLOP">
      <div className="space-y-4">
        {/* Live Balance Card (Color-blocked design.md style, zero drop-shadow) */}
        <section
          aria-label="Ringkasan Saldo"
          className="p-4"
          style={{
            backgroundColor: '#0E232F',
            color: '#FFFFFF',
            border: '2px solid var(--brand-primary)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-light" style={{ color: '#FBEAE1' }}>
                {user.business_name || user.display_name}
              </p>
              <p className="mt-1 text-2xl font-black tabular-nums-idr">
                {formatIdr(balance)}
              </p>
            </div>
            <button
              type="button"
              onClick={refreshProfile}
              className="btn-flop px-2.5 text-xs font-bold"
              style={{ minHeight: '44px', backgroundColor: '#2F4858', color: '#FFFFFF' }}
            >
              Segarkan
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs" style={{ borderTop: '1px solid #2F4858' }}>
            <span>Status KYC: {user.kyc_status}</span>
            <Link to="/kyc" className="font-bold underline" style={{ color: '#FBEAE1' }}>
              Kelola Profil & Consent
            </Link>
          </div>
        </section>

        {/* Primary Payment Rails Menu */}
        <section aria-label="Menu Layanan Pembayaran">
          <h2 className="mb-2 text-xs font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Layanan Pembayaran & Modal
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Transfer & BI-FAST', to: '/payments/transfer', icon: <IconTransfer />, accent: true },
              { label: 'QRIS', to: '/payments/qris', icon: <IconQris />, accent: false },
              { label: 'Virtual Account', to: '/payments/va', icon: <IconVault />, accent: false },
              { label: 'Top-Up E-Wallet', to: '/payments/ewallet', icon: <IconWallet />, accent: false },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex min-h-[56px] items-center gap-2.5 p-3 text-xs font-black"
                style={{
                  backgroundColor: item.accent ? 'var(--bg-surface-alt)' : 'var(--bg-surface-subtle)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: '2px',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </div>

          <Link
            to="/arusmodal"
            className="mt-2 flex min-h-[54px] items-center justify-between px-3.5 py-2.5 text-xs font-black"
            style={{
              backgroundColor: 'var(--btn-accent-bg)',
              color: 'var(--btn-accent-fg)',
              borderRadius: '2px',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <IconGrowth />
              <span>ArusModal UMKM (Mitra Berizin OJK)</span>
            </span>
            <span>Buka</span>
          </Link>
        </section>

        {/* Quick link to Desktop B2B / Ops Demo */}
        <div className="flex flex-wrap gap-2">
          <Link
            to="/b2b/portal"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center px-3 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Buka Dashboard Merchant B2B
          </Link>
          <Link
            to="/ops/observability"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center px-3 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Console CS / SRE
          </Link>
        </div>

        {/* Notifications from Kafka cg-notification Consumer */}
        <section aria-label="Notifikasi Terbaru">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Notifikasi Asinkron (Kafka Consumer)
            </h2>
            <span className="text-xs font-bold">{notifications.length} item</span>
          </div>
          {notifications.length === 0 ? (
            <p className="p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-muted)' }}>
              Belum ada notifikasi terbaru. Notifikasi masuk otomatis via Outbox {'->'} Kafka setelah transaksi selesai.
            </p>
          ) : (
            <div className="space-y-1.5">
              {notifications.slice(0, 3).map((n) => (
                <div
                  key={n.id}
                  className="p-2.5 text-xs"
                  style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}
                >
                  <div className="font-bold">{n.title}</div>
                  <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent 5 Transactions */}
        <section aria-label="Ringkasan Transaksi Terbaru">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              5 Transaksi Terakhir
            </h2>
            <Link to="/history" className="text-xs font-bold underline" style={{ color: 'var(--text-accent)' }}>
              Lihat Semua
            </Link>
          </div>
          <StateView
            loading={loading}
            error={error}
            empty={recentTxs.length === 0}
            emptyTitle="Belum ada mutasi transaksi"
            emptyDescription="Lakukan transfer pertama Anda untuk mencatat ledger ACID dan outbox event."
            emptyActionLabel="Buat Transfer"
            onEmptyAction={() => navigate('/payments/transfer')}
          >
            <div className="space-y-2">
              {recentTxs.map((tx) => (
                <Link
                  key={tx.id}
                  to={`/payments/result/${tx.transaction_code}`}
                  className="block p-3 text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code font-bold">{tx.transaction_code}</span>
                    <StatusBadge status={tx.display_status} />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate">{tx.description}</span>
                    <span className="font-black tabular-nums-idr shrink-0">
                      {tx.direction === 'OUT' ? '-' : '+'}
                      {formatIdr(tx.amount)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </StateView>
        </section>
      </div>
    </HybridShell>
  );
}

