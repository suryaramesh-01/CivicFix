import express from 'express';
import { Complaint } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { findGridFSFile, openGridFSDownloadStream } from '../utils/gridfs.js';

const router = express.Router();

// Stream protected files directly from MongoDB GridFS
router.get('/:fileId', requireAuth, async (req, res) => {
  try {
    const file = await findGridFSFile(req.params.fileId);
    if (!file) {
      return res.status(404).json({ error: 'File not found in MongoDB storage.' });
    }

    const meta = file.metadata || {};
    if (meta.bucket !== 'profile-avatars' && req.user.role !== 'admin' && meta.complaintId) {
      const complaint = await Complaint.findById(meta.complaintId);
      if (!complaint) return res.status(404).json({ error: 'Associated complaint not found.' });
      const isOwner = complaint.citizen_id.toString() === req.user._id.toString();
      const isStaff = complaint.assigned_staff_id?.toString() === req.user._id.toString();
      if (!isOwner && !isStaff) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    const stream = openGridFSDownloadStream(req.params.fileId);
    stream.on('error', () => res.status(404).end());
    return stream.pipe(res);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
