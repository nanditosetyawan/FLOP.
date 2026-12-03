import React, { useEffect, useRef, useState } from 'react';
import type { ProblemDetails } from '../services/api';

const STATUS_STYLE_MAP: Record<
  string,
  { bg: string; fg: string; border: string; label: string }
> = {
  COMPLETED: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'COMPLETED',
  },
  SUCCESS: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'COMPLETED',
  },
  DISETUJUI_MITRA: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'DISETUJUI_MITRA',
  },
  GRANTED: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'GRANTED',
  },
  PAID: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'PAID',
  },
  VERIFIED: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'VERIFIED',
  },
  MATCHED: {
    bg: 'var(--status-completed-bg)',
    fg: 'var(--status-completed-fg)',
    border: 'var(--status-completed-border)',
    label: 'MATCHED',
  },
  PENDING_BANK: {
    bg: 'var(--status-pending-bg)',
    fg: 'var(--status-pending-fg)',
    border: 'var(--status-pending-border)',
    label: 'PENDING_BANK',
  },
  MENUNGGU_MITRA: {
    bg: 'var(--status-pending-bg)',
    fg: 'var(--status-pending-fg)',
    border: 'var(--status-pending-border)',
    label: 'MENUNGGU_MITRA',
  },
  UNPAID: {
    bg: 'var(--status-pending-bg)',
    fg: 'var(--status-pending-fg)',
    border: 'var(--status-pending-border)',
    label: 'UNPAID',
  },
  UNVERIFIED: {
    bg: 'var(--status-pending-bg)',
    fg: 'var(--status-pending-fg)',
    border: 'var(--status-pending-border)',
    label: 'UNVERIFIED',
  },
  PENDING_REPLAY: {
    bg: 'var(--status-pending-bg)',
    fg: 'var(--status-pending-fg)',
    border: 'var(--status-pending-border)',
    label: 'PENDING_REPLAY',
  },
  FAILED: {
    bg: 'var(--status-failed-bg)',
    fg: 'var(--status-failed-fg)',
    border: 'var(--status-failed-border)',
    label: 'FAILED',
  },
  REJECTED: {
    bg: 'var(--status-failed-bg)',
    fg: 'var(--status-failed-fg)',
    border: 'var(--status-failed-border)',
    label: 'REJECTED',
  },
  DITOLAK_MITRA: {
    bg: 'var(--status-failed-bg)',
    fg: 'var(--status-failed-fg)',
    border: 'var(--status-failed-border)',
    label: 'DITOLAK_MITRA',
  },
  REVOKED: {
    bg: 'var(--status-failed-bg)',
    fg: 'var(--status-failed-fg)',
    border: 'var(--status-failed-border)',
    label: 'REVOKED',
  },
  REVERSED: {
    bg: 'var(--status-reversed-bg)',
    fg: 'var(--status-reversed-fg)',
    border: 'var(--status-reversed-border)',
    label: 'REVERSED',
  },
  REPLAYED: {
    bg: 'var(--status-reversed-bg)',
    fg: 'var(--status-reversed-fg)',
    border: 'var(--status-reversed-border)',
    label: 'REPLAYED',
  },
};

export function StatusBadge({ status }: { status: string }) {
  const token = STATUS_STYLE_MAP[status] ?? {
    bg: 'var(--bg-surface-subtle)',
    fg: 'var(--text-primary)',
    border: 'var(--border-strong)',
    label: status,
  };
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 text-xs font-bold tracking-wide"
      style={{
        backgroundColor: token.bg,
        color: token.fg,
        border: `1px solid ${token.border}`,
        borderRadius: '0px',
      }}
    >
      {token.label}
    </span>
  );
}

export function ProblemAlert({
  problem,
  onAction,
  actionLabel,
}: {
  problem: ProblemDetails;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="p-3 text-sm"
      style={{
        backgroundColor: 'var(--status-failed-bg)',
        color: 'var(--status-failed-fg)',
        border: '2px solid var(--status-failed-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="font-bold">
          HTTP {problem.status} | {problem.code}
        </strong>
        <span className="font-mono-code text-xs">RFC 7807</span>
      </div>
      <p className="mt-1 font-bold">{problem.title}</p>
      <p className="mt-0.5 leading-snug">{problem.detail}</p>
      <p className="mt-1.5 font-mono-code text-xs break-all">
        X-Correlation-ID: {problem.correlation_id}
      </p>
      {onAction && actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="btn-flop mt-2 px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--btn-primary-bg)',
            color: 'var(--btn-primary-fg)',
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function CorrelationBadge({ correlationId }: { correlationId: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(correlationId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
      style={{
        backgroundColor: 'var(--bg-surface-subtle)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div className="min-w-0 flex-1">
        <span className="block font-bold" style={{ color: 'var(--text-muted)' }}>
          X-Correlation-ID
        </span>
        <span className="font-mono-code break-all">{correlationId}</span>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="btn-flop px-2.5 py-1 text-xs"
        style={{
          minHeight: '44px',
          backgroundColor: 'var(--btn-secondary-bg)',
          color: 'var(--btn-secondary-fg)',
          border: '1px solid var(--border-strong)',
        }}
      >
        {copied ? 'Tersalin' : 'Salin ID'}
      </button>
    </div>
  );
}

export function StateView({
  loading,
  error,
  empty,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  onRetry,
  children,
}: {
  loading: boolean;
  error?: ProblemDetails | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRetry?: () => void;
  children: React.ReactNode;
}) {
  if (loading) {
    return (
      <div aria-busy="true" aria-live="polite" className="space-y-3 p-1">
        <p className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
          Memuat data dari server simulator...
        </p>
        <div className="h-16 w-full animate-pulse" style={{ backgroundColor: 'var(--bg-surface-subtle)' }} />
        <div className="h-24 w-full animate-pulse" style={{ backgroundColor: 'var(--bg-surface-subtle)' }} />
      </div>
    );
  }

  if (error) {
    return <ProblemAlert problem={error} onAction={onRetry} actionLabel={onRetry ? 'Muat Ulang Data' : undefined} />;
  }

  if (empty) {
    return (
      <div
        className="p-5 text-left"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          border: '1px solid var(--border-strong)',
        }}
      >
        <p className="font-bold">{emptyTitle || 'Belum ada data tercatat'}</p>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          {emptyDescription || 'Lakukan transaksi atau aksi pertama untuk mengisi catatan ini.'}
        </p>
        {onEmptyAction && emptyActionLabel && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="btn-flop mt-3 px-4 py-2 text-sm"
            style={{
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-fg)',
            }}
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return <>{children}</>;
}

export function ContainedModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="absolute inset-0 z-40 flex items-end sm:items-center justify-center p-3"
      style={{ backgroundColor: 'rgba(14, 35, 47, 0.78)' }}
    >
      <div
        className="w-full max-h-[85%] overflow-y-auto p-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: '2px solid var(--border-strong)',
        }}
      >
        <div className="flex items-center justify-between gap-2 pb-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
          <h2 className="text-base font-black">{title}</h2>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Tutup dialog"
            onClick={onClose}
            className="btn-flop px-3 text-xs"
            style={{
              minHeight: '44px',
              backgroundColor: 'var(--btn-secondary-bg)',
              color: 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Tutup
          </button>
        </div>
        <div className="pt-3">{children}</div>
      </div>
    </div>
  );
}

