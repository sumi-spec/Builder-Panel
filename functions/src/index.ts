import cors from 'cors';
import express from 'express';
import { onRequest } from 'firebase-functions/v2/https';
import { apiRouter } from './api/router.js';
import { smtpHostSecret, smtpPassSecret, smtpUserSecret } from './utils/email.js';

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,https://builder.buildmore.in')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use('/', apiRouter);

export const api = onRequest(
  {
    region: 'asia-south1',
    timeoutSeconds: 60,
    memory: '512MiB',
    secrets: [smtpHostSecret, smtpUserSecret, smtpPassSecret],
  },
  app,
);

