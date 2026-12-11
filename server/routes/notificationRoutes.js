import express from 'express';
import { Notification } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Active SSE clients keyed by userId
const sseClients = new Map();

export async function pushNotification(payload) {
  const created = await Notification.create(payload);
  const userId = payload.user_id.toString();
  const listeners = sseClients.get(userId);
  if (listeners) {
    const json = JSON.stringify(created.toJSON());
    for (const res of listeners) {
      res.write(`data: ${json}\n\n`);
    }
  }
  return created;
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const docs = await Notification.find({ user_id: req.user._id })
      .sort({ created_at: -1 })
      .limit(100);
    return res.json({ notifications: docs.map((d) => d.toJSON()) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/stream', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const uid = req.user._id.toString();
  if (!sseClients.has(uid)) sseClients.set(uid, new Set());
  sseClients.get(uid).add(res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.get(uid)?.delete(res);
  });
});

router.patch('/read-all', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany(
      { user_id: req.user._id, is_read: false },
      { is_read: true, read_at: new Date() },
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user._id },
      { is_read: true, read_at: new Date() },
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
