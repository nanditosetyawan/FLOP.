import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ProblemAlert, StateView, StatusBadge } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, type ProblemDetails } from '../services/api';

interface ConsentItem {
  id: string;
  partner_name: string;
  status: 'GRANTED' | 'REVOKED';
  granted_at: string;
  revoked_at: string | null;
}

export function KycProfilePage() {
  const { token, user, logout, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.display_name || '');
  const [nikLast4, setNikLast4] = useState('0001');
  const [docRef, setDocRef] = useState('SIM-KTP-DEMO-01');
  const [submitting, setSubmitting] = useState(false);
  const [consents, setConsents] = useState<ConsentItem[]>([]);
  const [loadingConsents, setLoadingConsents] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);

  const loadConsents = useCallback(async () => {
    if (!token) return;
    setLoadingConsents(true);
    const res = await apiRequest<{ consents: ConsentItem[] }>('/consents/me', { token });
    setLoadingConsents(false);
    if (res.ok) setConsents(res.data.consents);
  }, [token]);

  useEffect(() => {
    if (user?.display_name) setFullName(user.display_name);
    loadConsents();
  }, [user?.display_name, loadConsents]);

  if (!token || !user) {
    return (
      <HybridShell title="Profil, KYC & Consent">
        <StateView
          loading={false}
          empty
          emptyTitle="Sesi belum aktif"
          emptyDescription="Masuk terlebih dahulu untuk melihat profil PII ter-masking, status KYC, dan manajemen consent UU PDP."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const submitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setSubmitting(true);
    const res = await apiRequest('/kyc/verify', {
      method: 'POST',
      token,
      body: { full_name: fullName, nik_last4: nikLast4, document_type: 'KTP', document_ref: docRef },
    });
    setSubmitting(false);
    if (!res.ok) {
      setProblem(res.problem);
      return;
    }
    await refreshProfile();
    showToast('Verifikasi KYC lewat Vendor Adapter/ACL selesai.', 'success');
  };

  const revokeConsent = async (consentId: string) => {
    const res = await apiRequest(`/consents/${consentId}/revoke`, {
      method: 'POST',
      token,
      body: { reason: 'Dicabut dari menu Profil (UU PDP No. 27/2022)' },
    });
    if (res.ok) {
      showToast('Consent dicabut (REVOKED). Pengajuan baru kini diblokir.', 'info');
      await loadConsents();
    } else {
      setProblem(res.problem);
    }
  };

  return (
    <HybridShell title="Profil, KYC & UU PDP">
      <div className="space-y-4">
        <section className="p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black">{user.display_name}</h2>
              <p className="text-xs font-mono-code" style={{ color: 'var(--text-muted)' }}>
                {user.user_code} | {user.role}
              </p>
            </div>
            <StatusBadge status={user.kyc_status} />
          </div>
          <dl className="grid grid-cols-2 gap-2 pt-2 text-xs" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <div>
              <dt className="font-bold" style={{ color: 'var(--text-muted)' }}>NIK (PII Masked)</dt>
              <dd className="font-mono-code font-bold">{user.nik_masked}</dd>
            </div>
            <div>
              <dt className="font-bold" style={{ color: 'var(--text-muted)' }}>No. HP (Masked)</dt>
              <dd className="font-mono-code font-bold">{user.phone_masked}</dd>
            </div>
          </dl>
        </section>

        {problem && <ProblemAlert problem={problem} />}

        {/* KYC Adapter / ACL Form */}
        <section className="p-3.5 space-y-3" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)' }}>
          <div>
            <h3 className="text-sm font-black">Verifikasi KYC (Vendor ACL Adapter)</h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Gunakan 4 digit akhir <span className="font-mono-code font-bold">0000</span> untuk simulasi penolakan KYC vendor.
            </p>
          </div>
          <form onSubmit={submitKyc} className="space-y-2.5">
            <div>
              <label htmlFor="kyc-fullname" className="block text-xs font-bold mb-1">
                Nama Sesuai KTP
              </label>
              <input
                id="kyc-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="kyc-nik4" className="block text-xs font-bold mb-1">
                  4 Digit Akhir NIK
                </label>
                <input
                  id="kyc-nik4"
                  type="text"
                  maxLength={4}
                  value={nikLast4}
                  onChange={(e) => setNikLast4(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm font-mono-code"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="kyc-doc" className="block text-xs font-bold mb-1">
                  Ref Dokumen
                </label>
                <input
                  id="kyc-doc"
                  type="text"
                  value={docRef}
                  onChange={(e) => setDocRef(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-flop w-full text-xs font-black"
              style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
            >
              {submitting ? 'Memanggil KYC Adapter...' : 'Kirim Verifikasi KYC'}
            </button>
          </form>
        </section>

        {/* UU PDP ArusModal Consent Management & Revocation */}
        <section className="p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)', border: '2px solid var(--border-strong)' }}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black">Consent ArusModal (UU PDP 27/2022)</h3>
            <Link to="/arusmodal/consent" className="text-xs font-bold underline" style={{ color: 'var(--text-accent)' }}>
              Buka Pusat Consent
            </Link>
          </div>
          <StateView
            loading={loadingConsents}
            empty={consents.length === 0}
            emptyTitle="Belum ada consent ArusModal"
            emptyDescription="Consent ArusModal terpisah dari consent aplikasi utama dan baru dibuat saat Anda menyetujuinya di halaman ArusModal."
          >
            <div className="space-y-2">
              {consents.map((c) => (
                <div key={c.id} className="p-2.5 text-xs space-y-1.5" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{c.partner_name}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>Diberikan: {new Date(c.granted_at).toLocaleString('id-ID')}</div>
                  {c.status === 'GRANTED' && (
                    <button
                      type="button"
                      onClick={() => revokeConsent(c.id)}
                      className="btn-flop w-full text-xs font-black"
                      style={{ minHeight: '44px', backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
                    >
                      Tarik Consent (Revoke UU PDP)
                    </button>
                  )}
                </div>
              ))}
            </div>
          </StateView>
        </section>

        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="btn-flop w-full text-xs font-black"
          style={{
            backgroundColor: 'var(--btn-secondary-bg)',
            color: 'var(--btn-secondary-fg)',
            border: '2px solid var(--border-strong)',
          }}
        >
          Keluar dari Akun
        </button>
      </div>
    </HybridShell>
  );
}

