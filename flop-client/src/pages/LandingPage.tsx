import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeroSmokeCanvas } from '../components/HeroSmokeCanvas';
import { HybridShell } from '../components/HybridShell';
import { IconGrowth, IconShield, IconTrace, IconTransfer, IconVault } from '../components/FlopIcons';
import { useFlop } from '../context/FlopContext';

export function LandingPage() {
  const { loginAs, showToast } = useFlop();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(73);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 36;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncHeight = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const quickLaunchPortal = async (username: string, targetRoute: string) => {
    const res = await loginAs(username);
    if (res.ok) {
      showToast(`Masuk cepat sebagai ${res.user?.display_name} (${res.user?.role}).`, 'success');
      navigate(targetRoute);
    } else {
      navigate('/login');
    }
  };

  return (
    <HybridShell>
      {/* Sticky Frosted-Glass Navigation Header (sticks to viewport top on scroll; DemoControlBar above scrolls away) */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 w-full transition-colors duration-200"
        style={{
          backgroundColor: scrolled ? 'rgba(14, 35, 47, 0.72)' : 'rgba(14, 35, 47, 0.36)',
          backdropFilter: scrolled ? 'blur(16px) saturate(160%)' : 'blur(8px)',
          WebkitBackdropFilter: scrolled ? 'blur(16px) saturate(160%)' : 'blur(8px)',
          borderBottom: scrolled ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-6 py-3.5 md:px-14">
          <a href="#main-content" className="text-2xl font-black tracking-tight text-white">
            FLOP<span style={{ color: '#F23A50' }}>.</span>
          </a>
          <nav aria-label="Navigasi Landing FLOP" className="flex flex-wrap items-center gap-3 text-xs sm:gap-6 sm:text-sm font-light">
            <a href="#arsitektur-to-be" className="py-2 text-white hover:underline">
              Arsitektur To-Be
            </a>
            <a href="#portal-aktor" className="py-2 text-white hover:underline">
              Portal Aktor (19 Layar)
            </a>
            <a href="#roadmap-strangler" className="py-2 text-white hover:underline">
              Roadmap 12 Bulan
            </a>
            <Link
              to="/login"
              className="btn-flop inline-flex items-center px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm font-black"
              style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
            >
              Masuk Akun Demo
            </Link>
          </nav>
        </div>
      </header>

      {/* Band 1: Hero Section flush-aligned to exact headerHeight (0px gap above header) */}
      <section
        aria-label="Hero FLOP Enterprise Fintech"
        className="relative overflow-hidden"
        style={{
          marginTop: `-${headerHeight}px`,
          paddingTop: `${headerHeight}px`,
          backgroundColor: 'var(--brand-canvas)',
          color: '#FFFFFF',
          minHeight: 'clamp(560px, 84dvh, 780px)',
        }}
      >
        <HeroSmokeCanvas />

        {/* Hero Foreground Content (z-index: 2) */}
        <div className="relative z-[2] mx-auto flex max-w-[1400px] flex-col justify-between px-6 py-12 md:px-14 md:py-16">
          {/* Left-Aligned Asymmetric Hero Statement */}
          <div className="max-w-2xl space-y-6 py-4">
            <h1
              className="font-black leading-[1.15] tracking-tight text-white"
              style={{ fontSize: 'clamp(2.1rem, 4.6vw, 3.75rem)' }}
            >
              Orkestrasi Pembayaran Idempotent dan Akses Modal UMKM Terukur.
            </h1>

            <p
              className="max-w-xl text-base md:text-lg font-light leading-relaxed"
              style={{ color: '#F7F6F3' }}
            >
              Implementasi Enterprise Integration Roadmap Kelompok 04: API Gateway Kong, Idempotency 4 Lapis,
              Transactional Outbox ke Kafka, Inquiry Worker BI-FAST, serta ArusModal patuh UU PDP 27/2022 bersama Mitra BPR/Pindar berizin OJK.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => quickLaunchPortal('budi', '/dashboard')}
                className="btn-flop px-7 py-3 text-sm font-black uppercase tracking-wider"
                style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
              >
                Buka Aplikasi Ritel (Budi UMKM)
              </button>
              <Link
                to="/b2b/portal"
                className="btn-flop inline-flex items-center px-7 py-3 text-sm font-black uppercase tracking-wider"
                style={{ backgroundColor: '#FFFFFF', color: '#0E232F' }}
              >
                Buka Workspace Merchant B2B
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Warm Surface Alt (#FBEAE1) - Varied Asymmetric Editorial Split (RHYTHM 3) */}
      <section
        id="arsitektur-to-be"
        style={{ backgroundColor: 'var(--brand-surface-alt)', color: 'var(--brand-canvas)' }}
      >
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-6 py-16 md:px-14 md:py-24 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-3xl font-black leading-tight md:text-4xl">
              Mengapa FLOP Bermigrasi dari Monolit ke Event-Driven.
            </h2>
            <p className="text-base font-light leading-relaxed" style={{ color: '#0E232F' }}>
              Pada kondisi As-Is, backend monolit memanggil bank dan vendor secara sinkron tanpa Idempotency-Key.
              Retry jaringan berisiko debet ganda dan rekonsiliasi CSV memakan 4 sampai 6 jam per hari.
            </p>
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: '#C80D23' }}>
              Catatan: Berjalan dengan 1 File Hardcoded Mock DB (Tanpa Instalasi PostgreSQL / Redis)
            </p>
          </div>

          <div className="lg:col-span-7 space-y-0 border-2 border-[#0E232F] bg-white text-[#0E232F]">
            {[
              {
                layer: 'Lapis 1: Redis SET NX (Simulasi)',
                desc: 'Mengunci IN_PROGRESS dengan lease 30 detik dan me-replay respons COMPLETED secara instan untuk retry jaringan.',
              },
              {
                layer: 'Lapis 2: Mock DB idempotency_records',
                desc: 'Menjaga keunikan (actor, endpoint, key, SHA-256 payload) secara ACID. Payload berbeda ditolak 409 Conflict RFC 7807.',
              },
              {
                layer: 'Lapis 3: Bank Adapter ACL & Inquiry Worker',
                desc: 'Mengirim external_ref_id deterministik ke BI-FAST. Timeout memicu status 202 PENDING_BANK lalu diselesaikan Inquiry Worker.',
              },
              {
                layer: 'Lapis 4: Kafka Consumer processed_events',
                desc: 'Mencegah duplikasi efek notifikasi, rekonsiliasi, dan agregat UMKM; pesan gagal dialihkan ke Dead Letter Queue (DLQ).',
              },
            ].map((row, idx) => (
              <div
                key={row.layer}
                className="flex flex-col gap-1 p-5 sm:flex-row sm:items-start sm:gap-6"
                style={{ borderTop: idx === 0 ? 'none' : '1px solid #0E232F' }}
              >
                <div className="sm:w-64 shrink-0 font-black text-sm">{row.layer}</div>
                <p className="text-sm font-light leading-relaxed">{row.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Band 3: Pure Light Surface (#FFFFFF) - Portal Role Switcher (All 6 System Actors) */}
      <section
        id="portal-aktor"
        style={{ backgroundColor: '#FFFFFF', color: '#0E232F' }}
      >
        <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-14 md:py-24">
          <div className="flex flex-col justify-between gap-4 pb-10 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-black leading-tight md:text-4xl">
                Pilih Portal Aktor untuk Menjalankan Demo End-to-End.
              </h2>
              <p className="mt-2 text-base font-light" style={{ color: '#4B5563' }}>
                Setiap akun langsung terhubung ke API v1 dan menampilkan log Kong Gateway, Idempotency 4 Lapis, serta event Outbox di Inspector.
              </p>
            </div>
            <Link
              to="/login"
              className="btn-flop inline-flex items-center px-6 py-3 text-sm font-black"
              style={{ backgroundColor: '#0E232F', color: '#FFFFFF' }}
            >
              Masuk Manual / Daftar Akun
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Flagship Card 1: Retail & Payments */}
            <article className="flex flex-col justify-between p-6 border-2 border-[#0E232F] bg-[#FBEAE1]">
              <div>
                <div className="flex items-center gap-2 font-black text-lg">
                  <IconTransfer className="h-5 w-5" />
                  <span>Individu & Multi-Rail Payments</span>
                </div>
                <p className="mt-2 text-sm font-light leading-relaxed">
                  Uji transfer internal, BI-FAST timeout (PENDING_BANK), QRIS, Virtual Account, dan top up e-wallet dalam frame mobile 390px + Inspector.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('andi', '/dashboard')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#0E232F', color: '#FFFFFF' }}
                >
                  Masuk sebagai Andi (FLP001)
                </button>
              </div>
            </article>

            {/* Flagship Card 2: ArusModal UMKM & UU PDP */}
            <article className="flex flex-col justify-between p-6 border-2 border-[#0E232F] bg-white">
              <div>
                <div className="flex items-center gap-2 font-black text-lg">
                  <IconGrowth className="h-5 w-5" />
                  <span>ArusModal UMKM (UU PDP)</span>
                </div>
                <p className="mt-2 text-sm font-light leading-relaxed">
                  Budi (4 bulan riwayat) lolos syarat {'≥'} 3 bulan; Citra (1 bulan) belum lolos. Uji consent eksplisit, skor transparan, pencabutan consent, dan cicilan VA.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('budi', '/arusmodal')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
                >
                  Masuk Budi (Eligible)
                </button>
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('citra', '/arusmodal')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#FFFFFF', color: '#0E232F', border: '1px solid #0E232F' }}
                >
                  Masuk Citra (1 Bulan)
                </button>
              </div>
            </article>

            {/* Card 3: Merchant B2B */}
            <article className="flex flex-col justify-between p-6 border-2 border-[#0E232F] bg-white">
              <div>
                <div className="flex items-center gap-2 font-black text-lg">
                  <IconVault className="h-5 w-5" />
                  <span>Merchant B2B & OpenAPI /v1</span>
                </div>
                <p className="mt-2 text-sm font-light leading-relaxed">
                  Workspace desktop 1280px untuk rotasi API Key tersamarkan, kuota rate limit RPM, webhook HMAC-SHA256, dan B2B API Sandbox interaktif.
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('merchant_kopi', '/b2b/portal')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#0E232F', color: '#FFFFFF' }}
                >
                  Masuk Merchant Kopi (MRC001)
                </button>
              </div>
            </article>

            {/* Card 4: Mitra BPR OJK */}
            <article className="flex flex-col justify-between p-6 border-2 border-[#0E232F] bg-white">
              <div>
                <div className="flex items-center gap-2 font-black text-lg">
                  <IconShield className="h-5 w-5" />
                  <span>Mitra BPR/Pindar Berizin OJK</span>
                </div>
                <p className="mt-2 text-sm font-light leading-relaxed">
                  Review pengajuan ber-consent agregat (bukan mutasi mentah), jalankan cek SLIK OJK, dan putuskan approval + pencairan lewat rail FLOP.
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('mitra_bpr', '/partner/arusmodal')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#0E232F', color: '#FFFFFF' }}
                >
                  Masuk Mitra BPR (MTR001)
                </button>
              </div>
            </article>

            {/* Card 5 & 6: Ops Finance + Ops CS/SRE */}
            <article className="md:col-span-2 flex flex-col justify-between p-6 border-2 border-[#0E232F] bg-[#0E232F] text-white">
              <div>
                <div className="flex items-center gap-2 font-black text-lg">
                  <IconTrace className="h-5 w-5" />
                  <span>Operasional Internal: Finance Rekonsiliasi & CS/SRE Observability</span>
                </div>
                <p className="mt-2 text-sm font-light leading-relaxed" style={{ color: '#F7F6F3' }}>
                  Audit keseimbangan double-entry ledger, jalankan rekonsiliasi otomatis (&lt; 30 menit target), lacak komplain dengan X-Correlation-ID, picu Inquiry Worker, dan jalankan SOP Replay Kafka DLQ.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('finance_ops', '/ops/reconciliation')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#FBEAE1', color: '#0E232F' }}
                >
                  Masuk Ops Finance (OPS001)
                </button>
                <button
                  type="button"
                  onClick={() => quickLaunchPortal('sre_cs', '/ops/observability')}
                  className="btn-flop px-4 py-2 text-xs font-black"
                  style={{ backgroundColor: '#D91E36', color: '#FFFFFF' }}
                >
                  Masuk Ops CS/SRE (OPS002)
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Band 4: Dark Canvas Footer & Honest Roadmap Assumptions (No 4-column template, R-17/R-36 compliant) */}
      <footer
        id="roadmap-strangler"
        style={{ backgroundColor: 'var(--brand-canvas)', color: '#F7F6F3' }}
      >
        <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-3">
              <h2 className="text-2xl font-black text-white">
                Tahapan Migrasi Strangler Fig (12 Bulan)
              </h2>
              <p className="text-sm font-light leading-relaxed">
                Seluruh angka target, investasi (asumsi Rp5.600 juta), manfaat (asumsi Rp4.800 juta/tahun), dan ROI 3 tahun (37%) di bawah ini adalah asumsi draf latihan akademis Kelompok 04 dari dokumen ROADMAP_Kelompok04_Flop.md, bukan data perusahaan nyata.
              </p>
            </div>
            <div className="lg:col-span-6 grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
              {[
                { f: 'Fase 0 (Bulan 1-2)', t: 'Kong Gateway, JWT, RFC 7807, X-Correlation-ID' },
                { f: 'Fase 1 (Bulan 3-6)', t: 'Payment Orchestrator, Idempotency 4 Lapis, Bank ACL & Inquiry' },
                { f: 'Fase 2 (Bulan 7-9)', t: 'Transactional Outbox, Kafka, DLQ & Rekonsiliasi < 30 Menit' },
                { f: 'Fase 3 (Bulan 10-12)', t: 'API B2B Merchant & Pilot ArusModal (500 UMKM asumsi draf)' },
              ].map((item) => (
                <div key={item.f} className="p-3.5" style={{ border: '1px solid #5E8399' }}>
                  <div className="font-bold text-white">{item.f}</div>
                  <p className="mt-1 text-xs font-light" style={{ color: '#FBEAE1' }}>
                    {item.t}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div
            className="mt-10 flex flex-wrap items-center justify-between gap-4 pt-6 text-xs"
            style={{ borderTop: '1px solid #2F4858' }}
          >
            <span>FLOP Enterprise Integration Roadmap - Kelompok 04 (Skenario B Fintech)</span>
            <span>FLOP bukan bank dan bukan pemberi pinjaman; penyaluran ArusModal dilakukan Mitra berizin OJK.</span>
          </div>
        </div>
      </footer>
    </HybridShell>
  );
}

