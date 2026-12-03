import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface MerchantData {
  merchant: {
    merchant_code: string;
    business_name: string;
    api_key_masked: string;
    rate_limit_rpm: number;
    requests_this_minute: number;
    webhook_url: string;
    webhook_secret_masked: string;
    status: string;
  } | null;
  wallet_balance: number;
  merchant_transactions: Array<{
    id: string;
    transaction_code: string;
    rail_type: string;
    amount: number;
    display_status: string;
    correlation_id: string;
    created_at: string;
  }>;
  webhook_deliveries: Array<{
    id: string;
    event_type: string;
    webhook_url: string;
    signature_hmac: string;
    http_status: number;
    delivered_at: string;
  }>;
}

export function B2bPortalPage() {
  const { token, user, loginAs, showToast } = useFlop();

  const [data, setData] = useState<MerchantData | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);

  const [bizName, setBizName] = useState('PT Kopi Nusantara Sejahtera');
  const [webhookUrl, setWebhookUrl] = useState('http://localhost:4000/mock-merchant/webhook');
  const [rpmQuota, setRpmQuota] = useState('60');

  const isMerchant = user?.role === 'MERCHANT_B2B';

  const loadMerchant = useCallback(async () => {
    if (!token || !isMerchant) return;
    setLoading(true);
    const res = await apiRequest<MerchantData>('/b2b/merchants/me', { token });
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      if (res.data.merchant) {
        setBizName(res.data.merchant.business_name);
        setWebhookUrl(res.data.merchant.webhook_url);
        setRpmQuota(String(res.data.merchant.rate_limit_rpm));
      }
      setProblem(null);
    } else {
      setProblem(res.problem);
    }
  }, [token, isMerchant]);

  useEffect(() => {
    loadMerchant();
  }, [loadMerchant]);

  if (!token || !isMerchant) {
    return (
      <HybridShell title="Portal Merchant B2B">
        <StateView
          loading={false}
          empty
          emptyTitle="Akses Khusus Role MERCHANT_B2B"
          emptyDescription="Masuk sebagai akun seed merchant_kopi (MRC001) untuk mengelola API Key tersamarkan, kuota RPM Kong Gateway, dan webhook HMAC."
          emptyActionLabel="Masuk Cepat sebagai merchant_kopi"
          onEmptyAction={async () => {
            const res = await loginAs('merchant_kopi');
            if (res.ok) showToast('Masuk sebagai Merchant Kopi Nusantara B2B.', 'success');
          }}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const handleOnboardUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest('/b2b/merchants/onboard', {
      method: 'POST',
      token,
      body: { business_name: bizName, webhook_url: webhookUrl, rate_limit_rpm: Number(rpmQuota) },
    });
    if (res.ok) {
      showToast('Konfigurasi Merchant B2B & kuota rate limit disimpan.', 'success');
      await loadMerchant();
    } else {
      setProblem(res.problem);
    }
  };

  const handleRotateKey = async () => {
    const res = await apiRequest<{ one_time_raw_api_key: string }>('/b2b/merchants/api-keys', {
      method: 'POST',
      token,
      body: {},
    });
    if (res.ok) {
      setOneTimeKey(res.data.one_time_raw_api_key);
      showToast('API Key baru dibuat. Salin sekarang sebelum ditutup.', 'info');
      await loadMerchant();
    } else {
      setProblem(res.problem);
    }
  };

  const handleTestWebhook = async () => {
    const res = await apiRequest('/b2b/webhooks/test', {
      method: 'POST',
      token,
      body: { event_type: 'VA_PAID' },
    });
    if (res.ok) {
      showToast('Webhook bertanda tangan HMAC-SHA256 terkirim.', 'success');
      await loadMerchant();
    } else {
      setProblem(res.problem);
    }
  };

  return (
    <HybridShell title="Dashboard Merchant B2B">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5" style={{ backgroundColor: '#0E232F', color: '#FFFFFF', border: '2px solid #F23A50' }}>
          <div>
            <p className="text-xs uppercase tracking-wider" style={{ color: '#FBEAE1' }}>
              Phase 3A - API B2B Merchant (/api/v1) | Mode B Desktop
            </p>
            <h1 className="mt-1 text-2xl font-black">{data?.merchant?.business_name || 'Portal Merchant B2B'}</h1>
            <p className="mt-1 text-sm tabular-nums-idr" style={{ color: '#F7F6F3' }}>
              Saldo Settlement Merchant: <strong>{formatIdr(data?.wallet_balance ?? 0)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/b2b/sandbox"
              className="btn-flop inline-flex items-center px-4 text-xs font-black"
              style={{ backgroundColor: '#FBEAE1', color: '#0E232F' }}
            >
              Buka B2B API Sandbox
            </Link>
            <button
              type="button"
              onClick={handleRotateKey}
              className="btn-flop px-4 text-xs font-black"
              style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
            >
              Terbitkan API Key Baru
            </button>
          </div>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        {oneTimeKey && (
          <div role="status" className="p-4 space-y-2" style={{ backgroundColor: 'var(--status-pending-bg)', color: 'var(--status-pending-fg)', border: '2px solid var(--status-pending-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm">Raw API Key Sekali Tampil (Simpan Sekarang)</strong>
              <button
                type="button"
                onClick={() => setOneTimeKey(null)}
                className="btn-flop px-3 text-xs"
                style={{ minHeight: '44px', backgroundColor: '#0E232F', color: '#FFFFFF' }}
              >
                Tutup Key
              </button>
            </div>
            <p className="font-mono-code text-sm font-bold break-all">{oneTimeKey}</p>
            <p className="text-xs">
              Setelah ditutup, DOM hanya menampilkan potongan tersamarkan dan server hanya menyimpan hash SHA-256.
            </p>
          </div>
        )}

        <StateView loading={loading} onRetry={loadMerchant}>
          {data?.merchant && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Credentials & Kong Rate Limit Status */}
              <div className="lg:col-span-5 space-y-4">
                <section className="p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '2px solid var(--border-strong)' }}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black">Status API & Keamanan Secret</h2>
                    <StatusBadge status={data.merchant.status} />
                  </div>
                  <dl className="space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt style={{ color: 'var(--text-muted)' }}>Kode Merchant</dt>
                      <dd className="font-mono-code font-bold">{data.merchant.merchant_code}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt style={{ color: 'var(--text-muted)' }}>API Key Tersamarkan</dt>
                      <dd className="font-mono-code font-bold">{data.merchant.api_key_masked}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt style={{ color: 'var(--text-muted)' }}>Webhook Secret</dt>
                      <dd className="font-mono-code font-bold">{data.merchant.webhook_secret_masked}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt style={{ color: 'var(--text-muted)' }}>Pemakaian Rate Limit</dt>
                      <dd className="font-bold tabular-nums-idr">
                        {data.merchant.requests_this_minute} / {data.merchant.rate_limit_rpm} RPM
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <h2 className="text-base font-black">Onboarding & Konfigurasi Webhook</h2>
                  <form onSubmit={handleOnboardUpdate} className="space-y-3 text-xs">
                    <div>
                      <label htmlFor="b2b-biz" className="block font-bold mb-1">Nama Bisnis</label>
                      <input
                        id="b2b-biz"
                        type="text"
                        value={bizName}
                        onChange={(e) => setBizName(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 text-sm"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="b2b-wh" className="block font-bold mb-1">Webhook Endpoint URL</label>
                      <input
                        id="b2b-wh"
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 text-xs font-mono-code"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="b2b-rpm" className="block font-bold mb-1">Kuota Rate Limit Kong (RPM)</label>
                      <input
                        id="b2b-rpm"
                        type="number"
                        min={5}
                        max={1000}
                        value={rpmQuota}
                        onChange={(e) => setRpmQuota(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 text-sm tabular-nums-idr"
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="submit"
                        className="btn-flop text-xs font-black"
                        style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
                      >
                        Simpan Konfigurasi
                      </button>
                      <button
                        type="button"
                        onClick={handleTestWebhook}
                        className="btn-flop text-xs font-black"
                        style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
                      >
                        Uji Kirim Webhook
                      </button>
                    </div>
                  </form>
                </section>
              </div>

              {/* Right: Merchant Transactions Table + Webhook Deliveries */}
              <div className="lg:col-span-7 space-y-4">
                <section className="p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <h2 className="text-base font-black">Tabel Transaksi Merchant Terbaru</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr style={{ borderBottom: '2px solid var(--border-strong)' }}>
                          <th className="py-2 pr-3 font-black">Kode Transaksi</th>
                          <th className="py-2 pr-3 font-black">Rail</th>
                          <th className="py-2 pr-3 font-black">Nominal</th>
                          <th className="py-2 pr-3 font-black">Status</th>
                          <th className="py-2 font-black">Correlation ID</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.merchant_transactions.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-4" style={{ color: 'var(--text-muted)' }}>
                              Belum ada transaksi merchant.
                            </td>
                          </tr>
                        ) : (
                          data.merchant_transactions.map((t) => (
                            <tr key={t.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td className="py-2.5 pr-3 font-mono-code font-bold">{t.transaction_code}</td>
                              <td className="py-2.5 pr-3">{t.rail_type}</td>
                              <td className="py-2.5 pr-3 font-bold tabular-nums-idr">{formatIdr(t.amount)}</td>
                              <td className="py-2.5 pr-3"><StatusBadge status={t.display_status} /></td>
                              <td className="py-2.5 font-mono-code">{t.correlation_id.slice(0, 12)}...</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
                  <h2 className="text-base font-black">Log Pengiriman Webhook (HMAC-SHA256)</h2>
                  {data.webhook_deliveries.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Belum ada pengiriman webhook. Klik "Uji Kirim Webhook" untuk mengetes tanda tangan X-Flop-Signature.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.webhook_deliveries.map((w) => (
                        <div key={w.id} className="p-2.5 text-xs flex flex-wrap items-center justify-between gap-2" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                          <div>
                            <strong>{w.event_type}</strong> {'->'} <span className="font-mono-code">{w.webhook_url}</span>
                            <div className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              X-Flop-Signature: {w.signature_hmac}
                            </div>
                          </div>
                          <span className="font-mono-code font-bold">HTTP {w.http_status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </StateView>
      </div>
    </HybridShell>
  );
}

