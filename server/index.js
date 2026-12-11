import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDatabase } from './config/db.js';
import { seedInitialData } from './config/seed.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json({ limit: '5mb' }));

let dbInfo = { mode: 'connecting', uri: '' };

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: 'mongodb',
    mode: dbInfo.mode,
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    translationConfigured: Boolean(
      process.env.GOOGLE_TRANSLATE_API_KEY || process.env.GEMINI_API_KEY || process.env.TRANSLATION_API_URL,
    ),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/media', mediaRoutes);

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || 'Server error.' });
});

async function start() {
  dbInfo = await connectDatabase();
  await seedInitialData();
  app.listen(PORT, () => {
    console.log(`[CivicFix Server] Running on http://localhost:${PORT} (MongoDB mode: ${dbInfo.mode})`);
  });
}

start().catch((err) => {
  console.error('[CivicFix Server] Startup failed:', err);
  process.exit(1);
});
