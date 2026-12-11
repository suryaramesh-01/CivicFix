import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

export function signAuthToken(user) {
  const secret = process.env.JWT_SECRET || 'civicfix-local-dev-secret-2026';
  return jwt.sign(
    { sub: user.id || user._id.toString(), role: user.role, email: user.email },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const tokenFromQuery = typeof req.query.token === 'string' ? req.query.token : null;
    const token = header.startsWith('Bearer ') ? header.slice(7) : tokenFromQuery;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const secret = process.env.JWT_SECRET || 'civicfix-local-dev-secret-2026';
    const payload = jwt.verify(token, secret);
    const user = await User.findById(payload.sub).populate('department_id', 'id name code sla_hours');

    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account has been deactivated by an administrator.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions.' });
    }
    next();
  };
}
