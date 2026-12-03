import express, { type Request, type Response } from 'express';
import cors from 'cors';

export interface BankTransferRecord {
  external_ref_id: string;
  bank_code: string;
  account_number: string;
  amount: number;
  status: 'SUCCESS' | 'FAILED' | 'PENDING_CLEAR';
  outcome_on_inquiry: 'SUCCESS' | 'FAILED';
  reason?: string;
  correlation_id: string;
  created_at: string;
}

export function createExternalMocksApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  let bankMode: 'NORMAL' | 'TIMEOUT' | 'DOWN' = 'NORMAL';
  const bankRecords = new Map<string, BankTransferRecord>();
  const receivedWebhooks: Array<{ headers: Record<string, string | string[] | undefined>; body: unknown; received_at: string }> = [];

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'flop-external-mocks',
      bank_mode: bankMode,
      bank_records_count: bankRecords.size,
      webhooks_received: receivedWebhooks.length,
    });
  });

  app.post('/mock-admin/mode', (req: Request, res: Response) => {
    const mode = req.body?.mode;
    if (mode === 'NORMAL' || mode === 'TIMEOUT' || mode === 'DOWN') {
      bankMode = mode;
    }
    res.json({ bank_mode: bankMode });
  });

  app.get('/mock-admin/state', (_req: Request, res: Response) => {
    res.json({
      bank_mode: bankMode,
      bank_records: Array.from(bankRecords.values()),
      received_webhooks: receivedWebhooks.slice(-20),
    });
  });

  app.post('/mock-admin/reset', (_req: Request, res: Response) => {
    bankMode = 'NORMAL';
    bankRecords.clear();
    receivedWebhooks.length = 0;
    res.json({ reset: true });
  });

  app.post('/mock-bank/bifast/transfer', async (req: Request, res: Response) => {
    const correlationId = String(req.header('x-correlation-id') ?? 'missing-corr');
    const { external_ref_id, bank_code, account_number, amount, description = '' } = req.body ?? {};
    const descUpper = String(description).toUpperCase();

    if (!external_ref_id) {
      res.status(400).json({ error_code: 'MISSING_REF', message: 'external_ref_id wajib dikirim adapter' });
      return;
    }

    const forceDown = bankMode === 'DOWN' || descUpper.includes('[DOWN]');
    if (forceDown) {
      res.status(500).json({ error_code: 'SWITCHING_DOWN', message: 'Simulasi gangguan koneksi bank switching' });
      return;
    }

    // Bank-side deduplication using deterministic external_ref_id (Idempotency Lapis 3)
    const existing = bankRecords.get(external_ref_id);
    if (existing) {
      if (existing.status === 'PENDING_CLEAR') {
        await new Promise((r) => setTimeout(r, 2100));
        res.status(504).json({ error_code: 'BANK_TIMEOUT', message: 'Koneksi bank timeout pada retry' });
        return;
      }
      res.json({
        external_ref_id: existing.external_ref_id,
        status: existing.status,
        reason: existing.reason,
        deduplicated_at_bank: true,
        correlation_id: correlationId,
      });
      return;
    }

    const isTimeout =
      bankMode === 'TIMEOUT' ||
      descUpper.includes('[TIMEOUT]') ||
      Number(amount) % 1000 === 999;

    const isReject = descUpper.includes('[REJECT]') || descUpper.includes('[FAIL]');
    const failAfterTimeout = descUpper.includes('[FAIL_AFTER_TIMEOUT]');

    if (isTimeout) {
      bankRecords.set(external_ref_id, {
        external_ref_id,
        bank_code: String(bank_code ?? 'BCA'),
        account_number: String(account_number ?? '0000'),
        amount: Number(amount),
        status: 'PENDING_CLEAR',
        outcome_on_inquiry: failAfterTimeout ? 'FAILED' : 'SUCCESS',
        reason: failAfterTimeout ? 'Timeout lalu gagal kliring di bank penerima' : undefined,
        correlation_id: correlationId,
        created_at: new Date().toISOString(),
      });
      // Delay beyond adapter 1500ms timeout so client adapter receives timeout -> PENDING_BANK (202)
      await new Promise((r) => setTimeout(r, 2100));
      if (!res.headersSent) {
        res.status(504).json({ error_code: 'GATEWAY_TIMEOUT', message: 'Bank tidak merespons tepat waktu' });
      }
      return;
    }

    const finalStatus: 'SUCCESS' | 'FAILED' = isReject ? 'FAILED' : 'SUCCESS';
    const record: BankTransferRecord = {
      external_ref_id,
      bank_code: String(bank_code ?? 'BCA'),
      account_number: String(account_number ?? '0000'),
      amount: Number(amount),
      status: finalStatus,
      outcome_on_inquiry: finalStatus,
      reason: isReject ? 'Rekening tujuan ditolak oleh bank penerima ([REJECT])' : undefined,
      correlation_id: correlationId,
      created_at: new Date().toISOString(),
    };
    bankRecords.set(external_ref_id, record);

    res.json({
      external_ref_id,
      bank_reference: `BIF-${external_ref_id.slice(-8)}`,
      status: finalStatus,
      reason: record.reason,
      correlation_id: correlationId,
    });
  });

  app.get('/mock-bank/bifast/inquiry/:externalRefId', (req: Request, res: Response) => {
    const refId = String(req.params.externalRefId);
    const record = bankRecords.get(refId);
    if (!record) {
      // If mock server restarted or seeded PENDING_BANK, resolve deterministically
      const isFailSeed = refId.includes('FAIL');
      res.json({
        external_ref_id: refId,
        status: isFailSeed ? 'FAILED' : 'SUCCESS',
        settled_at: new Date().toISOString(),
        reason: isFailSeed ? 'Inquiry bank menyatakan gagal' : undefined,
      });
      return;
    }

    if (record.status === 'PENDING_CLEAR') {
      record.status = record.outcome_on_inquiry;
    }

    res.json({
      external_ref_id: record.external_ref_id,
      status: record.status,
      settled_at: new Date().toISOString(),
      reason: record.reason,
    });
  });

  app.post('/mock-qris/pay', (req: Request, res: Response) => {
    const { external_ref_id, qr_string, amount } = req.body ?? {};
    if (String(qr_string ?? '').toUpperCase().includes('FAIL')) {
      res.json({ external_ref_id, status: 'FAILED', reason: 'Merchant QRIS sedang dibekukan' });
      return;
    }
    res.json({
      external_ref_id,
      status: 'SUCCESS',
      acquirer_ref: `QR-${Date.now()}`,
      settled_amount: Number(amount),
    });
  });

  app.post('/mock-va/pay', (req: Request, res: Response) => {
    const { external_ref_id, va_number, amount } = req.body ?? {};
    res.json({
      external_ref_id,
      va_number,
      status: 'SUCCESS',
      clearing_ref: `VA-${Date.now()}`,
      settled_amount: Number(amount),
    });
  });

  app.post('/mock-ewallet/topup', (req: Request, res: Response) => {
    const { external_ref_id, provider, amount } = req.body ?? {};
    if (Number(amount) === 1313) {
      res.json({ external_ref_id, status: 'FAILED', reason: 'Dompet e-wallet tujuan mencapai batas saldo' });
      return;
    }
    res.json({
      external_ref_id,
      provider,
      status: 'SUCCESS',
      partner_tx_id: `EW-${Date.now()}`,
    });
  });

  app.post('/mock-kyc/verify', (req: Request, res: Response) => {
    const { full_name, nik_last4 } = req.body ?? {};
    const reject = String(nik_last4 ?? '') === '0000' || String(full_name ?? '').toUpperCase().includes('REJECT');
    // Vendor-native payload format (Anti-Corruption Layer translates this in Flop KycModule)
    res.json({
      vendor_tx_id: `KYC-VND-${Date.now()}`,
      dukcapil_match_score: reject ? 0.31 : 0.97,
      verdict_raw: reject ? 'NO_MATCH' : 'MATCH_CONFIRMED',
      checked_at: new Date().toISOString(),
    });
  });

  app.post('/mock-partner/slik-check', (req: Request, res: Response) => {
    const { user_code, requested_amount } = req.body ?? {};
    const watchlist = Number(requested_amount) > 80_000_000 || user_code === 'FLP003';
    res.json({
      partner_name: 'PT BPR Sejahtera Mandiri (Berizin OJK - Simulasi)',
      slik_kolektibilitas: watchlist ? 'KOL-2' : 'KOL-1',
      slik_status: watchlist ? 'WATCHLIST' : 'CLEAR',
      checked_at: new Date().toISOString(),
    });
  });

  app.post('/mock-partner/consent-revoked', (req: Request, res: Response) => {
    res.json({
      acknowledged: true,
      partner_action: 'Hentikan pemrosesan pengajuan baru dan jadwalkan penghapusan data non-wajib retensi.',
      received_at: new Date().toISOString(),
      consent_id: req.body?.consent_id,
    });
  });

  app.post('/mock-merchant/webhook', (req: Request, res: Response) => {
    receivedWebhooks.push({
      headers: {
        'x-flop-signature': req.header('x-flop-signature'),
        'x-correlation-id': req.header('x-correlation-id'),
      },
      body: req.body,
      received_at: new Date().toISOString(),
    });
    res.json({ received: true, status: 'ACK' });
  });

  return app;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isMain || process.argv[1]?.includes('flop-external-mocks')) {
  const port = Number(process.env.PORT ?? 4000);
  const app = createExternalMocksApp();
  app.listen(port, () => {
    console.log(`[flop-external-mocks] Simulator listening on http://localhost:${port}`);
  });
}
