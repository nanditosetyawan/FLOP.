# Arsitektur Integrasi FLOP: As-Is vs To-Be & Sequence Diagrams (Tahap R)

Dokumen ini memvisualisasikan transformasi arsitektur FLOP dari kondisi monolit As-Is menuju arsitektur To-Be yang API-first, idempotent 4 lapis, event-driven, dan patuh UU PDP 27/2022.

---

## 1. Perbandingan As-Is vs To-Be

### Kondisi As-Is (Monolit Sinkron)
```mermaid
flowchart LR
  App["Flop App & Merchant"] --> Mono["Backend Monolit"]
  Mono --> PG["PostgreSQL Tunggal (Tanpa Outbox / Idempotency)"]
  Mono --> Bank["Bank / Switching (HTTP Sinkron)"]
  Mono --> KYC["Vendor KYC (Format Bocor ke Core)"]
  Mono --> Notif["Vendor Notifikasi (Memblokir Transfer)"]
  PG --> CSV["Export CSV Manual (4-6 Jam/Hari)"] --> Fin["Tim Finance & CS"]
```

### Kondisi To-Be (API-First, Idempotent 4 Lapis & Event-Driven)
```mermaid
flowchart TB
  Client["Flop Client 19 Halaman (React + Vite + TS)"] --> Kong["Kong API Gateway (/api/v1, JWT, Rate Limit, X-Correlation-ID)"]
  Merchant["Merchant B2B (X-API-Key)"] --> Kong
  Kong --> Orch["Payment Orchestrator & State Machine"]
  Orch --> L1["Lapis 1: Redis SET NX Cache (Sim)"]
  Orch --> MockDB["Single Hardcoded Mock DB (database/flop-mock-db.ts)"]
  Orch --> ACL["Adapter / Anti-Corruption Layer + Circuit Breaker"]
  ACL --> BankMock["Mock Bank BI-FAST / QRIS / VA / E-Wallet / KYC"]
  MockDB --> Inq["Inquiry Worker (Resolve PENDING_BANK)"] --> ACL
  MockDB --> Relay["Outbox Relay Worker"] --> Kafka["Kafka Broker Sim (events.v1)"]
  Kafka --> C1["cg-notification (L4 processed_events)"]
  Kafka --> C2["cg-reconciliation (<30 Menit)"]
  Kafka --> C3["cg-umkm-analytics (3+ Bulan Metrik)"]
  C1 -. "Gagal 3x" .-> DLQ["Kafka DLQ (flop.payments.dlq.v1)"]
  Orch --> ArusModal["ArusModal UU PDP Consent & Transparent Score"]
  ArusModal --> Mitra["Adapter Mitra BPR/Pindar OJK + SLIK Check"]
```

---

## 2. Sequence Diagram: 4 Skenario Transfer & Idempotency 4 Lapis

```mermaid
sequenceDiagram
  autonumber
  participant U as Flop Client
  participant G as Kong Gateway Sim
  participant O as Orchestrator + Idempotency
  participant DB as Mock DB (flop-mock-db.ts)
  participant B as Bank Adapter ACL
  participant W as Inquiry Worker

  Note over U,B: Skenario 1: Request Baru (Normal -> 201 COMPLETED)
  U->>G: POST /api/v1/transfers (Idempotency-Key: K1)
  G->>O: Forward + X-Correlation-ID
  O->>DB: Lock L1/L2 K1 (IN_PROGRESS) + ACID Debit & Outbox
  O->>B: sendBiFast(EXT-hash)
  B-->>O: 200 SUCCESS
  O-->>U: 201 Created (COMPLETED)

  Note over U,B: Skenario 2: Retry Jaringan (K1 + Payload Sama -> Replay 201)
  U->>G: POST /api/v1/transfers (Idempotency-Key: K1)
  O->>DB: Cek L1 Redis / L2 Fallback
  DB-->>O: Hit COMPLETED + Hash Sama
  O-->>U: 201 Replay (X-Idempotency-Replayed: true, tanpa debet ulang)

  Note over U,B: Skenario 3: Payload Mismatch (K1 + Nominal Beda -> 409)
  U->>G: POST /api/v1/transfers (Idempotency-Key: K1, amount beda)
  O->>DB: Bandingkan SHA-256 payload
  O-->>U: 409 Conflict (RFC 7807 application/problem+json)

  Note over U,W: Skenario 4: Bank Timeout -> 202 PENDING_BANK + Inquiry Worker
  U->>G: POST /api/v1/transfers (K2, [TIMEOUT])
  O->>DB: ACID Debit + Status PROCESSING
  O->>B: sendBiFast(EXT-hash-K2)
  B-->>O: Timeout (> 1500ms)
  O->>DB: Update Status PENDING_BANK
  O-->>U: 202 Accepted (PENDING_BANK)
  W->>B: GET /mock-bank/bifast/inquiry/EXT-hash-K2
  B-->>W: SUCCESS atau FAILED
  W->>DB: Finalisasi COMPLETED atau REVERSED (+ REVERSAL_CREDIT)
```

---

## 3. Sequence Diagram: ArusModal Fase 3, UU PDP & Mitra OJK

```mermaid
sequenceDiagram
  autonumber
  participant UMKM as Budi (UMKM)
  participant API as ArusModal & Consent Service
  participant DB as Mock DB (Analytics & Ledger)
  participant M as Mitra BPR Berizin OJK

  UMKM->>API: GET /api/v1/arusmodal/eligibility
  API->>DB: Cek umkm_monthly_metrics (4 bulan >= 3 bulan)
  API-->>UMKM: Eligible = true
  UMKM->>API: POST /api/v1/consents (Persetujuan Terpisah UU PDP)
  API->>DB: Simpan consent GRANTED (agregat saja) + Outbox
  UMKM->>API: POST /api/v1/arusmodal/applications
  API->>DB: Validasi consent GRANTED + Hitung Skor Transparan (0-100)
  M->>API: GET /api/v1/partner/applications
  API-->>M: Kirim agregat ber-consent (tanpa mutasi mentah)
  M->>API: POST /api/v1/partner/applications/:id/slik-check
  API-->>M: Hasil Cek SLIK OJK (CLEAR / WATCHLIST)
  M->>API: POST /api/v1/partner/applications/:id/decision (APPROVED)
  API->>DB: Cairkan via rail ARUSMODAL_DISBURSEMENT + Buat VA Cicilan
```

---

## 4. Entity Relationship Diagram (Mock DB Schema)

```mermaid
erDiagram
  USERS ||--|| WALLETS : owns
  USERS ||--o{ CONSENTS : grants
  USERS ||--o{ ARUSMODAL_APPLICATIONS : submits
  USERS ||--o{ UMKM_MONTHLY_METRICS : aggregates
  WALLETS ||--o{ LEDGER_ENTRIES : records
  TRANSACTIONS ||--o{ LEDGER_ENTRIES : balances
  TRANSACTIONS ||--o{ OUTBOX_EVENTS : emits
  CONSENTS ||--o{ ARUSMODAL_APPLICATIONS : authorizes
  ARUSMODAL_APPLICATIONS ||--o{ ARUSMODAL_INSTALLMENTS : schedules
  USERS ||--o| MERCHANTS : operates
```

