import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { gatewayMiddleware } from './common/auth.js';
import { getCorrelationId, sendProblem } from './common/http-helpers.js';
import { createCoreRouter } from './routes/core-routes.js';
import { createPaymentRouter } from './routes/payment-routes.js';
import { createArusModalRouter } from './routes/arusmodal-routes.js';
import { createB2bAndOpsRouter } from './routes/b2b-ops-routes.js';

export function createFlopApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/v1', gatewayMiddleware);

  app.use('/api/v1', createCoreRouter());
  app.use('/api/v1', createPaymentRouter());
  app.use('/api/v1', createArusModalRouter());
  app.use('/api/v1', createB2bAndOpsRouter());

  // 404 & Global RFC 7807 Error Handler (no stack trace leakage)
  app.use('/api/v1', (req: Request, res: Response) => {
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/not-found',
      title: 'Endpoint Not Found',
      status: 404,
      detail: `Rute ${req.method} ${req.originalUrl} tidak tersedia pada API v1.`,
      instance: req.originalUrl,
      correlationId: getCorrelationId(req, res),
      code: 'ROUTE_NOT_FOUND',
    });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const correlationId = getCorrelationId(req, res);
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/internal-error',
      title: 'Internal Server Error',
      status: 500,
      detail: err instanceof Error ? err.message : 'Terjadi kesalahan internal server.',
      instance: req.originalUrl,
      correlationId,
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  return app;
}

