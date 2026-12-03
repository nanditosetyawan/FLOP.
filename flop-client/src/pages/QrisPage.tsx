import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface QrisItem {
  id: string;
  qr_string: string;
  merchant_name: string;
  amount: number | null;
  status: string;
}

function QrisMatrixSvg({ code }: { code: string }) {
  // Deterministic geometric QR matrix visual derived from code string (no external image needed)
  const cells: boolean[] = [];
  let seed = 0;
  for (let i = 0; i < code.length; i++) seed = (seed * 31 + code.charCodeAt(i)) % 999983;
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const isCorner = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      cells.push(isCorner || seed % 2 === 0);
    }
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 110 110" className="h-36 w-36 bg-white p-2 border-2 border-[#0E232F]">
      {cells.map((filled, idx) =>
        filled ? (
          <rect key={idx} x={(idx % 11) * 10} y={Math.floor(idx / 11) * 10} width="9" height="9" fill="#0E232F" />
        ) : null,
      )}
    </svg>
  );
}

export function QrisPage() {
  const { token, balance, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'pay' | 'generate'>('pay');
  const [qrisList, setQrisList] = useState<QrisItem[]>([]);
  const [qrString, setQrString] = useState('ID.CO.FLOP.QRIS.KOPINUSANTARA.002');
  const [payAmount, setPayAmount] = useState('60000');
  const [genAmount, setGenAmount] = useState('35000');
  const [generatedQr, setGeneratedQr] = useState<QrisItem | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const loadQris = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    const res = await apiRequest<{ qris_codes: QrisItem[] }>('/qris/active', { token });
    setLoadingList(false);
    if (res.ok) setQrisList(res.data.qris_codes);
  }, [token]);

  useEffect(() => {
    loadQris();
  }, [loadQris]);

  if (!token) {
    return (
      <HybridShell title="QRIS Payment" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk terlebih dahulu untuk membayar atau membuat kode QRIS."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ transaction: { transaction_code: string } }>('/qris/pay', {
      method: 'POST',
      token,
      idempotencyKey: `qris-${crypto.randomUUID().slice(0, 8)}`,
      body: { qr_string: qrString, amount: Number(payAmount) },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    await refreshProfile();
    showToast('Pembayaran QRIS berhasil diproses via Adapter/ACL.', 'success');
    navigate(`/payments/result/${res.data.transaction.transaction_code}`);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest<{ qris: QrisItem }>('/qris/generate', {
      method: 'POST',
      token,
      body: { amount: genAmount ? Number(genAmount) : null },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    setGeneratedQr(res.data.qris);
    await loadQris();
    showToast('QRIS Merchant berhasil diterbitkan.', 'success');
  };

  return (
    <HybridShell title="QRIS FLOP" backTo="/dashboard">
      <div className="space-y-3.5">
        <div className="flex justify-between p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <span className="font-bold">Saldo Aktif</span>
          <span className="font-black tabular-nums-idr">{formatIdr(balance)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pay'}
            onClick={() => { setTab('pay'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: tab === 'pay' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: tab === 'pay' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Bayar QRIS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'generate'}
            onClick={() => { setTab('generate'); setProblem(null); }}
            className="btn-flop text-xs"
            style={{
              backgroundColor: tab === 'generate' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: tab === 'generate' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Buat QRIS Merchant
          </button>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        {tab === 'pay' ? (
          <div className="space-y-3">
            <form onSubmit={handlePay} className="space-y-3">
              <div>
                <label htmlFor="qris-code" className="block text-xs font-bold mb-1">
                  String Kode QRIS (atau pilih di bawah)
                </label>
                <input
                  id="qris-code"
                  type="text"
                  value={qrString}
                  onChange={(e) => setQrString(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-xs font-mono-code"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="qris-amount" className="block text-xs font-bold mb-1">
                  Nominal Pembayaran (IDR)
                </label>
                <input
                  id="qris-amount"
                  type="number"
                  min={1000}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-flop w-full text-sm font-black"
                style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                {submitting ? 'Memproses QRIS...' : 'Bayar QRIS Sekarang'}
              </button>
            </form>

            <div>
              <h3 className="text-xs font-bold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Daftar QRIS Merchant Simulasi (Klik untuk isi cepat)
              </h3>
              <StateView loading={loadingList} empty={qrisList.length === 0} emptyTitle="Belum ada QRIS aktif">
                <div className="space-y-1.5">
                  {qrisList.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setQrString(q.qr_string);
                        if (q.amount) setPayAmount(String(q.amount));
                      }}
                      className="w-full p-2.5 text-left text-xs"
                      style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{q.merchant_name}</span>
                        <StatusBadge status={q.status} />
                      </div>
                      <div className="mt-1 flex justify-between font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <span className="truncate">{q.qr_string}</span>
                        <span>{q.amount ? formatIdr(q.amount) : 'Dinamis'}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </StateView>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <form onSubmit={handleGenerate} className="space-y-3">
              <div>
                <label htmlFor="qris-gen-amount" className="block text-xs font-bold mb-1">
                  Nominal Tagihan QRIS (IDR)
                </label>
                <input
                  id="qris-gen-amount"
                  type="number"
                  min={1000}
                  value={genAmount}
                  onChange={(e) => setGenAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-flop w-full text-sm font-black"
                style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
              >
                {submitting ? 'Membuat QRIS...' : 'Generate QRIS Merchant'}
              </button>
            </form>

            {generatedQr && (
              <div className="flex flex-col items-center gap-2 p-4 text-center" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
                <QrisMatrixSvg code={generatedQr.qr_string} />
                <div className="text-xs font-black">{generatedQr.merchant_name}</div>
                <div className="font-mono-code text-[11px] break-all">{generatedQr.qr_string}</div>
                {generatedQr.amount && <div className="text-sm font-black tabular-nums-idr">{formatIdr(generatedQr.amount)}</div>}
              </div>
            )}
          </div>
        )}
      </div>
    </HybridShell>
  );
}

