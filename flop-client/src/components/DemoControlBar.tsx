import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFlop } from '../context/FlopContext';
import { IconSunMoon } from './FlopIcons';

export const ALL_19_PAGES = [
  { group: 'Landing & Core (1-4)', no: 1, label: '1. Landing & Hero Smoke', path: '/' },
  { group: 'Landing & Core (1-4)', no: 2, label: '2. Login & Quick Seed', path: '/login' },
  { group: 'Landing & Core (1-4)', no: 3, label: '3. Profil, KYC & Consent', path: '/kyc' },
  { group: 'Landing & Core (1-4)', no: 4, label: '4. Dashboard Utama', path: '/dashboard' },
  { group: 'Payment Rails (5-10)', no: 5, label: '5. Transfer & BI-FAST', path: '/payments/transfer' },
  { group: 'Payment Rails (5-10)', no: 6, label: '6. QRIS Generate & Bayar', path: '/payments/qris' },
  { group: 'Payment Rails (5-10)', no: 7, label: '7. Virtual Account', path: '/payments/va' },
  { group: 'Payment Rails (5-10)', no: 8, label: '8. Top-Up E-Wallet', path: '/payments/ewallet' },
  { group: 'Payment Rails (5-10)', no: 9, label: '9. Status & Inquiry', path: '/payments/result/TRX-20261203-0003' },
  { group: 'Payment Rails (5-10)', no: 10, label: '10. Riwayat & Struk', path: '/history' },
  { group: 'ArusModal UU PDP (11-14)', no: 11, label: '11. ArusModal & Eligibilitas', path: '/arusmodal' },
  { group: 'ArusModal UU PDP (11-14)', no: 12, label: '12. Consent UU PDP', path: '/arusmodal/consent' },
  { group: 'ArusModal UU PDP (11-14)', no: 13, label: '13. Pengajuan & Skor', path: '/arusmodal/apply' },
  { group: 'ArusModal UU PDP (11-14)', no: 14, label: '14. Status & VA Cicilan', path: '/arusmodal/applications/latest' },
  { group: 'B2B, Mitra & Ops (15-19)', no: 15, label: '15. Portal Merchant B2B', path: '/b2b/portal' },
  { group: 'B2B, Mitra & Ops (15-19)', no: 16, label: '16. B2B API Sandbox', path: '/b2b/sandbox' },
  { group: 'B2B, Mitra & Ops (15-19)', no: 17, label: '17. Portal Mitra OJK', path: '/partner/arusmodal' },
  { group: 'B2B, Mitra & Ops (15-19)', no: 18, label: '18. Ops Finance Rekonsiliasi', path: '/ops/reconciliation' },
  { group: 'B2B, Mitra & Ops (15-19)', no: 19, label: '19. Ops CS/SRE & DLQ', path: '/ops/observability' },
];

const DEMO_STEPS = [
  { step: 1, title: '1. Login & Beranda', route: '/login', tip: 'Pilih akun andi atau budi lewat tombol Quick-Fill, lalu cek saldo live di Dashboard.' },
  { step: 2, title: '2. Transfer + Retry & 409', route: '/payments/transfer', tip: 'Kirim transfer, klik Uji Retry Aman (Replayed), lalu ubah nominal dengan key sama untuk lihat 409 RFC 7807.' },
  { step: 3, title: '3. Timeout & Inquiry', route: '/payments/transfer', tip: 'Aktifkan simulasi [TIMEOUT] (202 PENDING_BANK), lalu jalankan Inquiry Worker dari Status atau Inspector.' },
  { step: 4, title: '4. Riwayat & Trace ID', route: '/history', tip: 'Buka Riwayat, klik detail struk, lalu lacak X-Correlation-ID lintas tabel di Ops CS/SRE.' },
  { step: 5, title: '5. ArusModal & UU PDP', route: '/arusmodal', tip: 'Login budi -> Beri Consent UU PDP -> Ajukan & lihat Skor Transparan -> Login mitra_bpr untuk SLIK & Cairkan.' },
  { step: 6, title: '6. B2B & Rekonsiliasi', route: '/b2b/portal', tip: 'Login merchant_kopi untuk API Key tersamarkan & Webhook HMAC, lalu buka Ops Finance & Ops CS/SRE.' },
];

export function DemoControlBar() {
  const { theme, toggleTheme, inspectorOpen, setInspectorOpen, user, resetDemoState } = useFlop();
  const navigate = useNavigate();
  const location = useLocation();
  const [stepperOpen, setStepperOpen] = useState(false);

  const currentMatch =
    ALL_19_PAGES.find((p) =>
      p.path === '/'
        ? location.pathname === '/'
        : location.pathname.startsWith(p.path.replace('/TRX-20261203-0003', '').replace('/latest', '')),
    ) ?? ALL_19_PAGES[0];

  return (
    <div
      role="region"
      aria-label="Demo Control Bar (Di Luar Frame Aplikasi)"
      className="relative z-50 w-full"
      style={{
        backgroundColor: '#0E232F',
        color: '#FFFFFF',
        borderBottom: '2px solid #F23A50',
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="px-2 py-1 text-[11px] font-bold tracking-wide"
            style={{ backgroundColor: '#2F4858', color: '#FFFFFF' }}
          >
            Visual & Interaction Prototype - Simulasi Klien & Mock DB (Bukan Backend Production)
          </span>
          {user && (
            <span className="text-xs" style={{ color: '#FBEAE1' }}>
              Sesi: <strong>{user.username}</strong> ({user.role})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="demo-page-switcher" className="sr-only">
            Pilih Halaman (1 sampai 19)
          </label>
          <select
            id="demo-page-switcher"
            value={currentMatch.path}
            onChange={(e) => navigate(e.target.value)}
            className="min-h-[44px] px-2.5 text-xs font-bold"
            style={{
              backgroundColor: '#163242',
              color: '#FFFFFF',
              border: '1px solid #5E8399',
              borderRadius: '2px',
            }}
          >
            {ALL_19_PAGES.map((page) => (
              <option key={page.no} value={page.path}>
                {page.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setStepperOpen((s) => !s)}
            aria-expanded={stepperOpen}
            className="btn-flop px-3 text-xs"
            style={{ backgroundColor: '#2F4858', color: '#FFFFFF', border: '1px solid #5E8399' }}
          >
            Panduan Demo (6 Langkah)
          </button>

          {location.pathname !== '/' && (
            <button
              type="button"
              onClick={() => setInspectorOpen(!inspectorOpen)}
              aria-expanded={inspectorOpen}
              className="btn-flop px-3 text-xs"
              style={{ backgroundColor: '#FBEAE1', color: '#0E232F' }}
            >
              {inspectorOpen ? 'Tutup Inspector' : 'Buka Inspector'}
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Ubah tema ke ${theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}`}
            className="btn-flop inline-flex items-center gap-1.5 px-3 text-xs"
            style={{ backgroundColor: '#163242', color: '#FFFFFF', border: '1px solid #5E8399' }}
          >
            <IconSunMoon isDark={theme === 'dark'} />
            <span>{theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>

          <button
            type="button"
            onClick={resetDemoState}
            className="btn-flop px-3 text-xs"
            style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
          >
            Reset Mock DB
          </button>
        </div>
      </div>

      {stepperOpen && (
        <div className="mx-auto max-w-[1440px] px-4 pb-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
            {DEMO_STEPS.map((st) => (
              <button
                key={st.step}
                type="button"
                onClick={() => {
                  navigate(st.route);
                  setStepperOpen(false);
                }}
                className="p-2.5 text-left text-xs transition-colors"
                style={{
                  backgroundColor: '#163242',
                  color: '#FFFFFF',
                  border: '1px solid #5E8399',
                  borderRadius: '2px',
                }}
              >
                <div className="font-bold" style={{ color: '#FF6B7D' }}>
                  {st.title}
                </div>
                <p className="mt-1 leading-snug" style={{ color: '#F7F6F3' }}>
                  {st.tip}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

