import crypto from 'node:crypto';
import {
  getMockDb,
  mapTxStatusToDisplay,
  nextDbCode,
  withDbTransactionLock,
  type DbTransaction,
  type RailType,
  type TxStatus,
} from '../../../database/flop-mock-db.js';
import { buildExternalRefId, externalAclAdapter } from './adapters.js';
import { flushOutboxEvents } from './workers.js';

const ALLOWED_TRANSITIONS: Record<TxStatus, TxStatus[]> = {
  INITIATED: ['PROCESSING', 'FAILED'],
  PROCESSING: ['SUCCESS', 'FAILED', 'REJECTED', 'REVERSED', 'PENDING_BANK'],
  PENDING_BANK: ['SUCCESS', 'FAILED', 'REJECTED', 'REVERSED'],
  SUCCESS: [],
  FAILED: [],
  REJECTED: [],
  REVERSED: [],
};

export function assertValidTransition(from: TxStatus, to: TxStatus) {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new Error(`Transisi state tidak valid: ${from} -> ${to}`);
  }
}

export function serializeTransaction(tx: DbTransaction) {
  const db = getMockDb();
  const senderWlt = db.wallets.find((w) => w.id === tx.sender_wallet_id);
  const recipientWlt = tx.recipient_wallet_id ? db.wallets.find((w) => w.id === tx.recipient_wallet_id) : null;
  const senderUser = senderWlt ? db.users.find((u) => u.id === senderWlt.user_id) : null;
  const recipientUser = recipientWlt && !recipientWlt.is_system ? db.users.find((u) => u.id === recipientWlt.user_id) : null;

  return {
    id: tx.id,
    transaction_code: tx.transaction_code,
    rail_type: tx.rail_type,
    amount: tx.amount,
    fee: tx.fee,
    currency: tx.currency,
    status: tx.status,
    display_status: mapTxStatusToDisplay(tx.status),
    sender_code: senderUser?.user_code ?? 'SYSTEM',
    sender_name: senderUser?.display_name ?? 'Sistem FLOP',
    recipient_label:
      recipientUser?.display_name ??
      String(tx.external_destination?.recipient_name ?? tx.external_destination?.merchant_name ?? tx.external_destination?.bank_code ?? 'Penerima Eksternal'),
    external_destination: tx.external_destination,
    external_ref_id: tx.external_ref_id,
    description: tx.description,
    idempotency_key: tx.idempotency_key,
    correlation_id: tx.correlation_id,
    created_at: tx.created_at,
    updated_at: tx.updated_at,
  };
}

export interface OrchestratorError {
  status: number;
  code: string;
  title: string;
  detail: string;
}

export type OrchestratorOutcome<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; error: OrchestratorError };

export async function executeTransfer(params: {
  actorUserId: string;
  railType: 'INTERNAL' | 'BI_FAST';
  recipientCode?: string;
  bankCode?: string;
  accountNumber?: string;
  recipientName?: string;
  amount: number;
  description: string;
  idempotencyKey: string;
  correlationId: string;
}): Promise<OrchestratorOutcome<{ transaction: ReturnType<typeof serializeTransaction>; new_balance: number }>> {
  if (!Number.isInteger(params.amount) || params.amount <= 0) {
    return {
      ok: false,
      error: {
        status: 400,
        code: 'INVALID_AMOUNT',
        title: 'Nominal Tidak Valid',
        detail: 'Nominal transaksi harus bilangan bulat positif dalam IDR.',
      },
    };
  }

  if (params.railType === 'INTERNAL') {
    const outcome = await withDbTransactionLock((db) => {
      const senderWallet = db.wallets.find((w) => w.user_id === params.actorUserId);
      if (!senderWallet || senderWallet.status !== 'ACTIVE') {
        return {
          ok: false as const,
          error: { status: 422, code: 'WALLET_INACTIVE', title: 'Wallet Tidak Aktif', detail: 'Wallet pengirim tidak ditemukan atau dibekukan.' },
        };
      }

      const targetQuery = (params.recipientCode ?? '').trim().toLowerCase();
      const recipientUser = db.users.find(
        (u) => u.user_code.toLowerCase() === targetQuery || u.username.toLowerCase() === targetQuery,
      );
      if (!recipientUser) {
        return {
          ok: false as const,
          error: { status: 404, code: 'RECIPIENT_NOT_FOUND', title: 'Penerima Tidak Ditemukan', detail: 'Kode/username pengguna tujuan tidak terdaftar di FLOP.' },
        };
      }
      if (recipientUser.id === params.actorUserId) {
        return {
          ok: false as const,
          error: { status: 400, code: 'SELF_TRANSFER_FORBIDDEN', title: 'Self-Transfer Dilarang', detail: 'Tidak dapat melakukan transfer ke wallet sendiri.' },
        };
      }
      const recipientWallet = db.wallets.find((w) => w.user_id === recipientUser.id);
      if (!recipientWallet) {
        return {
          ok: false as const,
          error: { status: 422, code: 'RECIPIENT_WALLET_MISSING', title: 'Wallet Tujuan Tidak Ada', detail: 'Wallet penerima belum tersedia.' },
        };
      }
      if (senderWallet.balance < params.amount) {
        return {
          ok: false as const,
          error: {
            status: 422,
            code: 'INSUFFICIENT_BALANCE',
            title: 'Saldo Tidak Mencukupi',
            detail: `Saldo aktif Rp${senderWallet.balance.toLocaleString('id-ID')} kurang dari nominal Rp${params.amount.toLocaleString('id-ID')}.`,
          },
        };
      }

      let state: TxStatus = 'INITIATED';
      assertValidTransition(state, 'PROCESSING');
      state = 'PROCESSING';

      senderWallet.balance -= params.amount;
      senderWallet.updated_at = new Date().toISOString();
      recipientWallet.balance += params.amount;
      recipientWallet.updated_at = new Date().toISOString();

      assertValidTransition(state, 'SUCCESS');
      state = 'SUCCESS';

      const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
      const txCode = nextDbCode('TRX-20261203', 'tx');
      const now = new Date().toISOString();

      const tx: DbTransaction = {
        id: txId,
        transaction_code: txCode,
        rail_type: 'INTERNAL',
        sender_wallet_id: senderWallet.id,
        recipient_wallet_id: recipientWallet.id,
        external_destination: null,
        external_ref_id: null,
        amount: params.amount,
        fee: 0,
        currency: 'IDR',
        status: state,
        description: params.description || `Transfer internal ke ${recipientUser.display_name}`,
        idempotency_key: params.idempotencyKey,
        correlation_id: params.correlationId,
        created_at: now,
        updated_at: now,
      };
      db.transactions.unshift(tx);

      db.ledger_entries.push(
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: senderWallet.id, entry_type: 'DEBIT', amount: params.amount, created_at: now },
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: recipientWallet.id, entry_type: 'CREDIT', amount: params.amount, created_at: now },
      );

      db.outbox_events.push({
        id: `obx-${crypto.randomUUID().slice(0, 8)}`,
        event_id: crypto.randomUUID(),
        aggregate_id: txCode,
        topic: 'flop.payments.events.v1',
        event_type: 'TRANSFER_COMPLETED',
        schema_version: '1.0',
        payload: {
          transaction_code: txCode,
          rail_type: 'INTERNAL',
          amount: params.amount,
          sender_user_id: params.actorUserId,
          recipient_user_id: recipientUser.id,
          description: tx.description,
        },
        correlation_id: params.correlationId,
        created_at: now,
        published_at: null,
      });

      return {
        ok: true as const,
        status: 201,
        data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
      };
    });

    if (outcome.ok) await flushOutboxEvents();
    return outcome;
  }

  // BI_FAST external rail: Step 1 ACID Debit + PROCESSING -> Step 2 Bank Adapter/ACL -> Step 3 Finalize or PENDING_BANK
  const externalRefId = buildExternalRefId(params.actorUserId, params.idempotencyKey);

  const debitStep = await withDbTransactionLock((db) => {
    const senderWallet = db.wallets.find((w) => w.user_id === params.actorUserId);
    const clearingWallet = db.wallets.find((w) => w.id === 'wlt-sys-settlement');
    if (!senderWallet || !clearingWallet || senderWallet.status !== 'ACTIVE') {
      return {
        ok: false as const,
        error: { status: 422, code: 'WALLET_INACTIVE', title: 'Wallet Tidak Aktif', detail: 'Wallet pengirim tidak tersedia.' },
      };
    }
    if (senderWallet.balance < params.amount) {
      return {
        ok: false as const,
        error: {
          status: 422,
          code: 'INSUFFICIENT_BALANCE',
          title: 'Saldo Tidak Mencukupi',
          detail: `Saldo aktif Rp${senderWallet.balance.toLocaleString('id-ID')} kurang dari nominal Rp${params.amount.toLocaleString('id-ID')}.`,
        },
      };
    }

    let state: TxStatus = 'INITIATED';
    assertValidTransition(state, 'PROCESSING');
    state = 'PROCESSING';

    senderWallet.balance -= params.amount;
    senderWallet.updated_at = new Date().toISOString();
    clearingWallet.balance += params.amount;
    clearingWallet.updated_at = new Date().toISOString();

    const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
    const txCode = nextDbCode('TRX-20261203', 'tx');
    const now = new Date().toISOString();
    const tx: DbTransaction = {
      id: txId,
      transaction_code: txCode,
      rail_type: 'BI_FAST',
      sender_wallet_id: senderWallet.id,
      recipient_wallet_id: clearingWallet.id,
      external_destination: {
        bank_code: params.bankCode || 'BCA',
        account_number: params.accountNumber || '5420019283',
        recipient_name: params.recipientName || `Nasabah ${params.bankCode || 'BCA'}`,
      },
      external_ref_id: externalRefId,
      amount: params.amount,
      fee: 0,
      currency: 'IDR',
      status: state,
      description: params.description || `Transfer BI-FAST ke ${params.bankCode || 'BCA'}`,
      idempotency_key: params.idempotencyKey,
      correlation_id: params.correlationId,
      created_at: now,
      updated_at: now,
    };
    db.transactions.unshift(tx);
    db.ledger_entries.push(
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: senderWallet.id, entry_type: 'DEBIT', amount: params.amount, created_at: now },
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: clearingWallet.id, entry_type: 'CREDIT', amount: params.amount, created_at: now },
    );

    return { ok: true as const, txId, txCode };
  });

  if (!debitStep.ok) return debitStep;

  const bankCall = await externalAclAdapter.sendBiFast({
    external_ref_id: externalRefId,
    bank_code: params.bankCode || 'BCA',
    account_number: params.accountNumber || '5420019283',
    amount: params.amount,
    description: params.description,
    correlationId: params.correlationId,
  });

  const finalOutcome = await withDbTransactionLock((db) => {
    const tx = db.transactions.find((t) => t.id === debitStep.txId)!;
    const senderWallet = db.wallets.find((w) => w.id === tx.sender_wallet_id)!;
    const clearingWallet = db.wallets.find((w) => w.id === 'wlt-sys-settlement')!;
    const now = new Date().toISOString();

    if (bankCall.outcome === 'SUCCESS') {
      assertValidTransition(tx.status, 'SUCCESS');
      tx.status = 'SUCCESS';
      tx.updated_at = now;
      db.outbox_events.push({
        id: `obx-${crypto.randomUUID().slice(0, 8)}`,
        event_id: crypto.randomUUID(),
        aggregate_id: tx.transaction_code,
        topic: 'flop.payments.events.v1',
        event_type: 'TRANSFER_COMPLETED',
        schema_version: '1.0',
        payload: {
          transaction_code: tx.transaction_code,
          rail_type: 'BI_FAST',
          amount: tx.amount,
          sender_user_id: params.actorUserId,
          description: tx.description,
        },
        correlation_id: params.correlationId,
        created_at: now,
        published_at: null,
      });
      return {
        ok: true as const,
        status: 201,
        data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
      };
    }

    if (bankCall.outcome === 'PENDING_BANK') {
      assertValidTransition(tx.status, 'PENDING_BANK');
      tx.status = 'PENDING_BANK';
      tx.description = `${tx.description} (${bankCall.reason ?? 'Menunggu Bank'})`;
      tx.updated_at = now;
      db.outbox_events.push({
        id: `obx-${crypto.randomUUID().slice(0, 8)}`,
        event_id: crypto.randomUUID(),
        aggregate_id: tx.transaction_code,
        topic: 'flop.payments.events.v1',
        event_type: 'TRANSFER_PENDING_BANK',
        schema_version: '1.0',
        payload: {
          transaction_code: tx.transaction_code,
          rail_type: 'BI_FAST',
          amount: tx.amount,
          sender_user_id: params.actorUserId,
          external_ref_id: tx.external_ref_id,
          description: tx.description,
        },
        correlation_id: params.correlationId,
        created_at: now,
        published_at: null,
      });
      return {
        ok: true as const,
        status: 202,
        data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
      };
    }

    // Bank explicitly rejected/failed -> reverse balance immediately via REVERSAL_CREDIT
    const targetState: TxStatus = params.description.toUpperCase().includes('[REJECT]') ? 'REJECTED' : 'FAILED';
    assertValidTransition(tx.status, targetState);
    tx.status = targetState;
    tx.description = `${tx.description} | ${bankCall.reason ?? 'Ditolak Bank'}`;
    tx.updated_at = now;

    clearingWallet.balance -= tx.amount;
    clearingWallet.updated_at = now;
    senderWallet.balance += tx.amount;
    senderWallet.updated_at = now;

    db.ledger_entries.push(
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: tx.id, wallet_id: clearingWallet.id, entry_type: 'DEBIT', amount: tx.amount, created_at: now },
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: tx.id, wallet_id: senderWallet.id, entry_type: 'REVERSAL_CREDIT', amount: tx.amount, created_at: now },
    );

    db.outbox_events.push({
      id: `obx-${crypto.randomUUID().slice(0, 8)}`,
      event_id: crypto.randomUUID(),
      aggregate_id: tx.transaction_code,
      topic: 'flop.payments.events.v1',
      event_type: 'TRANSFER_FAILED',
      schema_version: '1.0',
      payload: {
        transaction_code: tx.transaction_code,
        rail_type: 'BI_FAST',
        amount: tx.amount,
        sender_user_id: params.actorUserId,
        reversed: true,
      },
      correlation_id: params.correlationId,
      created_at: now,
      published_at: null,
    });

    return {
      ok: true as const,
      status: 201,
      data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
    };
  });

  await flushOutboxEvents();
  return finalOutcome;
}

export async function executeExternalRailDebit(params: {
  actorUserId: string;
  railType: RailType;
  recipientWalletId?: string;
  externalDestination: Record<string, unknown>;
  amount: number;
  description: string;
  idempotencyKey: string;
  correlationId: string;
  eventType: string;
  adapterCheck: (extRef: string) => Promise<{ status: 'SUCCESS' | 'FAILED'; reason?: string }>;
}): Promise<OrchestratorOutcome<{ transaction: ReturnType<typeof serializeTransaction>; new_balance: number }>> {
  const extRef = buildExternalRefId(params.actorUserId, params.idempotencyKey);
  const check = await params.adapterCheck(extRef);

  const outcome = await withDbTransactionLock((db) => {
    const senderWallet = db.wallets.find((w) => w.user_id === params.actorUserId);
    const targetWallet = db.wallets.find((w) => w.id === (params.recipientWalletId ?? 'wlt-sys-settlement'));
    if (!senderWallet || !targetWallet) {
      return {
        ok: false as const,
        error: { status: 422, code: 'WALLET_MISSING', title: 'Wallet Tidak Ditemukan', detail: 'Wallet sumber atau tujuan tidak tersedia.' },
      };
    }
    if (senderWallet.id === targetWallet.id) {
      return {
        ok: false as const,
        error: { status: 400, code: 'SELF_PAYMENT_FORBIDDEN', title: 'Pembayaran ke Diri Sendiri Dilarang', detail: 'Gunakan akun pembeli berbeda untuk membayar QRIS/VA sendiri.' },
      };
    }
    if (senderWallet.balance < params.amount) {
      return {
        ok: false as const,
        error: {
          status: 422,
          code: 'INSUFFICIENT_BALANCE',
          title: 'Saldo Tidak Mencukupi',
          detail: `Saldo Rp${senderWallet.balance.toLocaleString('id-ID')} tidak cukup untuk nominal Rp${params.amount.toLocaleString('id-ID')}.`,
        },
      };
    }

    const now = new Date().toISOString();
    const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
    const txCode = nextDbCode('TRX-20261203', 'tx');

    if (check.status === 'FAILED') {
      const tx: DbTransaction = {
        id: txId,
        transaction_code: txCode,
        rail_type: params.railType,
        sender_wallet_id: senderWallet.id,
        recipient_wallet_id: targetWallet.id,
        external_destination: params.externalDestination,
        external_ref_id: extRef,
        amount: params.amount,
        fee: 0,
        currency: 'IDR',
        status: 'FAILED',
        description: `${params.description} | ${check.reason ?? 'Gagal di adapter eksternal'}`,
        idempotency_key: params.idempotencyKey,
        correlation_id: params.correlationId,
        created_at: now,
        updated_at: now,
      };
      db.transactions.unshift(tx);
      return {
        ok: true as const,
        status: 201,
        data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
      };
    }

    senderWallet.balance -= params.amount;
    senderWallet.updated_at = now;
    targetWallet.balance += params.amount;
    targetWallet.updated_at = now;

    const tx: DbTransaction = {
      id: txId,
      transaction_code: txCode,
      rail_type: params.railType,
      sender_wallet_id: senderWallet.id,
      recipient_wallet_id: targetWallet.id,
      external_destination: params.externalDestination,
      external_ref_id: extRef,
      amount: params.amount,
      fee: 0,
      currency: 'IDR',
      status: 'SUCCESS',
      description: params.description,
      idempotency_key: params.idempotencyKey,
      correlation_id: params.correlationId,
      created_at: now,
      updated_at: now,
    };
    db.transactions.unshift(tx);
    db.ledger_entries.push(
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: senderWallet.id, entry_type: 'DEBIT', amount: params.amount, created_at: now },
      { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: targetWallet.id, entry_type: 'CREDIT', amount: params.amount, created_at: now },
    );

    db.outbox_events.push({
      id: `obx-${crypto.randomUUID().slice(0, 8)}`,
      event_id: crypto.randomUUID(),
      aggregate_id: txCode,
      topic: 'flop.payments.events.v1',
      event_type: params.eventType,
      schema_version: '1.0',
      payload: {
        transaction_code: txCode,
        rail_type: params.railType,
        amount: params.amount,
        sender_user_id: params.actorUserId,
        recipient_user_id: targetWallet.is_system ? null : targetWallet.user_id,
        description: params.description,
      },
      correlation_id: params.correlationId,
      created_at: now,
      published_at: null,
    });

    return {
      ok: true as const,
      status: 201,
      data: { transaction: serializeTransaction(tx), new_balance: senderWallet.balance },
    };
  });

  if (outcome.ok) await flushOutboxEvents();
  return outcome;
}

