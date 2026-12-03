import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useFlop } from '../context/FlopContext';
import { DemoControlBar } from './DemoControlBar';
import { IntegrationInspector } from './IntegrationInspector';
import { IconBack, IconHistory, IconHome, IconShield, IconUser } from './FlopIcons';

const RETAIL_ROOT_BOTTOM_NAV_PATHS = new Set(['/dashboard', '/history', '/kyc']);
const MODE_B_PREFIXES = ['/b2b', '/partner', '/ops'];

export function HybridShell({
  title,
  backTo,
  children,
}: {
  title?: string;
  backTo?: string;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { inspectorOpen, setInspectorOpen, toast, user } = useFlop();

  const isLanding = location.pathname === '/';
  const isModeB = MODE_B_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));
  const showBottomNav = RETAIL_ROOT_BOTTOM_NAV_PATHS.has(location.pathname);

  if (isLanding) {
    return (
      <div className="min-h-screen flex flex-col">
        <DemoControlBar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
      </div>
    );
  }

  // Mode B: Desktop B2B & Ops Workspace (Pages 15-19)
  if (isModeB) {
    const workspaceLinks = [
      { label: 'Portal Merchant B2B', to: '/b2b/portal' },
      { label: 'B2B API Sandbox', to: '/b2b/sandbox' },
      { label: 'Portal Mitra OJK', to: '/partner/arusmodal' },
      { label: 'Ops Rekonsiliasi', to: '/ops/reconciliation' },
      { label: 'Ops CS & SRE', to: '/ops/observability' },
    ];

    return (
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
        <DemoControlBar />
        <header
          className="sticky top-0 z-40 transition-colors"
          style={{
            backgroundColor: 'var(--header-glass-bg)',
            backdropFilter: 'blur(16px) saturate(160%)',
            WebkitBackdropFilter: 'blur(16px) saturate(160%)',
            borderBottom: '2px solid var(--border-strong)',
          }}
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <Link to="/" className="text-xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>
                FLOP <span style={{ color: 'var(--text-accent)' }}>WORKSPACE</span>
              </Link>
              {user && (
                <span className="px-2 py-0.5 text-xs font-bold" style={{ backgroundColor: 'var(--bg-surface-alt)', color: 'var(--text-primary)' }}>
                  {user.display_name} ({user.role})
                </span>
              )}
            </div>
            <nav aria-label="Navigasi Workspace B2B dan Operasional" className="flex flex-wrap items-center gap-1.5">
              {workspaceLinks.map((lnk) => {
                const active = location.pathname.startsWith(lnk.to);
                return (
                  <Link
                    key={lnk.to}
                    to={lnk.to}
                    className="inline-flex min-h-[44px] items-center px-3 text-xs font-bold"
                    style={{
                      backgroundColor: active ? 'var(--btn-primary-bg)' : 'var(--bg-surface-subtle)',
                      color: active ? 'var(--btn-primary-fg)' : 'var(--text-primary)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: '2px',
                    }}
                  >
                    {lnk.label}
                  </Link>
                );
              })}
              <Link
                to="/dashboard"
                className="inline-flex min-h-[44px] items-center px-3 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--btn-secondary-bg)',
                  color: 'var(--btn-secondary-fg)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: '2px',
                }}
              >
                Mode Ritel
              </Link>
            </nav>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6">
          {toast && (
            <div
              role="status"
              className="mb-4 px-4 py-2.5 text-sm font-bold"
              style={{
                backgroundColor:
                  toast.kind === 'error'
                    ? 'var(--status-failed-bg)'
                    : toast.kind === 'success'
                      ? 'var(--status-completed-bg)'
                      : 'var(--bg-surface-alt)',
                color:
                  toast.kind === 'error'
                    ? 'var(--status-failed-fg)'
                    : toast.kind === 'success'
                      ? 'var(--status-completed-fg)'
                      : 'var(--text-primary)',
                border: '2px solid var(--border-strong)',
              }}
            >
              {toast.message}
            </div>
          )}

          {children}

          {inspectorOpen && (
            <div className="mt-6">
              <IntegrationInspector pathname={location.pathname} compact />
            </div>
          )}
        </main>
      </div>
    );
  }

  // Mode A (>=1024px Split Mobile 390px + Inspector) & Mode C (<1024px Native Mobile Fallback)
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
      <DemoControlBar />

      <div className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-5 px-0 py-0 md:px-4 md:py-4 lg:flex-row lg:items-start">
        {/* Left: Contained 390px Mobile Device Frame (sticky on desktop scroll while DemoControlBar scrolls away) */}
        <div className="flex justify-center shrink-0 lg:sticky lg:top-3">
          <div className="flop-mobile-frame">
            {/* Contained Sticky Frosted-Glass App Bar */}
            <header
              className="sticky top-0 z-40 flex min-h-[56px] shrink-0 items-center justify-between gap-2 px-3 transition-colors"
              style={{
                backgroundColor: 'var(--header-glass-bg)',
                backdropFilter: 'blur(16px) saturate(160%)',
                WebkitBackdropFilter: 'blur(16px) saturate(160%)',
                borderBottom: '2px solid var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                {backTo ? (
                  <button
                    type="button"
                    aria-label="Kembali"
                    onClick={() => navigate(backTo)}
                    className="btn-flop inline-flex items-center justify-center px-2"
                    style={{
                      minHeight: '44px',
                      minWidth: '44px',
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <IconBack />
                  </button>
                ) : (
                  <Link
                    to="/"
                    aria-label="Kembali ke Halaman Utama FLOP"
                    className="inline-flex min-h-[44px] items-center px-1 text-lg font-black tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    FLOP<span style={{ color: 'var(--text-accent)' }}>.</span>
                  </Link>
                )}
                <h1 className="truncate text-sm font-black">{title || 'FLOP App'}</h1>
              </div>

              <div className="flex items-center gap-1.5">
                {user && (
                  <span
                    className="px-2 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--bg-surface-alt)', color: 'var(--text-primary)' }}
                  >
                    {user.user_code}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setInspectorOpen(!inspectorOpen)}
                  className="btn-flop px-2 text-[11px] lg:hidden"
                  style={{
                    minHeight: '44px',
                    backgroundColor: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-fg)',
                  }}
                >
                  {inspectorOpen ? 'Tutup Log' : 'Inspector'}
                </button>
              </div>
            </header>

            {/* Contained Toast inside Mobile Frame */}
            {toast && (
              <div
                role="status"
                className="mx-3 mt-2 px-3 py-2 text-xs font-bold shrink-0"
                style={{
                  backgroundColor:
                    toast.kind === 'error'
                      ? 'var(--status-failed-bg)'
                      : toast.kind === 'success'
                        ? 'var(--status-completed-bg)'
                        : 'var(--bg-surface-alt)',
                  color:
                    toast.kind === 'error'
                      ? 'var(--status-failed-fg)'
                      : toast.kind === 'success'
                        ? 'var(--status-completed-fg)'
                        : 'var(--text-primary)',
                  border: '2px solid var(--border-strong)',
                }}
              >
                {toast.message}
              </div>
            )}

            {/* Internal Scrollable Body */}
            <main id="main-content" className="flex-1 overflow-y-auto px-3.5 py-4">
              {children}
            </main>

            {/* Contained Bottom Navigation ONLY on root retail pages */}
            {showBottomNav && (
              <nav
                aria-label="Navigasi Utama Ritel"
                className="sticky bottom-0 z-20 grid shrink-0 grid-cols-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderTop: '2px solid var(--border-strong)',
                }}
              >
                {[
                  { label: 'Beranda', to: '/dashboard', icon: <IconHome /> },
                  { label: 'Riwayat', to: '/history', icon: <IconHistory /> },
                  { label: 'ArusModal', to: '/arusmodal', icon: <IconShield /> },
                  { label: 'Profil', to: '/kyc', icon: <IconUser /> },
                ].map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: active ? 'var(--bg-surface-alt)' : 'transparent',
                        color: active ? 'var(--text-accent)' : 'var(--text-primary)',
                        borderTop: active ? '3px solid var(--brand-primary)' : '3px solid transparent',
                      }}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>
        </div>

        {/* Right: Side-by-Side Integration & Architecture Inspector (Mode A) or Bottom Sheet (Mode C) */}
        {inspectorOpen && (
          <div className="min-w-0 flex-1 px-3 pb-6 md:px-0">
            <IntegrationInspector pathname={location.pathname} />
          </div>
        )}
      </div>
    </div>
  );
}

