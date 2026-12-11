import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { User } from '../models/index.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { uploadBufferToGridFS } from '../utils/gridfs.js';

const router = express.Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Profile picture must be JPG, PNG, or WEBP.'));
  },
});

function formatUserResponse(user) {
  const obj = user.toJSON();
  if (obj.department_id && typeof obj.department_id === 'object') {
    obj.department = obj.department_id;
    obj.department_id = obj.department.id || obj.department._id?.toString() || null;
  }
  return obj;
}

// Public registration — ALWAYS forces role = 'citizen'
router.post('/register', async (req, res) => {
  try {
    const { full_name, email, password, phone, address, city, state } = req.body || {};
    if (!full_name?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({ error: 'Full name, valid email, and password (min 8 chars) are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const created = await User.create({
      full_name: full_name.trim(),
      email: normalizedEmail,
      password_hash,
      phone: phone?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
      state: state?.trim() || null,
      role: 'citizen', // Never allow public signup to create admin/staff
      is_active: true,
    });

    const token = signAuthToken(created);
    return res.status(201).json({
      token,
      user: formatUserResponse(created),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Login (supports Citizen, Staff, Admin with optional portalRole check)
router.post('/login', async (req, res) => {
  try {
    const { email, password, portalRole } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select('+password_hash')
      .populate('department_id', 'id name code sla_hours');

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
    }

    if (portalRole === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ error: 'This account does not have Administrator access.' });
    }
    if (portalRole === 'staff' && user.role !== 'staff') {
      return res.status(403).json({ error: 'This account is not registered as Field Staff.' });
    }

    const token = signAuthToken(user);
    const safeUser = formatUserResponse(user);
    delete safeUser.password_hash;

    return res.json({ token, user: safeUser });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: formatUserResponse(req.user) });
});

router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { full_name, phone, address, city, state, preferred_language } = req.body || {};
    const updates = {};
    if (full_name !== undefined) updates.full_name = String(full_name).trim();
    if (phone !== undefined) updates.phone = phone ? String(phone).trim() : null;
    if (address !== undefined) updates.address = address ? String(address).trim() : null;
    if (city !== undefined) updates.city = city ? String(city).trim() : null;
    if (state !== undefined) updates.state = state ? String(state).trim() : null;
    if (preferred_language === 'en' || preferred_language === 'ta') {
      updates.preferred_language = preferred_language;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true })
      .populate('department_id', 'id name code sla_hours');
    return res.json({ user: formatUserResponse(updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/avatar', requireAuth, avatarUpload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Avatar file is required.' });
    const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
    const stored = await uploadBufferToGridFS({
      buffer: req.file.buffer,
      filename: `avatar-${req.user._id.toString()}-${Date.now()}${ext}`,
      contentType: req.file.mimetype,
      metadata: { bucket: 'profile-avatars', ownerId: req.user._id.toString() },
    });
    const mediaPath = `/api/media/${stored.fileId}`;
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { avatar_url: mediaPath },
      { new: true },
    ).populate('department_id', 'id name code sla_hours');
    return res.json({ user: formatUserResponse(updated), avatar_url: mediaPath });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/password', requireAuth, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    await User.findByIdAndUpdate(req.user._id, { password_hash });
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email?.trim()) return res.status(400).json({ error: 'Email is required.' });
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.json({ message: 'If an account matches that email, a reset link has been generated.' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    user.reset_token = token;
    user.reset_token_expires = new Date(Date.now() + 3600 * 1000);
    await user.save();

    return res.json({
      message: 'Password reset token generated.',
      resetUrl: `/reset-password?token=${token}`,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !password || password.length < 8) {
      return res.status(400).json({ error: 'Valid reset token and password (min 8 chars) are required.' });
    }
    const user = await User.findOne({
      reset_token: token,
      reset_token_expires: { $gt: new Date() },
    }).select('+reset_token +reset_token_expires');

    if (!user) {
      return res.status(400).json({ error: 'Reset token is invalid or has expired.' });
    }
    user.password_hash = await bcrypt.hash(password, 10);
    user.reset_token = null;
    user.reset_token_expires = null;
    await user.save();
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
