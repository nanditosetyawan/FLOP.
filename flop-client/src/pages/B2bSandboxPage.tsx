import React, { useState } from 'react';
import { HybridShell } from '../components/HybridShell';
import { StateView } from '../components/ReusableUi';
import { useFlop } from '../context/FlopContext';
import { apiRequest } from '../services/api';

const PRESET_ENDPOINTS = [
  {
    id: 'va',
    label: 'POST /api/v1/va/generate',
    path: '/va/generate',
    body: { purpose: 'MERCHANT_PAYMENT', expected_amount: 145000, bank_code: 'MANDIRI', label: 'Order Kopi B2B #102' },
    needsIdemp: false,
  },
  {
    id: 'qris',
    label: 'POST /api/v1/qris/generate',
    path: '/qris/generate',
    body: { amount: 85000, merchant_note: 'QRIS Meja 4' },
    needsIdemp: false,
  },
  {
    id: 'transfer',
    label: 'POST /api/v1/transfers (BI-FAST)',
    path: '/transfers',
    body: { rail_type: 'BI_FAST', bank_code: 'BCA', account_number: '8821004912', amount: 50000, description: 'Payout Supplier B2B' },
    needsIdemp: true,
  },
];

export function B2bSandboxPage() {
  const { token, user, loginAs, showToast } = useFlop();

  const [selectedId, setSelectedId] = useState('va');
  const [apiKeyInput, setApiKeyInput] = useState('flp_live_demo_merchant_89af');
  const [payloadText, setPayloadText] = useState(() => JSON.stringify(PRESET_ENDPOINTS[0].body, null, 2));
  const [responseRaw, setResponseRaw] = useState<string>('');
  const [statusResult, setStatusResult] = useState<number | null>(null);
  const [running, setRunning] = useState(false);

  const activePreset = PRESET_ENDPOINTS.find((p) => p.id === selectedId) ?? PRESET_ENDPOINTS[0];

  if (!token || user?.role !== 'MERCHANT_B2B') {
    return (
      <HybridShell title="B2B API Sandbox">
        <StateView
          loading={false}
          empty
          emptyTitle="Akses Sandbox Merchant B2B"
          emptyDescription="Masuk sebagai akun merchant_kopi untuk mencoba eksekusi endpoint /api/v1 memakai X-API-Key."
          emptyActionLabel="Masuk Cepat sebagai merchant_kopi"
          onEmptyAction={async () => {
            const res = await loginAs('merchant_kopi');
            if (res.ok) showToast('Masuk sebagai Merchant B2B.', 'success');
          }}
        >
          {null}
        </StateView>
      </HybridShell>
    );
  }

  const runSandboxCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    let parsedBody: unknown = {};
    try {
      parsedBody = JSON.parse(payloadText);
    } catch {
      setRunning(false);
      setStatusResult(400);
      setResponseRaw(JSON.stringify({ error: 'JSON request body tidak valid' }, null, 2));
      return;
    }

    const res = await apiRequest(activePreset.path, {
      method: 'POST',
      apiKey: apiKeyInput.trim(),
      idempotencyKey: activePreset.needsIdemp ? `b2b-sbx-${crypto.randomUUID().slice(0, 8)}` : undefined,
      body: parsedBody,
    });
    setRunning(false);
    setStatusResult(res.status);
    setResponseRaw(JSON.stringify(res.ok ? { success: true, data: res.data, meta: res.meta } : res.problem, null, 2));
  };

  return (
    <HybridShell title="B2B API Sandbox & OpenAPI /v1">
      <div className="space-y-5">
        <div className="p-4" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '2px solid var(--border-strong)' }}>
          <h1 className="text-xl font-black">B2B API Sandbox Explorer (/api/v1)</h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Uji kontrak endpoint B2B dengan autentikasi header <span className="font-mono-code font-bold">X-API-Key</span> dan lihat envelope sukses atau error RFC 7807 secara langsung.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={runSandboxCall} className="lg:col-span-6 p-4 space-y-3" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
            <div>
              <label htmlFor="sbx-endpoint" className="block text-xs font-bold mb-1">Pilih Endpoint</label>
              <select
                id="sbx-endpoint"
                value={selectedId}
                onChange={(e) => {
                  const next = PRESET_ENDPOINTS.find((p) => p.id === e.target.value) ?? PRESET_ENDPOINTS[0];
                  setSelectedId(next.id);
                  setPayloadText(JSON.stringify(next.body, null, 2));
                }}
                className="w-full min-h-[44px] px-3 text-xs font-mono-code font-bold"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              >
                {PRESET_ENDPOINTS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sbx-key" className="block text-xs font-bold mb-1">
                Header X-API-Key (Ubah untuk uji 401 RFC 7807)
              </label>
              <input
                id="sbx-key"
                type="text"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                required
                className="w-full min-h-[44px] px-3 text-xs font-mono-code"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="sbx-body" className="block text-xs font-bold mb-1">Request JSON Body</label>
              <textarea
                id="sbx-body"
                rows={7}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                className="w-full p-3 text-xs font-mono-code"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' }}
              />
            </div>

            <button
              type="submit"
              disabled={running}
              className="btn-flop w-full text-xs font-black"
              style={{ backgroundColor: 'var(--btn-accent-bg)', color: 'var(--btn-accent-fg)' }}
            >
              {running ? 'Mengirim Request...' : `Eksekusi ${activePreset.label}`}
            </button>
          </form>

          <section className="lg:col-span-6 p-4 space-y-2" style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">Response Raw JSON</h2>
              {statusResult !== null && (
                <span className="px-2 py-0.5 font-mono-code text-xs font-bold" style={{ backgroundColor: '#0E232F', color: '#FFFFFF' }}>
                  HTTP {statusResult}
                </span>
              )}
            </div>
            <pre
              className="font-mono-code text-xs p-3 overflow-x-auto min-h-[260px]"
              style={{ backgroundColor: '#0E232F', color: '#F7F6F3' }}
            >
              {responseRaw || '// Klik tombol Eksekusi di sebelah kiri untuk melihat respons HTTP /api/v1.'}
            </pre>
          </section>
        </div>
      </div>
    </HybridShell>
  );
}

