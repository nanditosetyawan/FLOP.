import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, type ProblemDetails } from '../services/api';

interface ConsentRecord {
  id: string;
  partner_name: string;
  data_scope: string[];
  excluded_scope: string[];
  retention_policy: string;
  status: 'GRANTED' | 'REVOKED';
  granted_at: string;
  revoked_at: string | null;
}

export function ArusModalConsentPage() {
  const { token, showToast } = useFlop();
  const navigate = useNavigate();

  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const loadConsents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const res = await apiRequest<{ consents: ConsentRecord[] }>('/consents/me', { token });
    setLoading(false);
    if (res.ok) setConsents(res.data.consents);
  }, [token]);

  useEffect(() => {
    loadConsents();
  }, [loadConsents]);

  if (!token) {
    return (
      <HybridShell title="Consent UU PDP ArusModal" backTo="/arusmodal">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan"
          emptyDescription="Masuk sebagai Budi UMKM untuk mengelola consent UU PDP."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const activeConsent = consents.find((c) => c.status === 'GRANTED');

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    if (!agreed) return;
    setSubmitting(true);
    const res = await apiRequest<{ consent: ConsentRecord }>('/consents', {
      method: 'POST',
      token,
      body: { partner_name: 'PT BPR Sejahtera Mandiri (Berizin OJK)', agreed: true },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    showToast('Consent UU PDP eksplisit tercatat. Mengarahkan ke Form Pengajuan.', 'success');
    await loadConsents();
    navigate('/arusmodal/apply');
  };

  const handleRevoke = async (id: string) => {
    setProblem(null);
    const res = await apiRequest(`/consents/${id}/revoke`, {
      method: 'POST',
      token,
      body: { reason: 'Pencabutan persetujuan oleh subjek data UMKM' },
    });
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    showToast('Consent dicabut (REVOKED). Permintaan hapus dikirim ke Mitra.', 'info');
    await loadConsents();
  };

  return (
    <HybridShell title="Pusat Consent UU PDP" backTo="/arusmodal">
      <div className="space-y-3.5 text-xs">
        <div className="p-3 space-y-1.5" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
          <h2 className="text-sm font-black">Persetujuan Terpisah UU No. 27/2022 (UU PDP)</h2>
          <p className="leading-relaxed">
            Consent ArusModal terpisah dari syarat penggunaan aplikasi pembayaran FLOP. Anda memegang kendali penuh untuk memberi atau menarik consent kapan saja.
          </p>
        </div>

        <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
          <div>
            <strong>1. Data yang Dibagikan (Hanya Agregat):</strong>
            <ul className="mt-1 list-disc pl-4 space-y-0.5" style={{ color: 'var(--text-muted)' }}>
              <li>Agregat volume bulanan QRIS, Virtual Account, dan Transfer</li>
              <li>Frekuensi transaksi & indeks stabilitas usaha</li>
              <li>Ringkasan omzet & laba sederhana yang Anda input</li>
            </ul>
          </div>
          <div>
            <strong>2. Data yang TIDAK Dibagikan:</strong>
            <p style={{ color: 'var(--text-muted)' }}>Mutasi rekening mentah per baris transaksi dan kontak pihak ketiga.</p>
          </div>
          <div>
            <strong>3. Pihak Penerima & Tujuan:</strong>
            <p style={{ color: 'var(--text-muted)' }}>PT BPR Sejahtera Mandiri (Mitra Berizin OJK) khusus untuk cek SLIK OJK dan keputusan kredit UMKM.</p>
          </div>
          <div>
            <strong>4. Batasan Retensi:</strong>
            <p style={{ color: 'var(--text-muted)' }}>Disimpan selama masa pengajuan/cicilan aktif serta kewajiban retensi audit keuangan yang berlaku.</p>
          </div>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        {!activeConsent ? (
          <form onSubmit={handleGrant} className="space-y-3 p-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)' }}>
            <label htmlFor="uupdp-agree" className="flex items-start gap-2.5 cursor-pointer">
              <input
                id="uupdp-agree"
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0"
              />
              <span className="leading-snug font-bold">
                Saya secara sadar dan terpisah menyetujui pembagian agregat data usaha di atas ke Mitra BPR berizin OJK untuk evaluasi ArusModal.
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate('/arusmodal')}
                className="btn-flop text-xs"
                style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!agreed || submitting}
                className="btn-flop text-xs font-black"
                style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                {submitting ? 'Menyimpan...' : 'Berikan Consent'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3 space-y-2" style={{ backgroundColor: 'var(--status-completed-bg)', color: 'var(--status-completed-fg)', border: '2px solid var(--status-completed-border)' }}>
            <div className="flex items-center justify-between">
              <strong>Consent Aktif Tersedia</strong>
              <StatusBadge status={activeConsent.status} />
            </div>
            <p>Diberikan pada {new Date(activeConsent.granted_at).toLocaleString('id-ID')}.</p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => navigate('/arusmodal/apply')}
                className="btn-flop text-xs font-black"
                style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
              >
                Lanjut Pengajuan
              </button>
              <button
                type="button"
                onClick={() => handleRevoke(activeConsent.id)}
                className="btn-flop text-xs font-black"
                style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
              >
                Tarik Consent (Revoke)
              </button>
            </div>
          </div>
        )}

        <StateView loading={loading} empty={consents.length === 0} emptyTitle="Belum ada riwayat consent">
          <div className="space-y-1.5">
            <h3 className="font-black">Riwayat Log Consent UU PDP</h3>
            {consents.map((c) => (
              <div key={c.id} className="p-2.5 flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                <div>
                  <div className="font-bold">{c.partner_name}</div>
                  <div className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Granted: {new Date(c.granted_at).toLocaleTimeString('id-ID')}
                    {c.revoked_at ? ` | Revoked: ${new Date(c.revoked_at).toLocaleTimeString('id-ID')}` : ''}
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </StateView>
      </div>
    </HybridShell>
  );
}

