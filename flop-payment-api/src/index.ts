import { createFlopApp } from './app.js';
import { flushOutboxEvents, runInquiryWorker } from './services/workers.js';

const port = Number(process.env.PORT ?? 3000);
const app = createFlopApp();

const server = app.listen(port, () => {
  console.log(`[flop-payment-api] Orchestrator & Mock Kong Gateway listening on http://localhost:${port}/api/v1`);
});

// Background workers (Outbox Relay every 2s, Inquiry Worker every 10s)
const outboxTimer = setInterval(() => {
  flushOutboxEvents().catch(() => {});
}, 2000);

const inquiryTimer = setInterval(() => {
  runInquiryWorker().catch(() => {});
}, 10_000);

function shutdown() {
  clearInterval(outboxTimer);
  clearInterval(inquiryTimer);
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

