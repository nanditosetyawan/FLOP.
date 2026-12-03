import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HybridShell } from '../components/HybridShell';
import { ContainedModal, ProblemAlert, StateView } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest, formatIdr, type ProblemDetails } from '../services/api';

interface RecipientUser {
  user_code: string;
  username: string;
  display_name: string;
  role: string;
}

export function TransferPage() {
  const { token, balance, refreshProfile, showToast } = useFlop();
  const navigate = useNavigate();

  const [railType, setRailType] = useState<'INTERNAL' | 'BI_FAST'>('INTERNAL');
  const [recipients, setRecipients] = useState<RecipientUser[]>([]);
  const [recipientCode, setRecipientCode] = useState('budi');
  const [bankCode, setBankCode] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('5420019283');
  const [amount, setAmount] = useState('25000');
  const [description, setDescription] = useState('Pembayaran bahan kopi');
  const [idempotencyKey, setIdempotencyKey] = useState(() => `idemp-${crypto.randomUUID().slice(0, 8)}`);
  const [lockKey, setLockKey] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pinInput, setPinInput] = useState('123456');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [lastResult, setLastResult] = useState<{
    transaction_code: string;
    display_status: string;
    replayed: boolean;
    layer?: string;
  } | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ users: RecipientUser[] }>('/users', { token }).then((res) => {
      if (res.ok) setRecipients(res.data.users);
    });
  }, [token]);

  if (!token) {
    return (
      <HybridShell title="Transfer & BI-FAST" backTo="/dashboard">
        <StateView
          loading={false}
          empty
          emptyTitle="Login diperlukan untuk transfer"
          emptyDescription="Masuk sebagai Andi atau Budi untuk menjalankan simulasi transfer & Idempotency 4 Lapis."
          emptyActionLabel="Ke Halaman Login"
          onEmptyAction={() => navigate('/login')}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const buildPayload = () =>
    railType === 'INTERNAL'
      ? {
          rail_type: 'INTERNAL' as const,
          recipient_code: recipientCode,
          amount: Number(amount),
          description,
        }
      : {
          rail_type: 'BI_FAST' as const,
          bank_code: bankCode,
          account_number: accountNumber,
          recipient_name: `Penerima ${bankCode}`,
          amount: Number(amount),
          description,
        };

  const executeTransferRequest = async (overrideKey?: string) => {
    setProblem(null);
    setSubmitting(true);
    const activeKey = overrideKey || idempotencyKey;
    const res = await apiRequest<{
      transaction: { transaction_code: string; display_status: string };
      new_balance: number;
    }>('/transfers', {
      method: 'POST',
      token,
      idempotencyKey: activeKey,
      body: buildPayload(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setProblem(res.problem);
      setConfirmOpen(false);
      return;
    }

    setConfirmOpen(false);
    setLastResult({
      transaction_code: res.data.transaction.transaction_code,
      display_status: res.data.transaction.display_status,
      replayed: Boolean(res.meta.replayed),
      layer: res.meta.idempotency_layer,
    });
    await refreshProfile();
    showToast(
      res.meta.replayed
        ? `Replay Idempotent (${res.meta.idempotency_layer}): saldo tidak terdebit ulang.`
        : `Transfer tercatat (${res.data.transaction.display_status}).`,
      res.meta.replayed ? 'info' : 'success',
    );
    if (!lockKey) {
      navigate(`/payments/result/${res.data.transaction.transaction_code}`);
    }
  };

  const applyScenarioTag = (tag: string, forceBiFast = true) => {
    if (forceBiFast) setRailType('BI_FAST');
    const cleaned = description.replace(/\[(TIMEOUT|REJECT|FAIL_AFTER_TIMEOUT|FORCE_DLQ)\]/gi, '').trim();
    setDescription(tag ? `${cleaned} ${tag}`.trim() : cleaned);
  };

  return (
    <HybridShell title="Transfer Dana" backTo="/dashboard">
      <div className="space-y-3.5">
        <div className="flex items-center justify-between p-3 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}>
          <span className="font-bold">Saldo Tersedia</span>
          <span className="text-sm font-black tabular-nums-idr">{formatIdr(balance)}</span>
        </div>

        {/* Toggle Internal vs BI-FAST */}
        <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Jenis Rail Transfer">
          <button
            type="button"
            role="tab"
            aria-selected={railType === 'INTERNAL'}
            onClick={() => setRailType('INTERNAL')}
            className="btn-flop text-xs"
            style={{
              backgroundColor: railType === 'INTERNAL' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: railType === 'INTERNAL' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Internal FLOP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={railType === 'BI_FAST'}
            onClick={() => setRailType('BI_FAST')}
            className="btn-flop text-xs"
            style={{
              backgroundColor: railType === 'BI_FAST' ? 'var(--btn-primary-bg)' : 'var(--btn-secondary-bg)',
              color: railType === 'BI_FAST' ? 'var(--btn-primary-fg)' : 'var(--btn-secondary-fg)',
              border: '1px solid var(--border-strong)',
            }}
          >
            Antarbank BI-FAST
          </button>
        </div>

        {problem && <ProblemAlert problem={problem} />}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConfirmOpen(true);
          }}
          className="space-y-3"
        >
          {railType === 'INTERNAL' ? (
            <div>
              <label htmlFor="tx-recipient" className="block text-xs font-bold mb-1">
                Penerima FLOP
              </label>
              <select
                id="tx-recipient"
                value={recipientCode}
                onChange={(e) => setRecipientCode(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              >
                {recipients.map((r) => (
                  <option key={r.user_code} value={r.username}>
                    {r.display_name} ({r.user_code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="tx-bank" className="block text-xs font-bold mb-1">
                  Bank
                </label>
                <select
                  id="tx-bank"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  className="w-full min-h-[44px] px-2 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                >
                  <option value="BCA">BCA</option>
                  <option value="MANDIRI">Mandiri</option>
                  <option value="BRI">BRI</option>
                  <option value="BNI">BNI</option>
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="tx-acc" className="block text-xs font-bold mb-1">
                  Nomor Rekening Tujuan
                </label>
                <input
                  id="tx-acc"
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 text-sm font-mono-code"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-bold mb-1">
              Nominal (IDR)
            </label>
            <input
              id="tx-amount"
              type="number"
              min={1000}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 text-sm font-bold tabular-nums-idr"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div>
            <label htmlFor="tx-desc" className="block text-xs font-bold mb-1">
              Catatan Transaksi
            </label>
            <input
              id="tx-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          {/* Demo Scenario Quick Presets */}
          <div className="p-2.5 space-y-1.5" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div className="text-[11px] font-black uppercase">Preset Skenario Demo Roadmap</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyScenarioTag('', false)}
                className="btn-flop px-2 text-[11px]"
                style={{ minHeight: '44px', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => applyScenarioTag('[TIMEOUT]', true)}
                className="btn-flop px-2 text-[11px]"
                style={{ minHeight: '44px', backgroundColor: 'var(--status-pending-bg)', color: 'var(--status-pending-fg)', border: '1px solid var(--status-pending-border)' }}
              >
                Simulasi [TIMEOUT] (202)
              </button>
              <button
                type="button"
                onClick={() => applyScenarioTag('[REJECT]', true)}
                className="btn-flop px-2 text-[11px]"
                style={{ minHeight: '44px', backgroundColor: 'var(--status-failed-bg)', color: 'var(--status-failed-fg)', border: '1px solid var(--status-failed-border)' }}
              >
                Simulasi [REJECT]
              </button>
              <button
                type="button"
                onClick={() => applyScenarioTag('[FORCE_DLQ]', false)}
                className="btn-flop px-2 text-[11px]"
                style={{ minHeight: '44px', backgroundColor: 'var(--status-reversed-bg)', color: 'var(--status-reversed-fg)', border: '1px solid var(--status-reversed-border)' }}
              >
                Simulasi [FORCE_DLQ]
              </button>
            </div>
          </div>

          {/* Idempotency-Key Control for Retry & 409 Conflict Demo */}
          <div className="p-2.5 space-y-2" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-strong)' }}>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="tx-idemp" className="text-xs font-bold">
                Idempotency-Key
              </label>
              <button
                type="button"
                onClick={() => setIdempotencyKey(`idemp-${crypto.randomUUID().slice(0, 8)}`)}
                className="text-xs font-bold underline"
                style={{ color: 'var(--text-accent)' }}
              >
                Generate Key Baru
              </button>
            </div>
            <input
              id="tx-idemp"
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              required
              className="w-full min-h-[40px] px-2.5 text-xs font-mono-code"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
            <label htmlFor="tx-lock-key" className="flex items-center gap-2 text-xs">
              <input
                id="tx-lock-key"
                type="checkbox"
                checked={lockKey}
                onChange={(e) => setLockKey(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Tahan di layar ini setelah kirim (untuk uji Retry Aman & 409 Conflict)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-flop w-full text-sm font-black"
            style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
          >
            {submitting ? 'Memproses...' : 'Lanjut ke Konfirmasi'}
          </button>
        </form>

        {lastResult && (
          <div className="p-3 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
            <div className="font-black">
              Hasil Terakhir: {lastResult.transaction_code} ({lastResult.display_status})
            </div>
            <div>
              {lastResult.replayed ? `Replay dari ${lastResult.layer} tanpa debet ulang.` : 'Mutasi baru berhasil dieksekusi.'}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => executeTransferRequest(idempotencyKey)}
                className="btn-flop px-3 text-xs"
                style={{ minHeight: '44px', backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-fg)' }}
              >
                Uji Retry Aman (Key & Payload Sama)
              </button>
              <button
                type="button"
                onClick={() => navigate(`/payments/result/${lastResult.transaction_code}`)}
                className="btn-flop px-3 text-xs"
                style={{ minHeight: '44px', backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
              >
                Buka Halaman Status
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Contained Confirmation Modal (Hal 5 Konfirmasi Transfer inside 390px frame) */}
      <ContainedModal open={confirmOpen} title="Konfirmasi Transfer & PIN" onClose={() => setConfirmOpen(false)}>
        <div className="space-y-3 text-xs">
          <div className="p-3 space-y-1" style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div className="flex justify-between"><span>Rail</span><strong>{railType}</strong></div>
            <div className="flex justify-between">
              <span>Tujuan</span>
              <strong>{railType === 'INTERNAL' ? recipientCode : `${bankCode} - ${accountNumber}`}</strong>
            </div>
            <div className="flex justify-between"><span>Nominal</span><strong className="tabular-nums-idr">{formatIdr(Number(amount || 0))}</strong></div>
            <div className="flex justify-between"><span>Biaya Admin</span><strong>Rp0</strong></div>
          </div>

          <div>
            <label htmlFor="modal-pin" className="block text-xs font-bold mb-1">
              PIN Keamanan (Demo: 123456)
            </label>
            <input
              id="modal-pin"
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              maxLength={6}
              className="w-full min-h-[44px] px-3 text-sm font-mono-code"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="btn-flop text-xs"
              style={{ backgroundColor: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-fg)', border: '1px solid var(--border-strong)' }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting || pinInput.length < 6}
              onClick={() => executeTransferRequest()}
              className="btn-flop text-xs font-black"
              style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
            >
              {submitting ? 'Mengirim...' : 'Konfirmasi & Kirim'}
            </button>
          </div>
        </div>
      </ContainedModal>
    </HybridShell>
  );
}

