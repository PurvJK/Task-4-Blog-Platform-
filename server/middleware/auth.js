import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

function getToken(req) {
  const authorizationHeader = req.headers.authorization || '';
  const bearerToken = authorizationHeader.startsWith('Bearer ') ? authorizationHeader.slice(7) : null;

  return bearerToken || req.cookies?.token || null;
}

export async function requireAuth(req, res, next) {
  const token = getToken(req);

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    const user = await User.findById(payload.sub).select('-passwordHash');

    if (!user) {
      return res.status(401).json({ message: 'Account not found' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function canAccessResource(resourceAuthorId, user) {
  return Boolean(user && (String(resourceAuthorId) === String(user.id) || user.role === 'admin'));
}
